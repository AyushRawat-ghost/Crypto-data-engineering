import os
import sys
import argparse
import logging
from pathlib import Path

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from delta.tables import DeltaTable
from pyspark.sql import DataFrame, SparkSession
from pyspark.sql.types import (
    LongType,
    StringType,
    BooleanType,
    DecimalType,
    TimestampType,
    DateType,
)
from pyspark.sql.functions import (
    col,
    from_json,
    when,
    to_date,
    to_timestamp,
    from_unixtime,
    round as spark_round,
    coalesce,
    array,
    array_compact,
    lit,
    size,
    current_timestamp,
    xxhash64,
    to_json,
    struct,
    unix_timestamp,
)
from config.base_settings import settings
from config.spark_session import get_spark_session
from batch.schemas.silver_schemas import (
    BRONZE_RAW_PAYLOAD_SCHEMA,
    SILVER_TRADES_SCHEMA,
    QUARANTINE_TRADES_SCHEMA,
)

# Optional database logger for lakehouse observability
try:
    from monitoring.db_logger import (
        start_pipeline_run,
        finish_pipeline_run,
        log_pipeline_error,
        upsert_partition_metrics,
    )
    HAS_DB_LOGGER = True
except ImportError:
    HAS_DB_LOGGER = False

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s %(message)s"
)
logger = logging.getLogger("batch.bronze_to_silver")


def evaluate_and_split_partition(raw_df: DataFrame) -> tuple[DataFrame, DataFrame]:
    """
    Parses Bronze raw payloads, validates against data quality rules,
    and splits into pristine Silver trades and quarantined DLQ records.
    """
    parsed_df = raw_df.select(
        col("key"),
        col("raw_payload"),
        col("source"),
        col("trade_date").alias("bronze_trade_date"),
        from_json(col("raw_payload"), BRONZE_RAW_PAYLOAD_SCHEMA).alias("payload"),
    )

    # Handle both microsecond (Binance Vision) and millisecond (WebSocket) epoch timestamps
    ts_seconds = when(
        col("payload.T") > 100_000_000_000_000,
        col("payload.T") / 1_000_000.0
    ).otherwise(col("payload.T") / 1_000.0)

    staged_df = parsed_df.select(
        col("key"),
        col("raw_payload"),
        col("source"),
        col("bronze_trade_date"),
        col("payload"),
        col("payload.t").cast(LongType()).alias("trade_id"),
        coalesce(col("payload.s"), col("key")).alias("symbol"),
        col("payload.p").cast(DecimalType(18, 8)).alias("price"),
        col("payload.q").cast(DecimalType(18, 8)).alias("quantity"),
        col("payload.m").cast(BooleanType()).alias("is_buyer_maker"),
        to_timestamp(from_unixtime(ts_seconds)).alias("trade_time"),
    )

    # Apply Data Quality Rules
    evaluated_df = staged_df.withColumn(
        "failed_rules",
        array_compact(
            array(
                when(col("payload").isNull(), lit("MALFORMED_JSON")),
                when(col("trade_id").isNull(), lit("MISSING_TRADE_ID")),
                when(col("symbol").isNull() | (col("symbol") == ""), lit("MISSING_SYMBOL")),
                when(col("price").isNull() | (col("price") <= 0), lit("INVALID_PRICE")),
                when(col("quantity").isNull() | (col("quantity") <= 0), lit("INVALID_QUANTITY")),
                when(col("is_buyer_maker").isNull(), lit("MISSING_MAKER_FLAG")),
                when(col("trade_time").isNull(), lit("INVALID_TIMESTAMP")),
            )
        )
    )

    # Split Clean vs Quarantined records
    clean_silver_df = (
        evaluated_df.filter(size(col("failed_rules")) == 0)
        .withColumn(
            "quote_volume",
            spark_round(col("price") * col("quantity"), 8).cast(DecimalType(24, 8)),
        )
        .withColumn(
            "taker_side",
            when(col("is_buyer_maker"), lit("SELL")).otherwise(lit("BUY")),
        )
        .withColumn("trade_date", to_date(col("trade_time")))
        .dropDuplicates(["symbol", "trade_id"])
        .sortWithinPartitions("symbol", "trade_time")
        .select(*[f.name for f in SILVER_TRADES_SCHEMA.fields])
    )

    quarantine_df = (
        evaluated_df.filter(size(col("failed_rules")) > 0)
        .withColumn(
            "record_hash",
            xxhash64(coalesce(col("raw_payload"), lit("")), coalesce(col("source"), lit("")))
        )
        .withColumn("quarantined_at", current_timestamp())
        .withColumn("trade_date", col("bronze_trade_date"))
        .dropDuplicates(["record_hash"])
        .select(*[f.name for f in QUARANTINE_TRADES_SCHEMA.fields])
    )

    return clean_silver_df, quarantine_df


