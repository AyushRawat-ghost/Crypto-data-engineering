#!/bin/bash
# Databricks Cluster Init Script
# Installs core dependencies for dbt-databricks, MLflow, and Lakehouse Observability

set -e

echo "=== Initializing Crypto Lakehouse Environment on Databricks ==="

# Upgrade pip and install required libraries
/databricks/python/bin/pip install --upgrade pip
/databricks/python/bin/pip install \
    "dbt-databricks>=1.7.0,<2.0.0" \
    "dbt-core>=1.7.0,<2.0.0" \
    "mlflow>=2.10.0" \
    "torch>=2.2.0" \
    "xgboost>=2.0.0" \
    "psycopg2-binary>=2.9.9" \
    "duckdb>=1.1.0" \
    "boto3>=1.34.0"

echo "=== Crypto Lakehouse Init Complete ==="
