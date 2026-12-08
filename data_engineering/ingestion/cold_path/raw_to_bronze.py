import os
import sys
import argparse
from datetime import datetime
from pathlib import Path
from typing import List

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

def generate_month_range(start_ym: str, end_ym: str) -> List[str]:
    start = datetime.strptime(start_ym, "%Y-%m")
    end = datetime.strptime(end_ym, "%Y-%m")
    if start > end:
        raise ValueError(f"start_month ({start_ym}) cannot be after end_month ({end_ym})")
    months = []
    curr = start
    while curr <= end:
        months.append(curr.strftime("%Y-%m"))
        year = curr.year + (curr.month // 12)
        month = (curr.month % 12) + 1
        curr = curr.replace(year=year, month=month)
    return months

def run_cold_to_bronze(symbol: str, year_month: str):
    sym = symbol.upper()
    csv_file_path = f"{settings.raw_data_dir}/{sym}/{sym}-trades-{year_month}.csv"
    bronze_s3_path = f"s3a://{settings.s3_bucket}/bronze/crypto_trades"

    if not Path(csv_file_path).exists():
        print(f"[ERROR] CSV file not found: {csv_file_path}. Run binance_downloader first.")
        return

    spark = get_spark_session(f"ColdPath-Bronze-{sym}-{year_month}")
    spark.conf.set("spark.sql.caseSensitive", "true")

    print(f"[SPARK] Loading raw historical CSV: {csv_file_path}")
    raw_df = spark.read.option("header", "false").schema(BINANCE_CSV_SCHEMA).csv(csv_file_path)

    # Standardize the payload to match the WebSocket JSON contract:
    # Note: Binance Spot historical trade CSV timestamp is in MILLISECONDS (13 digits).
    # Spark from_unixtime expects seconds (col("time") / 1000).
    bronze_df = raw_df.select(
        lit(sym).alias("key"),
        to_json(
            struct(
                lit(sym).alias("s"),
                col("id").alias("t"),
                col("price").alias("p"),
                col("qty").alias("q"),
                col("time").cast("long").alias("T"),
                col("is_buyer_maker").alias("m"),
                col("time").cast("long").alias("_ingest_time_ms")
            )
        ).alias("raw_payload"),
        lit("binance_vision_cold").alias("source"),
        current_timestamp().alias("ingested_at"),
        from_unixtime(col("time") / 1000, "yyyy-MM-dd").alias("trade_date")
    )


    print(f"[DELTA] Streaming partition write to Bronze (no-shuffle) at: {bronze_s3_path}", flush=True)
    (
        bronze_df.write
        .format("delta")
        .mode("append")
        .option("maxRecordsPerFile", 1000000)
        .partitionBy("trade_date")
        .save(bronze_s3_path)
    )


    print(f"[SUCCESS] Cold path ingestion completed for {sym} {year_month}.")
    spark.stop()

def run_cold_to_bronze_range(symbol: str, start_month: str, end_month: str):
    months = generate_month_range(start_month, end_month)
    print(f"[INFO] Ingesting range {start_month} to {end_month} for {symbol} ({len(months)} months)")
    for ym in months:
        run_cold_to_bronze(symbol, ym)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest Binance trade CSV into Delta Lake Bronze.")
    parser.add_argument("--symbol", type=str, default="BTCUSDT", help="Symbol (e.g. BTCUSDT)")
    parser.add_argument("--month", type=str, help="Single month (YYYY-MM)")
    parser.add_argument("--start", type=str, help="Start month (YYYY-MM)")
    parser.add_argument("--end", type=str, help="End month (YYYY-MM)")

    args = parser.parse_args()

    if args.start and args.end:
        run_cold_to_bronze_range(args.symbol, args.start, args.end)
    elif args.month:
        run_cold_to_bronze(args.symbol, args.month)
    else:
        run_cold_to_bronze(args.symbol, "2024-01")