def upsert_to_silver(spark: SparkSession, silver_df: DataFrame, silver_path: str, partition_date: str | None = None):
    """Upserts clean Silver records into the target Delta Lake table."""
    if not DeltaTable.isDeltaTable(spark, silver_path):
        logger.info(f"Silver table not found. Creating new Delta table at {silver_path}")
        (
            silver_df.write.format("delta")
            .mode("overwrite")
            .partitionBy("trade_date")
            .save(silver_path)
        )
        return

    silver_table = DeltaTable.forPath(spark, silver_path)
    merge_condition = """
        target.trade_date = source.trade_date
        AND target.symbol = source.symbol
        AND target.trade_id = source.trade_id
    """
    (
        silver_table.alias("target")
        .merge(
            silver_df.alias("source"),
            merge_condition
        )
        .whenNotMatchedInsertAll()
        .execute()
    )


def upsert_to_quarantine(spark: SparkSession, quarantine_df: DataFrame, quarantine_path: str):
    """Appends rejected/malformed records into the Quarantine Dead-Letter Queue."""
    if quarantine_df.limit(1).count() == 0:
        if not DeltaTable.isDeltaTable(spark, quarantine_path):
            logger.info(f"Initializing empty Quarantine Delta table at {quarantine_path}")
            (
                quarantine_df.limit(0).write.format("delta")
                .mode("overwrite")
                .partitionBy("trade_date")
                .save(quarantine_path)
            )
        return

    logger.warning(f"Routing bad record(s) to quarantine table {quarantine_path}")

    if not DeltaTable.isDeltaTable(spark, quarantine_path):
        logger.info(f"Quarantine table not found. Creating new Delta table at {quarantine_path}")
        (
            quarantine_df.write.format("delta")
            .mode("overwrite")
            .partitionBy("trade_date")
            .save(quarantine_path)
        )
        return

    dlq_table = DeltaTable.forPath(spark, quarantine_path)
    (
        dlq_table.alias("target")
        .merge(
            quarantine_df.alias("source"),
            "target.record_hash = source.record_hash"
        )
        .whenNotMatchedInsertAll()
        .execute()
    )


