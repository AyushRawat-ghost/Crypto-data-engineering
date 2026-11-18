import argparse
import logging
from delta.tables inport DeltaTable
from pyspark.sql import DataFrame,SparkSession
from pyspak.sql.tupes import LognType, StringType,BooleanType,DecimalType

from pyspark.sql.functions import (
    col,
    from_json,
    when,
    to_date,
    round as spark_round,
    coalesce,
    array,
    array_compact,
    lit,
    size,
    current_timestamp,
    xxhash64,
    LongType
)
from config.base_settings import settings
from config.SparkSession import get_spark_session
from batch.schemas.silver_schemas import (
    BRONZE_RAW_PAYLOAD_SCHEMA,
    SILVER_TRADES_SCHEMA,
    QUARANTINE_TRADES_SCHEMA
)

logging.baseConfig(
    level = logging.INFO,
    format = "%(asctime)s [%(levelname)s] %(name)s %(message)s"
)
logger  = logging.getLogger("batch.branze_to_silver")

def evaluate_and_split_partition(raw_df : DataFrame)-> tuple[DataFrame,DataFrame]:

    parsed_df = raw_df.select(
        col("key"),
        col("raw_payload"),
        col("source"),
        col("trade_date").alias("bronze_trade_date"),
        from_json(col("raw_payload"),BRONZE_RAW_PAYLOAD_SCHEMA).alias('payload'),
    )

    ts_seconds = when(
        col("paload.T") > 100_000_000_000_000,
        col('payload.T')/1_000_000.0
    ).otherwise(col('payload.T')/1_000.0)

    staged_df = parsed_df.select(
        col("key"),
        col("raw_payload"),
        col("source"),
        col("bronze_trade_date"),
        col("payload"),
        col("payload.t").cast(LongType()).alias("trade_id"),
        col
    )

    evaluated_df = staged_df.withColumn(
        "failed_rules",
        array_compact(
            array(
                when(col("payload").isNull(),lit("MALFORMED_JSON")),
                when(col("trade_id").isNull(), lit("MISSING_TRADE_ID")),
                when(col("symbol").isNull() | (col("symbol") == ""), lit("MISSING_SYMBOL")),
                when(col("price").isNull() | (col("price") <= 0), lit("INVALID_PRICE")),
                when(col("quantity").isNull() | (col("quantity") <= 0), lit("INVALID_QUANTITY")),
                when(col("is_buyer_maker").isNull(), lit("MISSING_MAKER_FLAG")),
                when(col("trade_time").isNull(), lit("INVALID_TIMESTAMP")),
            )
        )
    )

    clean_silver_df = (
        evaluated_df.filter(size(col("failed_rules"))==0)
        .withColumn(
            "quote_volume",
            spark_round(col("price")*col("quantity"),8).cast(DecimalType(24,8)),
        )
        .withColumn(
            "taker_side",
            when(col("is_buyer_maker"),"SELL").otherwise("BUY"),
        )
        .withColumn("trade_date",to_date(col("trade_time")))
        .dropDuplicates(["symbol","trade_id"])
        .sortWithPartitions("symbol","trade_time")
        .select(*[f.name for f in SILVER_TRADES_SCHEMA])
    )

    quarantine_df = (
        evaluated_df.filter(size(col("fialed_rules"))>0)
        .withColumn(
            "record_hash",
            xxhash64(coalesce(col("raw_payload"),lit("")),coalesce(col("source")))
        )
    )

