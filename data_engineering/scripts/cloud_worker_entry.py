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


def _has_delta_commit(s3, bucket: str, prefix: str) -> bool:
    resp = s3.list_objects_v2(Bucket=bucket, Prefix=prefix, MaxKeys=20)
    return any(obj.get("Key", "").endswith(".json") for obj in resp.get("Contents", []))


def has_silver_delta() -> bool:
    bucket = os.getenv("S3_BUCKET_NAME", "")
    region = os.getenv("AWS_REGION", "us-east-1")
    if not bucket or os.getenv("STORAGE_BACKEND", "").lower() not in ("aws", "cloud", "s3"):
        return True
    try:
        import boto3
        s3 = boto3.client("s3", region_name=region)
        return (
            _has_delta_commit(s3, bucket, "silver/crypto_trades/_delta_log/")
            and _has_delta_commit(s3, bucket, "quarantine/crypto_trades_dlq/_delta_log/")
        )
    except Exception:
        return False


def download_gold_from_s3():
    bucket = os.getenv("S3_BUCKET_NAME", "")
    region = os.getenv("AWS_REGION", "us-east-1")
    db_file = DBT_DIR / "dev.duckdb"
    if not bucket or db_file.exists():
        return
    import boto3
    db_file.parent.mkdir(parents=True, exist_ok=True)
    print(f"[WORKER] Downloading s3://{bucket}/gold/gold.duckdb -> {db_file} ...", flush=True)
    boto3.client("s3", region_name=region).download_file(bucket, "gold/gold.duckdb", str(db_file))


def sync_models_to_s3():
    bucket = os.getenv("S3_BUCKET_NAME", "")
    region = os.getenv("AWS_REGION", "us-east-1")
    if not bucket:
        return
    import boto3
    s3 = boto3.client("s3", region_name=region)
    reg_dir = PROJECT_ROOT / "ai_engine" / "registry"
    if not reg_dir.exists():
        return
    allowed_ext = {".json", ".db", ".pt", ".pth", ".joblib", ".pkl"}
    for fpath in reg_dir.iterdir():
        if fpath.is_file() and fpath.suffix.lower() in allowed_ext:
            print(f"[WORKER] Uploading {fpath} -> s3://{bucket}/models/{fpath.name} ...", flush=True)
            s3.upload_file(str(fpath), bucket, f"models/{fpath.name}")


def run_ai_training():
    download_gold_from_s3()
    run_cmd([
        sys.executable,
        "-c",
        "from ai_engine.training.train_lstm import train_lstm_pipeline; "
        "from ai_engine.training.train_xgboost import train_xgboost_pipeline; "
        "train_lstm_pipeline(symbol='SOLUSDT', epochs=10); "
        "train_xgboost_pipeline(symbol='SOLUSDT')",
    ])
    sync_models_to_s3()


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
        if not has_silver_delta():
            print("[WORKER] Silver Delta table not initialized yet on S3. Skipping Gold dbt run.", flush=True)
            return
        cmd = ["dbt", "run", "--profiles-dir", ".", "--target", dbt_target]
        if args.trade_date:
            cmd.extend(["--vars", json.dumps({"trade_date": args.trade_date})])
        run_cmd(cmd, cwd=DBT_DIR)
        sync_gold_to_s3()
    elif args.task == "gold_test":
        if not has_silver_delta():
            print("[WORKER] Silver Delta table not initialized yet on S3. Skipping Gold dbt test.", flush=True)
            return
        cmd = ["dbt", "test", "--profiles-dir", ".", "--target", dbt_target]
        if args.trade_date:
            cmd.extend(["--vars", json.dumps({"trade_date": args.trade_date})])
        run_cmd(cmd, cwd=DBT_DIR)
    elif args.task == "ai_train":
        run_ai_training()
    elif args.task == "full_pipeline":
        run_cmd([sys.executable, "data_engineering/batch/bronze_to_silver.py"])
        if not has_silver_delta():
            print("[WORKER] Silver Delta table not initialized yet on S3. Skipping Gold dbt until Bronze/Silver has data.", flush=True)
            return
        run_cmd(["dbt", "run", "--profiles-dir", ".", "--target", dbt_target], cwd=DBT_DIR)
        run_cmd(["dbt", "test", "--profiles-dir", ".", "--target", dbt_target], cwd=DBT_DIR)
        sync_gold_to_s3()
        run_ai_training()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[WORKER] FATAL ERROR: {exc}", flush=True)
        try:
            from data_engineering.monitoring.db_logger import get_pg_connection
            conn = get_pg_connection()
            if conn:
                with conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            UPDATE observability.bronze_pipeline_runs
                            SET status = 'FAILED',
                                finished_at = NOW(),
                                duration_seconds = GREATEST(0, EXTRACT(EPOCH FROM (NOW() - started_at))::INTEGER),
                                error_summary = %s
                            WHERE status = 'RUNNING';
                            """,
                            (str(exc)[:500],),
                        )
                conn.close()
        except Exception:
            pass
        sys.exit(1)