def run_bronze_to_silver(target_date: str | None = None, force: bool = False):
    """Main orchestration for Bronze to Silver & Quarantine ETL."""
    run_id = f"silver_batch_{target_date or 'all'}"
    if HAS_DB_LOGGER:
        start_pipeline_run(
            pipeline_type="SILVER_BATCH",
            symbol="ALL",
            target_partition=target_date,
            run_id=run_id
        )

    spark = get_spark_session("Batch-Bronze-To-Silver-With-Quarantine")
    spark.sparkContext.setLogLevel("WARN")
    spark.conf.set("spark.sql.shuffle.partitions", "16")

    bronze_path = f"s3a://{settings.s3_bucket}/bronze/crypto_trades"
    bronze_hot_path = f"s3a://{settings.s3_bucket}/bronze/hot"
    silver_path = f"s3a://{settings.s3_bucket}/silver/crypto_trades"
    quarantine_path = f"s3a://{settings.s3_bucket}/quarantine/crypto_trades_dlq"

    total_silver_ingested = 0
    total_quarantine_ingested = 0

    try:
        from utils.storage_config import get_boto3_s3_client
        s3 = get_boto3_s3_client()
        has_cold_delta = DeltaTable.isDeltaTable(spark, bronze_path)
        hot_resp = s3.list_objects_v2(Bucket=settings.s3_bucket, Prefix="bronze/hot/", MaxKeys=5)
        has_hot_jsonl = any(obj.get("Key", "").endswith(".jsonl") for obj in hot_resp.get("Contents", []))

        if not has_cold_delta and not has_hot_jsonl:
            logger.info(f"Neither Bronze Delta ({bronze_path}) nor Hot Path ({bronze_hot_path}) has data yet. Skipping Silver ETL cleanly.")
            if HAS_DB_LOGGER:
                finish_pipeline_run(
                    run_id=run_id,
                    status="SUCCESS",
                    records_ingested=0,
                    bytes_processed=0,
                )
            return

        bronze_dfs = []
        if has_cold_delta:
            bronze_dfs.append(
                spark.read.format("delta").load(bronze_path).select(
                    col("key"),
                    col("raw_payload"),
                    col("source"),
                    col("trade_date").cast(StringType()).alias("trade_date"),
                )
            )
        if has_hot_jsonl:
            hot_raw_df = spark.read.option("basePath", bronze_hot_path).json(f"{bronze_hot_path}/*/*.jsonl")
            hot_bronze_df = hot_raw_df.select(
                col("symbol").cast(StringType()).alias("key"),
                to_json(
                    struct(
                        col("symbol").cast(StringType()).alias("s"),
                        col("trade_id").cast(LongType()).alias("t"),
                        col("price").cast(StringType()).alias("p"),
                        col("quantity").cast(StringType()).alias("q"),
                        (unix_timestamp(to_timestamp(col("trade_time"))) * 1000).cast(LongType()).alias("T"),
                        col("is_buyer_maker").cast(BooleanType()).alias("m"),
                    )
                ).alias("raw_payload"),
                coalesce(col("source").cast(StringType()), lit("coinbase_ws_hot")).alias("source"),
                coalesce(col("trade_date").cast(StringType()), to_date(col("trade_time")).cast(StringType())).alias("trade_date"),
            )
            bronze_dfs.append(hot_bronze_df)

        bronze_df = bronze_dfs[0] if len(bronze_dfs) == 1 else bronze_dfs[0].unionByName(bronze_dfs[1])

        if target_date:
            partitions = [target_date]
        else:
            logger.info("Discovering Bronze partitions (Cold + Hot) via S3 storage...")
            paginator = s3.get_paginator("list_objects_v2")
            discovered_dates = set()
            hot_dates = set()

            for pfx, is_hot in (("bronze/crypto_trades/", False), ("bronze/hot/", True)):
                for p in paginator.paginate(Bucket=settings.s3_bucket, Prefix=pfx, Delimiter="/"):
                    for cp in p.get("CommonPrefixes", []):
                        prefix = cp["Prefix"]
                        if "trade_date=" in prefix:
                            d = prefix.split("trade_date=")[-1].rstrip("/")
                            if d.startswith(("19", "20")):
                                discovered_dates.add(d)
                                if is_hot:
                                    hot_dates.add(d)

            if force:
                partitions = sorted(discovered_dates)
                logger.info(f"Force mode enabled: processing all {len(partitions)} valid Bronze partition(s).")
            else:
                existing_silver_dates = set()
                for p in paginator.paginate(Bucket=settings.s3_bucket, Prefix="silver/crypto_trades/", Delimiter="/"):
                    for cp in p.get("CommonPrefixes", []):
                        prefix = cp["Prefix"]
                        if "trade_date=" in prefix:
                            existing_silver_dates.add(prefix.split("trade_date=")[-1].rstrip("/"))

                unprocessed_dates = (discovered_dates - existing_silver_dates) | hot_dates
                logger.info(
                    f"Discovered {len(discovered_dates)} Bronze partitions ({len(existing_silver_dates)} in Silver, "
                    f"{len(hot_dates)} live Hot Path). Partitions to execute: {len(unprocessed_dates)}"
                )
                partitions = sorted(unprocessed_dates)

        if not partitions:
            logger.info("All Bronze partitions are already up to date in Silver Lakehouse. Pipeline completed.")
            if HAS_DB_LOGGER:
                finish_pipeline_run(
                    run_id=run_id,
                    status="SUCCESS",
                    records_ingested=0,
                    bytes_processed=0
                )
            return

        for idx, p_date in enumerate(partitions, 1):
            logger.info(f"[{idx}/{len(partitions)}] Processing partition trade_date={p_date}...")
            partition_bronze_df = bronze_df.filter(col("trade_date") == p_date)

            clean_silver_df, quarantine_df = evaluate_and_split_partition(partition_bronze_df)

            upsert_to_silver(spark, clean_silver_df, silver_path)
            upsert_to_quarantine(spark, quarantine_df, quarantine_path)

            logger.info(f"[{idx}/{len(partitions)}] Successfully processed {p_date}")
            spark.catalog.clearCache()

        if HAS_DB_LOGGER:
            finish_pipeline_run(
                run_id=run_id,
                status="SUCCESS",
                records_ingested=total_silver_ingested,
                bytes_processed=0
            )

        logger.info(
            f"Bronze -> Silver + Quarantine pipeline completed successfully. "
            f"Total Silver: {total_silver_ingested:,}, Total Quarantined: {total_quarantine_ingested:,}"
        )

    except Exception as e:
        logger.error(f"Pipeline error: {e}", exc_info=True)
        if HAS_DB_LOGGER:
            log_pipeline_error(
                component="bronze_to_silver",
                error_type=type(e).__name__,
                error_message=str(e),
                symbol="ALL",
                run_id=run_id,
                severity="FATAL"
            )
            finish_pipeline_run(
                run_id=run_id,
                status="FAILED",
                error_summary=str(e)
            )
        raise
    finally:
        spark.stop()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Bronze to Silver & Quarantine ETL")
    parser.add_argument("--date", type=str, default=None, help="Optional YYYY-MM-DD partition")
    parser.add_argument("--force", action="store_true", help="Reprocess all partitions even if already in Silver")
    args = parser.parse_args()
    run_bronze_to_silver(target_date=args.date, force=args.force)
