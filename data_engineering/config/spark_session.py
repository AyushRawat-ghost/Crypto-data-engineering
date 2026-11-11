import sys
from pathlib import Path

# Ensure data_engineering root is in sys.path
_DE_ROOT = Path(__file__).resolve().parent.parent
if str(_DE_ROOT) not in sys.path:
    sys.path.insert(0, str(_DE_ROOT))

from pyspark.sql import SparkSession
from config.base_settings import settings

def get_spark_session(app_name: str = "Lakehouse-Batch-Engine") -> SparkSession:
    import os
    master_url = os.getenv("SPARK_MASTER", "local[*]")
    return (
        SparkSession.builder.appName(app_name)
        .master(master_url)
        .config("spark.driver.host", "127.0.0.1")
        .config("spark.driver.bindAddress", "127.0.0.1")
        .config(
            "spark.jars.packages",
            "io.delta:delta-spark_2.12:3.2.0,org.apache.hadoop:hadoop-aws:3.3.4"
        )
        # Delta catalog configuration
        .config("spark.sql.extensions", "io.delta.sql.DeltaSparkSessionExtension")
        .config("spark.sql.catalog.spark_catalog", "org.apache.spark.sql.delta.catalog.DeltaCatalog")
        # MinIO S3A Configuration
        .config("spark.hadoop.fs.s3a.endpoint", settings.s3_endpoint)
        .config("spark.hadoop.fs.s3a.access.key", settings.aws_access_key_id)
        .config("spark.hadoop.fs.s3a.secret.key", settings.aws_secret_access_key)
        .config("spark.hadoop.fs.s3a.path.style.access", "true")
        .config("spark.hadoop.fs.s3a.impl", "org.apache.hadoop.fs.s3a.S3AFileSystem")
        .config("spark.hadoop.fs.s3a.connection.ssl.enabled", "false")
        .getOrCreate()
    )

# Alias for backwards compatibility
get_Spark_session = get_spark_session