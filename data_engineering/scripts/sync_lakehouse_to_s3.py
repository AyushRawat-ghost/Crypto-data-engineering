"""
Syncs local Crypto Lakehouse Gold DuckDB (and optional data artifacts) to AWS S3
so the cloud-hosted FastAPI + React dashboard serves real market & mart data.
"""

import os
import sys
from pathlib import Path
import boto3

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
ENV_FILE = PROJECT_ROOT / "infra" / "aws" / ".env"

GOLD_CANDIDATES = [
    PROJECT_ROOT / "web_app" / "backend" / "app" / "gold.duckdb",
    PROJECT_ROOT / "data_engineering" / "crypto_lakehouse_dbt_gold" / "dev.duckdb",
]


def load_aws_env():
    if ENV_FILE.exists():
        with open(ENV_FILE, "r") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def sync_gold_duckdb():
    load_aws_env()
    bucket = os.getenv("S3_BUCKET_NAME", "crypto-lakehouse-prod-022999992091")
    region = os.getenv("AWS_REGION", "us-east-1")

    source_db = next((p for p in GOLD_CANDIDATES if p.exists()), None)
    if not source_db:
        print("Error: Neither gold.duckdb nor dev.duckdb found locally.")
        sys.exit(1)

    size_mb = source_db.stat().st_size / (1024 * 1024)
    print(f"Uploading {source_db} ({size_mb:.2f} MB) -> s3://{bucket}/gold/gold.duckdb ...")

    s3 = boto3.client(
        "s3",
        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
        region_name=region,
    )
    s3.upload_file(str(source_db), bucket, "gold/gold.duckdb")
    print(f"Upload complete: s3://{bucket}/gold/gold.duckdb")


if __name__ == "__main__":
    sync_gold_duckdb()
