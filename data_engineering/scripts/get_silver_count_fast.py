import os
import json
import boto3

s3 = boto3.client(
    "s3",
    endpoint_url=os.getenv("S3_ENDPOINT", "http://minio:9000"),
    aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID", "minioadmin"),
    aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY", "minioadminpassword"),
)

bucket = "crypto-lakehouse"
prefix = "silver/crypto_trades"

paginator = s3.get_paginator('list_objects_v2')
log_files = []
for page in paginator.paginate(Bucket=bucket, Prefix=f"{prefix}/_delta_log/"):
    for obj in page.get('Contents', []):
        key = obj['Key']
        if key.endswith('.json'):
            log_files.append(key)

log_files.sort()
active_files = {}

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
            num_records = stats.get('numRecords', 0)
            active_files[path] = num_records
        elif 'remove' in action:
            rem = action['remove']
            path = rem['path']
            active_files.pop(path, None)

total_rows = sum(cnt for cnt in active_files.values() if cnt is not None)
print(f"LATEST_SILVER_ROWS={total_rows}")
print(f"LATEST_SILVER_FILES={len(active_files)}")
