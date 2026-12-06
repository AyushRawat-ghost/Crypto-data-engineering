"""
Cloud Worker Entrypoint for AWS ECS Fargate (crypto-lakehouse-de-worker)
Executes Cold Path, Silver PySpark ETL, Gold dbt + 49 Tests, AI Training, or Full Pipeline,
and syncs updated gold.duckdb back to AWS S3 so the live Web App updates immediately.
"""

import os
import sys
import json
import argparse
import subprocess
from pathlib import Path

PROJECT_ROOT = Path("/workspace")
DBT_DIR = PROJECT_ROOT / "data_engineering" / "crypto_lakehouse_dbt_gold"


def run_cmd(cmd, cwd=None):
    print(f"[WORKER] Executing: {' '.join(cmd)}", flush=True)
    res = subprocess.run(cmd, cwd=str(cwd) if cwd else str(PROJECT_ROOT))
    if res.returncode != 0:
        raise RuntimeError(f"Command exited with code {res.returncode}: {' '.join(cmd)}")


def sync_gold_to_s3():
    bucket = os.getenv("S3_BUCKET_NAME", "")
    region = os.getenv("AWS_REGION", "us-east-1")
    db_file = DBT_DIR / "dev.duckdb"
    if not bucket or not db_file.exists():
        return
    import boto3
    print(f"[WORKER] Uploading {db_file} -> s3://{bucket}/gold/gold.duckdb ...", flush=True)
    boto3.client("s3", region_name=region).upload_file(str(db_file), bucket, "gold/gold.duckdb")
    print("[WORKER] S3 Gold sync complete.", flush=True)


def main():
    parser = argparse.ArgumentParser(description="Crypto Lakehouse Cloud ECS Worker")
    parser.add_argument(
        "--task",
        required=True,
        choices=["cold_path", "silver_etl", "gold_dbt", "gold_test", "ai_train", "full_pipeline"],
    )
    parser.add_argument("--symbols", nargs="+", default=["BTCUSDT", "ETHUSDT", "SOLUSDT"])
    parser.add_argument("--start", type=str, default="2025-01")
    parser.add_argument("--end", type=str, default="2025-01")
    parser.add_argument("--trade-date", type=str, default="")
    args = parser.parse_args()

    dbt_target = "aws" if os.getenv("STORAGE_BACKEND", "").lower() in ("aws", "cloud", "s3") else "dev"

    if args.task == "cold_path":
        run_cmd([
            sys.executable,
            "data_engineering/ingestion/cold_path/run_cold_pipeline.py",
            "--symbols", *args.symbols,
            "--start", args.start,
            "--end", args.end,
        ])
    elif args.task == "silver_etl":
        run_cmd([sys.executable, "data_engineering/batch/bronze_to_silver.py"])
    elif args.task == "gold_dbt":
        cmd = ["dbt", "run", "--profiles-dir", ".", "--target", dbt_target]
        if args.trade_date:
            cmd.extend(["--vars", json.dumps({"trade_date": args.trade_date})])
        run_cmd(cmd, cwd=DBT_DIR)
        sync_gold_to_s3()
    elif args.task == "gold_test":
        cmd = ["dbt", "test", "--profiles-dir", ".", "--target", dbt_target]
        if args.trade_date:
            cmd.extend(["--vars", json.dumps({"trade_date": args.trade_date})])
        run_cmd(cmd, cwd=DBT_DIR)
    elif args.task == "ai_train":
        run_cmd([sys.executable, "ai_engine/training/train_models.py"])
    elif args.task == "full_pipeline":
        run_cmd([sys.executable, "data_engineering/batch/bronze_to_silver.py"])
        run_cmd(["dbt", "run", "--profiles-dir", ".", "--target", dbt_target], cwd=DBT_DIR)
        run_cmd(["dbt", "test", "--profiles-dir", ".", "--target", dbt_target], cwd=DBT_DIR)
        sync_gold_to_s3()


if __name__ == "__main__":
    main()
