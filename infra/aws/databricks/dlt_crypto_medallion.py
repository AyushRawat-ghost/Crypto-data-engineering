"""
Databricks Delta Live Tables (DLT) Pipeline: Crypto Lakehouse Medallion Architecture
- Bronze: Auto Loader (cloudFiles) streaming ingestion from S3 raw JSON files
- Silver: Deduplicated, schema-enforced, and quality-gated with DLT expectations
- Gold: Resampled OHLCV candlesticks & engineered ML features
"""

import dlt
from pyspark.sql import functions as F
from pyspark.sql.types import (
    StructType, StructField, StringType, DoubleType, LongType, BooleanType, TimestampType
)

# -----------------------------------------------------------------------------
# Configuration & Schema Definitions
# -----------------------------------------------------------------------------
RAW_STORAGE_PATH = spark.conf.get("crypto.bronze.path", "s3://crypto-lakehouse-prod-storage/bronze/crypto_trades/")

trade_schema = StructType([
    StructField("trade_id", LongType(), True),
    StructField("symbol", StringType(), True),
    StructField("price", DoubleType(), True),
    StructField("quantity", DoubleType(), True),
    StructField("quote_volume", DoubleType(), True),
    StructField("trade_time", TimestampType(), True),
    StructField("is_buyer_maker", BooleanType(), True),
    StructField("taker_side", StringType(), True),
    StructField("trade_date", StringType(), True),
    StructField("source", StringType(), True)
])

# -----------------------------------------------------------------------------
# 1. BRONZE LAYER (Raw Ingestion via Auto Loader)
# -----------------------------------------------------------------------------
@dlt.table(
    name="bronze_crypto_trades",
    comment="Raw streaming crypto trade stream ingested via Databricks Auto Loader",
    table_properties={
        "quality": "bronze",
        "delta.autoOptimize.optimizeWrite": "true",
        "delta.autoOptimize.autoCompact": "true"
    }
)
def bronze_crypto_trades():
    return (
        spark.readStream
        .format("cloudFiles")
        .option("cloudFiles.format", "json")
        .option("cloudFiles.inferColumnTypes", "true")
        .option("cloudFiles.schemaLocation", f"{RAW_STORAGE_PATH}/_schemas")
        .load(RAW_STORAGE_PATH)
        .withColumn("ingested_at", F.current_timestamp())
        .withColumn("input_file", F.input_file_name())
    )

# -----------------------------------------------------------------------------
# 2. SILVER LAYER (Enriched, Deduplicated & Quality Asserted)
# -----------------------------------------------------------------------------
@dlt.table(
    name="silver_crypto_trades",
    comment="Clean, validated, and deduplicated trade executions partitioned by trade_date",
    table_properties={
        "quality": "silver",
        "delta.autoOptimize.optimizeWrite": "true"
    }
)
@dlt.expect_or_drop("valid_trade_id", "trade_id IS NOT NULL")
@dlt.expect_or_drop("valid_symbol", "symbol IS NOT NULL AND symbol IN ('BTCUSDT', 'ETHUSDT', 'SOLUSDT')")
@dlt.expect_or_drop("positive_price", "price > 0")
@dlt.expect_or_drop("positive_quantity", "quantity > 0")
@dlt.expect_or_drop("valid_taker_side", "taker_side IN ('BUY', 'SELL')")
def silver_crypto_trades():
    raw_df = dlt.read_stream("bronze_crypto_trades")
    
    typed_df = (
        raw_df
        .withColumn("trade_id", F.col("trade_id").cast(LongType()))
        .withColumn("symbol", F.upper(F.trim(F.col("symbol"))))
        .withColumn("price", F.col("price").cast(DoubleType()))
        .withColumn("quantity", F.col("quantity").cast(DoubleType()))
        .withColumn("quote_volume", F.coalesce(F.col("quote_volume").cast(DoubleType()), F.col("price") * F.col("quantity")))
        .withColumn("trade_time", F.col("trade_time").cast(TimestampType()))
        .withColumn("trade_date", F.to_date(F.col("trade_time")))
        .withColumn("taker_side", F.upper(F.trim(F.col("taker_side"))))
    )

    # Watermark and deduplicate across streaming batch windows
    return (
        typed_df
        .withWatermark("trade_time", "10 minutes")
        .dropDuplicates(["symbol", "trade_id"])
    )

# -----------------------------------------------------------------------------
# 3. GOLD LAYER (Materialized OHLCV Candlesticks)
# -----------------------------------------------------------------------------
@dlt.table(
    name="gold_crypto_ohlcv_1m",
    comment="1-minute aggregated OHLCV candlestick bars and volume profiles",
    table_properties={"quality": "gold"}
)
def gold_crypto_ohlcv_1m():
    trades = dlt.read("silver_crypto_trades")
    
    return (
        trades
        .groupBy(
            F.col("symbol"),
            F.window(F.col("trade_time"), "1 minute").alias("w")
        )
        .agg(
            F.first("price").alias("open"),
            F.max("price").alias("high"),
            F.min("price").alias("low"),
            F.last("price").alias("close"),
            F.round(F.sum("quantity"), 8).alias("volume"),
            F.round(F.sum("quote_volume"), 8).alias("quote_volume"),
            F.count("*").alias("trade_count"),
            F.round(F.sum(F.when(F.col("taker_side") == "BUY", F.col("quantity")).otherwise(0)), 8).alias("taker_buy_volume"),
            F.round(F.sum(F.when(F.col("taker_side") == "SELL", F.col("quantity")).otherwise(0)), 8).alias("taker_sell_volume")
        )
        .select(
            F.col("symbol"),
            F.col("w.start").alias("bucket_time"),
            F.col("open"),
            F.col("high"),
            F.col("low"),
            F.col("close"),
            F.col("volume"),
            F.col("quote_volume"),
            F.col("trade_count"),
            F.round(F.col("quote_volume") / F.nullif(F.col("volume"), F.lit(0)), 8).alias("vwap"),
            F.col("taker_buy_volume"),
            F.col("taker_sell_volume")
        )
    )

@dlt.table(
    name="gold_crypto_ohlcv_5m",
    comment="5-minute aggregated OHLCV bars for AI predictive modeling",
    table_properties={"quality": "gold"}
)
def gold_crypto_ohlcv_5m():
    bars_1m = dlt.read("gold_crypto_ohlcv_1m")
    
    return (
        bars_1m
        .groupBy(
            F.col("symbol"),
            F.window(F.col("bucket_time"), "5 minutes").alias("w")
        )
        .agg(
            F.first("open").alias("open"),
            F.max("high").alias("high"),
            F.min("low").alias("low"),
            F.last("close").alias("close"),
            F.round(F.sum("volume"), 8).alias("volume"),
            F.round(F.sum("quote_volume"), 8).alias("quote_volume"),
            F.sum("trade_count").alias("total_trades"),
            F.round(F.sum("taker_buy_volume"), 8).alias("taker_buy_volume"),
            F.round(F.sum("taker_sell_volume"), 8).alias("taker_sell_volume")
        )
        .select(
            F.col("symbol"),
            F.col("w.start").alias("bucket_time"),
            F.col("open"),
            F.col("high"),
            F.col("low"),
            F.col("close"),
            F.col("volume"),
            F.col("quote_volume"),
            F.col("total_trades"),
            F.round(F.col("quote_volume") / F.nullif(F.col("volume"), F.lit(0)), 8).alias("vwap"),
            F.col("taker_buy_volume"),
            F.col("taker_sell_volume")
        )
    )
