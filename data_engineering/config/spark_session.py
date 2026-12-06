import os
import sys
from pathlib import Path

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pyspark.sql import SparkSession
from config.base_settings import settings
from utils.storage_config import get_spark_s3_configs


def get_spark_session(app_name: str = "Lakehouse-Engine") -> SparkSession:
    builder = SparkSession.builder.appName(app_name)

    packages = ",".join([
        "io.delta:delta-spark_2.12:3.2.0",
        "org.apache.hadoop:hadoop-aws:3.3.4",
        "org.apache.spark:spark-sql-kafka-0-10_2.12:3.5.1"
    ])
    builder = (
        builder
        .master(os.getenv("SPARK_MASTER", "local[*]"))
        .config("spark.driver.host", "127.0.0.1")
        .config("spark.driver.bindAddress", "127.0.0.1")
        .config("spark.driver.memory", os.getenv("SPARK_DRIVER_MEMORY", "3g"))
        .config("spark.sql.shuffle.partitions", "16")
        .config("spark.sql.caseSensitive", "true")
        .config("spark.jars.packages", packages)
        .config("spark.sql.extensions", "io.delta.sql.DeltaSparkSessionExtension")
        .config("spark.sql.catalog.spark_catalog", "org.apache.spark.sql.delta.catalog.DeltaCatalog")
    )

    for k, v in get_spark_s3_configs().items():
        builder = builder.config(k, v)

    return builder.getOrCreate()

# Backward compatibility alias
get_Spark_session = get_spark_session
