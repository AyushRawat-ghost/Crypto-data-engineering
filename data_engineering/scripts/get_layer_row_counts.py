import os
import json
import duckdb
import psycopg2
from psycopg2.extras import RealDictCursor
import boto3

print("=" * 60)
print("COUNTING ROWS ACROSS ALL MEDALLION LAYERS")
print("=" * 60)

# 1. Gold Layer
print("\n--- [GOLD LAYER] DuckDB Marts ---")
duckdb_path = "/workspace/data_engineering/crypto_lakehouse_dbt_gold/dev.duckdb"
total_gold = 0
gold_details = {}
if os.path.exists(duckdb_path):
    conn = duckdb.connect(duckdb_path, read_only=True)
    tables = conn.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='main'").fetchall()
    for (t,) in tables:
        try:
            cnt = conn.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0]
            gold_details[t] = cnt
            total_gold += cnt
            print(f"  - {t}: {cnt:,} rows")
        except Exception as e:
            print(f"  - {t}: Error ({e})")
    conn.close()
    print(f"Total Gold Mart Rows: {total_gold:,}")
else:
    print(f"DuckDB file not found at {duckdb_path}")

# 2. Observability & Bronze Pipeline Runs in Postgres
print("\n--- [OBSERVABILITY METADATA] PostgreSQL ---")
try:
    pg_conn = psycopg2.connect(
        host=os.getenv("POSTGRES_HOST", "postgres"),
        port=int(os.getenv("POSTGRES_PORT", "5432")),
        dbname=os.getenv("POSTGRES_DB", "airflow"),
        user=os.getenv("POSTGRES_USER", "airflow"),
        password=os.getenv("POSTGRES_PASSWORD", "airflow"),
        connect_timeout=5,
        cursor_factory=RealDictCursor
    )
    with pg_conn:
        with pg_conn.cursor() as cur:
            cur.execute("""
                SELECT pipeline_type, status, COUNT(*) as batch_count,
                       COALESCE(SUM(records_ingested), 0) as total_records
                FROM observability.bronze_pipeline_runs
                GROUP BY pipeline_type, status
                ORDER BY pipeline_type, status;
            """)
            rows = cur.fetchall()
            for r in rows:
                print(f"  - Type: {r['pipeline_type']} | Status: {r['status']} | Batches: {r['batch_count']} | Ingested: {r['total_records']:,}")
    pg_conn.close()
except Exception as e:
    print(f"  Postgres query failed: {e}")

# 3. MinIO S3 Object & Delta Log Scan
print("\n--- [DELTA / S3 STORAGE METRICS] ---")
s3 = boto3.client(
    "s3",
    endpoint_url=os.getenv("S3_ENDPOINT", "http://minio:9000"),
    aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID", "minioadmin"),
    aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY", "minioadminpassword"),
)

bucket = "crypto-lakehouse"

def get_delta_latest_stats(prefix):
    """Parses Delta Lake _delta_log JSON files to calculate exact current active rows."""
    paginator = s3.get_paginator('list_objects_v2')
    log_files = []
    for page in paginator.paginate(Bucket=bucket, Prefix=f"{prefix}/_delta_log/"):
        for obj in page.get('Contents', []):
            key = obj['Key']
            if key.endswith('.json'):
                log_files.append(key)
    
    log_files.sort()
    if not log_files:
        return 0, 0
    
    # Track added vs removed files
    active_files = {} # path -> numRecords
    
    for key in log_files:
        resp = s3.get_object(Bucket=bucket, Key=key)
        lines = resp['Body'].read().decode('utf-8').splitlines()
        for line in lines:
            if not line.strip():
                continue
            action = json.loads(line)
            if 'add' in action:
                add = action['add']
                path = add['path']
                stats = json.loads(add.get('stats', '{}')) if 'stats' in add else {}
                num_records = stats.get('numRecords', None)
                active_files[path] = num_records
            elif 'remove' in action:
                rem = action['remove']
                path = rem['path']
                active_files.pop(path, None)
                
    total_rows = 0
    unknown_files = 0
    for path, cnt in active_files.items():
        if cnt is not None:
            total_rows += cnt
        else:
            unknown_files += 1
            
    return total_rows, len(active_files)

# Silver Delta Table
silver_rows, silver_files = get_delta_latest_stats("silver/crypto_trades")
print(f"Silver Delta Table (crypto_trades): {silver_rows:,} rows across {silver_files} active parquet files")

# Quarantine Delta Table
quarantine_rows, quarantine_files = get_delta_latest_stats("silver/quarantine_dlq")
print(f"Quarantine DLQ Delta Table: {quarantine_rows:,} rows across {quarantine_files} active parquet files")

# Bronze Delta Table
bronze_rows, bronze_files = get_delta_latest_stats("bronze/crypto_trades")
print(f"Bronze Delta Table (crypto_trades): {bronze_rows:,} rows across {bronze_files} active parquet files")

print("=" * 60)
