"""
Provisions the production AWS S3 Lakehouse storage for Crypto Lakehouse:
- S3 Bucket with Public Access Block & AES256 Encryption
- Bucket Versioning for Delta Lake transaction integrity
- S3 Lifecycle Rules (Glacier archive tiering)
- Medallion directory structure (Bronze, Silver, Gold, DLQ, Models, Checkpoints)
"""

import os
import sys
from pathlib import Path
import boto3
from botocore.exceptions import ClientError

# Automatically load from .env if present
env_file = Path(__file__).resolve().parent / ".env"
if env_file.exists():
    with open(env_file, "r") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

BUCKET_NAME = os.getenv("S3_BUCKET_NAME", "crypto-lakehouse-prod-022999992091")
REGION = os.getenv("AWS_REGION", "us-east-1")
ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID")
SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")

def main():
    print(f"Connecting to AWS S3 in region {REGION}...")
    s3 = boto3.client(
        "s3",
        aws_access_key_id=ACCESS_KEY_ID,
        aws_secret_access_key=SECRET_ACCESS_KEY,
        region_name=REGION
    )

    # 1. Create S3 Bucket
    print(f"1. Creating S3 bucket: {BUCKET_NAME}...")
    try:
        if REGION == "us-east-1":
            s3.create_bucket(Bucket=BUCKET_NAME)
        else:
            s3.create_bucket(
                Bucket=BUCKET_NAME,
                CreateBucketConfiguration={"LocationConstraint": REGION}
            )
        print(f"   ✓ Bucket created successfully: s3://{BUCKET_NAME}")
    except ClientError as e:
        code = e.response["Error"]["Code"]
        if code in ("BucketAlreadyOwnedByYou", "BucketAlreadyExists"):
            print(f"   ℹ Bucket already exists: s3://{BUCKET_NAME}")
        else:
            print(f"   ✗ Error creating bucket: {e}")
            sys.exit(1)

    # 2. Block All Public Access (Security Best Practice)
    print("2. Applying Public Access Block (100% Private)...")
    s3.put_public_access_block(
        Bucket=BUCKET_NAME,
        PublicAccessBlockConfiguration={
            "BlockPublicAcls": True,
            "IgnorePublicAcls": True,
            "BlockPublicPolicy": True,
            "RestrictPublicBuckets": True
        }
    )
    print("   ✓ Public access blocked.")

    # 3. Enable Server-Side Encryption (AES256)
    print("3. Enabling Server-Side Encryption (AES256)...")
    s3.put_bucket_encryption(
        Bucket=BUCKET_NAME,
        ServerSideEncryptionConfiguration={
            "Rules": [
                {
                    "ApplyServerSideEncryptionByDefault": {
                        "SSEAlgorithm": "AES256"
                    }
                }
            ]
        }
    )
    print("   ✓ Default AES256 encryption enabled.")

    # 4. Enable Bucket Versioning (Delta Lake ACID protection)
    print("4. Enabling Bucket Versioning...")
    s3.put_bucket_versioning(
        Bucket=BUCKET_NAME,
        VersioningConfiguration={"Status": "Enabled"}
    )
    print("   ✓ Versioning enabled.")

    # 5. Configure Lifecycle Rules (Archive Bronze to Glacier after 90 days)
    print("5. Applying S3 Lifecycle Policies...")
    s3.put_bucket_lifecycle_configuration(
        Bucket=BUCKET_NAME,
        LifecycleConfiguration={
            "Rules": [
                {
                    "ID": "archive-bronze-to-glacier",
                    "Status": "Enabled",
                    "Filter": {"Prefix": "bronze/"},
                    "Transitions": [
                        {
                            "Days": 90,
                            "StorageClass": "GLACIER_IR"
                        }
                    ],
                    "AbortIncompleteMultipartUpload": {
                        "DaysAfterInitiation": 7
                    }
                },
                {
                    "ID": "clean-checkpoints",
                    "Status": "Enabled",
                    "Filter": {"Prefix": "checkpoints/"},
                    "Expiration": {"Days": 30}
                }
            ]
        }
    )
    print("   ✓ Lifecycle policies active (Glacier archive after 90d).")

    # 6. Initialize Medallion Directory Hierarchy
    folders = [
        "bronze/crypto_trades/",
        "silver/crypto_trades/",
        "silver/quarantine_dlq/",
        "gold/marts/",
        "checkpoints/",
        "models/",
        "logs/"
    ]
    print("6. Initializing Medallion Lakehouse folder structure...")
    for folder in folders:
        s3.put_object(Bucket=BUCKET_NAME, Key=folder)
        print(f"   ✓ s3://{BUCKET_NAME}/{folder}")

    print("\n🎉 AWS S3 CRYPTO LAKEHOUSE PROVISIONING COMPLETE!")
    print(f"Target URI: s3://{BUCKET_NAME}")

if __name__ == "__main__":
    main()
