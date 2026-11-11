import sys
from pathlib import Path

# Ensure data_engineering root is in sys.path
_DE_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_DE_ROOT) not in sys.path:
    sys.path.insert(0, str(_DE_ROOT))

from pyspark.sql.types import StructType, StructField, LongType, StringType, BooleanType
from pyspark.sql.functions import (
    col,
    to_json,
    struct,
    current_timestamp,
    lit,
    from_unixtime
)
from config.base_settings import settings
from config.spark_session import get_spark_session

# Binance Historical Trade CSV Schema (Headerless)
# Order: tradeId, price, qty, quoteQty, time, isBuyerMaker, isBestMatch
BINANCE_CSV_SCHEMA = StructType([
    StructField("id", LongType(), False),
    StructField("price", StringType(), False),
    StructField("qty", StringType(), False),
    StructField("quote_qty", StringType(), False),
    StructField("time", LongType(), False),
    StructField("is_buyer_maker", BooleanType(), False),
    StructField("is_best_match", BooleanType(), True)
])

def run_cold_to_bronze(symbol: str, year_month: str):
    sym = symbol.upper()
    csv_file_path = f"{settings.raw_data_dir}/{sym}/{sym}-trades-{year_month}.csv"
    bronze_s3_path = f"s3a://{settings.s3_bucket}/bronze/crypto_trades"

    spark = get_spark_session(f"ColdPath-Bronze-{sym}-{year_month}")

    print(f"[SPARK] Loading raw historical CSV: {csv_file_path}")
    raw_df = spark.read.option("header", "false").schema(BINANCE_CSV_SCHEMA).csv(csv_file_path)

    # Standardize the payload to match the WebSocket JSON contract:
    # 's' -> symbol, 't' -> trade_id, 'p' -> price, 'q' -> qty, 'T' -> time, 'm' -> is_buyer_maker
    bronze_df = raw_df.select(
        lit(sym).alias("key"),
        to_json(
            struct(
                lit(sym).alias("s"),
                col("id").alias("t"),
                col("price").alias("p"),
                col("qty").alias("q"),
                col("time").alias("T"),
                col("is_buyer_maker").alias("m"),
                col("time").alias("_ingest_time_ms")
            )
        ).alias("raw_payload"),
        lit("binance_vision_cold").alias("source"),
        current_timestamp().alias("ingested_at"),
        from_unixtime(col("time") / 1000, "yyyy-MM-dd").alias("trade_date")
    )

    print(f"[DELTA] Appending partition to Bronze at: {bronze_s3_path}")
    (
        bronze_df.write
        .format("delta")
        .mode("append")
        .partitionBy("trade_date")
        .save(bronze_s3_path)
    )

    print(f"[SUCCESS] Cold path ingestion completed for {sym} {year_month}.")
    spark.stop()

if __name__ == "__main__":
    run_cold_to_bronze(symbol="BTCUSDT", year_month="2026-07")