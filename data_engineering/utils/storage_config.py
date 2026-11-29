"""
Centralized Storage & Cloud Provider Configuration Resolver
Provides unified, cloud-agnostic access to S3 storage across:
- Local Development (MinIO S3 on Docker)
- AWS Production (Native Amazon S3 with IAM Role / Instance Profile)
- Databricks Unity Catalog / EMR Serverless
"""

import os
import logging
from typing import Dict, Any, Optional

logger = logging.getLogger("utils.storage_config")

def get_storage_mode() -> str:
    """
    Detects whether execution is running in local Docker/MinIO or AWS Cloud/Databricks.
    Returns: 'cloud' or 'local'
    """
    mode = os.getenv("STORAGE_BACKEND", "").lower()
    if mode in ("aws", "cloud", "s3"):
        return "cloud"
    if os.getenv("DATABRICKS_RUNTIME_VERSION") or os.getenv("AWS_EXECUTION_ENV"):
        return "cloud"
    return "local"

def get_lakehouse_bucket() -> str:
    """Returns the target Lakehouse S3 bucket name."""
    if get_storage_mode() == "cloud":
        return os.getenv("S3_BUCKET_NAME", os.getenv("LAKEHOUSE_BUCKET", "crypto-lakehouse-prod-storage"))
    return os.getenv("S3_BUCKET_NAME", "crypto-lakehouse")

def get_s3_path(layer: str, subpath: str = "") -> str:
    """
    Constructs an S3 URI for a given layer (bronze, silver, gold, dlq, models, checkpoints).
    Example: get_s3_path("silver", "crypto_trades") -> "s3://crypto-lakehouse/silver/crypto_trades"
    """
    bucket = get_lakehouse_bucket()
    layer_clean = layer.strip("/ ")
    if subpath:
        subpath_clean = subpath.strip("/ ")
        return f"s3://{bucket}/{layer_clean}/{subpath_clean}"
    return f"s3://{bucket}/{layer_clean}"

def get_spark_s3_configs() -> Dict[str, str]:
    """
    Returns the required Hadoop S3A configurations for PySpark sessions.
    Automatically switches between MinIO credentials/endpoints and AWS IAM Providers.
    """
    mode = get_storage_mode()
    configs = {
        "spark.hadoop.fs.s3a.impl": "org.apache.hadoop.fs.s3a.S3AFileSystem",
        "spark.hadoop.fs.s3a.fast.upload": "true"
    }

    if mode == "cloud":
        logger.info("Configuring Spark with AWS IAM DefaultAWSCredentialsProviderChain...")
        configs.update({
            "spark.hadoop.fs.s3a.aws.credentials.provider": (
                "com.amazonaws.auth.DefaultAWSCredentialsProviderChain,"
                "com.amazonaws.auth.InstanceProfileCredentialsProvider"
            ),
            "spark.hadoop.fs.s3a.path.style.access": "false"
        })
        region = os.getenv("AWS_REGION", "us-east-1")
        configs["spark.hadoop.fs.s3a.endpoint.region"] = region
    else:
        # Local MinIO Development
        minio_endpoint = os.getenv("S3_ENDPOINT", "http://minio:9000")
        access_key = os.getenv("AWS_ACCESS_KEY_ID", "minioadmin")
        secret_key = os.getenv("AWS_SECRET_ACCESS_KEY", "minioadminpassword")
        
        configs.update({
            "spark.hadoop.fs.s3a.endpoint": minio_endpoint,
            "spark.hadoop.fs.s3a.access.key": access_key,
            "spark.hadoop.fs.s3a.secret.key": secret_key,
            "spark.hadoop.fs.s3a.path.style.access": "true",
            "spark.hadoop.fs.s3a.connection.ssl.enabled": "false"
        })
    
    return configs

def get_boto3_s3_client():
    """
    Returns an authenticated boto3 S3 client for either MinIO or AWS S3.
    """
    import boto3
    mode = get_storage_mode()
    
    if mode == "cloud":
        return boto3.client("s3", region_name=os.getenv("AWS_REGION", "us-east-1"))
    
    return boto3.client(
        "s3",
        endpoint_url=os.getenv("S3_ENDPOINT", "http://minio:9000"),
        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID", "minioadmin"),
        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY", "minioadminpassword"),
        region_name=os.getenv("AWS_REGION", "us-east-1")
    )
