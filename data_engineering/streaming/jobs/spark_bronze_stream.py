import os
import sys
import logging
from pathlib import Path
from typing import Optional

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from pyspark.sql.functions import col, current_timestamp, lit, from_unixtime, get_json_object, coalesce
from config.base_settings import settings
from config.spark_session import get_spark_session

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("streaming.spark_bronze_stream")

def start_trades_stream(trigger_available_now: bool = False, timeout_seconds: Optional[int] = None):
    """
    Subscribes to Kafka crypto trades topic and continuously streams
    raw envelopes into MinIO Delta Lake Bronze table partitioned by trade_date.
    Matches the cold-path Bronze contract (key, raw_payload, source, ingested_at, trade_date).
    """
    logger.info("Initializing Spark Session for Streaming Bronze Trades...")
    spark = get_spark_session(app_name="Crypto-Streaming-Bronze-Trades")
    spark.sparkContext.setLogLevel("WARN")

    delta_target_path = f"s3a://{settings.s3_bucket}/bronze/crypto_trades"
    checkpoint_path = f"s3a://{settings.s3_bucket}/checkpoints/bronze_trades"

    starting_offsets = os.getenv("KAFKA_STARTING_OFFSETS", "earliest")
    logger.info(f"Subscribing to Kafka: {settings.kafka_bootstrap_servers}, topic: {settings.trades_topic} (startingOffsets: {starting_offsets})")
    logger.info(f"Target Delta table: {delta_target_path}")

    # 1. Read Kafka Stream
    raw_stream = (
        spark.readStream
        .format("kafka")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("subscribe", settings.trades_topic)
        .option("startingOffsets", starting_offsets)
        .option("failOnDataLoss", "false")
        .load()
    )

    # 2. Extract Key, Value and compute trade_date partition
    val_str = col("value").cast("string")
    trade_time_ms = coalesce(
        get_json_object(val_str, "$.T").cast("long"),
        get_json_object(val_str, "$.E").cast("long"),
        (current_timestamp().cast("long") * 1000)
    )

    bronze_trades = (
        raw_stream
        .select(
            col("key").cast("string").alias("key"),
            val_str.alias("raw_payload"),
            lit("binance_ws_live").alias("source"),
            current_timestamp().alias("ingested_at"),
            from_unixtime(trade_time_ms / 1000, "yyyy-MM-dd").alias("trade_date")
        )
    )

    # 3. Stream to Delta Lake
    logger.info(f"Starting Delta Lake writeStream to {delta_target_path} (availableNow={trigger_available_now})...")
    writer = (
        bronze_trades.writeStream
        .format("delta")
        .outputMode("append")
        .partitionBy("trade_date")
        .option("checkpointLocation", checkpoint_path)
    )
    if trigger_available_now:
        writer = writer.trigger(availableNow=True)

    query = writer.start(delta_target_path)

    if timeout_seconds:
        query.awaitTermination(timeout_seconds)
        query.stop()
    else:
        query.awaitTermination()

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Spark Structured Streaming Bronze Trades")
    parser.add_argument("--available-now", action="store_true", help="Process all available data and stop")
    parser.add_argument("--timeout", type=int, default=None, help="Timeout in seconds")
    args = parser.parse_args()

    start_trades_stream(trigger_available_now=args.available_now, timeout_seconds=args.timeout)

