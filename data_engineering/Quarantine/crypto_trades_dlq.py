import os
import sys
from pathlib import Path

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from deltalake import DeltaTable
from config.base_settings import settings

storage_options = {
    "AWS_ACCESS_KEY_ID": settings.aws_access_key_id,
    "AWS_SECRET_ACCESS_KEY": settings.aws_secret_access_key,
    "AWS_ENDPOINT_URL": settings.s3_endpoint,
    "AWS_ALLOW_HTTP": "true",
    "AWS_S3_ALLOW_UNSAFE_RENAME": "true",
}

quarantine_table_uri = f"s3://{settings.s3_bucket}/quarantine/crypto_trades_dlq"

print(f"Connecting to Quarantine DLQ at: {quarantine_table_uri}")
try:
    dt = DeltaTable(quarantine_table_uri, storage_options=storage_options)
    df = dt.to_pandas()
    if df.empty:
        print("Quarantine DLQ is currently empty (0 corrupt records).")
    else:
        print("\n--- Quarantine / DLQ Failure Summary ---")
        summary = df.explode("failed_rules").groupby(["source", "failed_rules"]).size()
        print(summary)
except Exception as e:
    print(f"DLQ Table not initialized or unreadable yet: {e}")
