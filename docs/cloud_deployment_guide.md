# ☁️ Cloud Deployment & Production Execution Guide

This guide provides the complete architectural blueprint and step-by-step instructions for running the **Crypto Lakehouse & Data Engineering Pipeline** in production cloud environments (**AWS** and **GCP**), migrating seamlessly from the local Docker stack.

---

## 1. Cloud Architecture & Service Mapping

The platform is designed to be cloud-agnostic, leveraging standard open protocols (S3-compatible object storage, Apache Spark, Delta Lake, dbt, Apache Airflow, PostgreSQL, and Docker):

| Local Docker Component | AWS Production Equivalent | GCP Production Equivalent | Notes / Function |
| :--- | :--- | :--- | :--- |
| **MinIO S3 (`minio:9000`)** | **Amazon S3** (`s3://crypto-lakehouse`) | **Google Cloud Storage (GCS)** (`gs://crypto-lakehouse`) | Primary Lakehouse storage for Bronze, Silver, DLQ, and Gold Delta tables. |
| **Apache Spark (`de-workspace`)** | **Amazon EMR Serverless** or **AWS Glue 4.0** | **Dataproc Serverless for Spark** | Serverless PySpark batch execution with Delta Lake ACID transactions. |
| **Apache Airflow (`airflow-*`)** | **Amazon MWAA** (Managed Workflows for Airflow) | **Cloud Composer 3** (Managed Airflow) | DAG scheduling, sensors, and pipeline orchestration. |
| **PostgreSQL (`postgres-airflow`)** | **Amazon RDS PostgreSQL** (Multi-AZ) | **Cloud SQL for PostgreSQL** | Airflow metadata backend and Lakehouse observability catalog (`observability` schema). |
| **Apache Kafka (`kafka-broker`)** | **Amazon MSK** (Managed Streaming for Kafka) | **Managed Service for Apache Kafka** or **Confluent Cloud** | Real-time WebSocket trade stream ingestion buffer. |
| **dbt-duckdb Marts** | **Amazon EMR / ECS Task** (dbt-duckdb or dbt-spark/Athena) | **Cloud Run Job** or **Dataproc Serverless** | 1m, 5m, 1h OHLCV resampling and financial invariant validation. |
| **Web Dashboard (`web-app`)** | **AWS App Runner** or **Amazon ECS Fargate** | **Google Cloud Run** | FastAPI backend and React frontend observability interface. |

---

## 2. Lakehouse Storage Setup (S3 / GCS)

### AWS S3 Setup
1. **Create Bucket & Folders:**
   ```bash
   aws s3 mb s3://crypto-lakehouse-prod --region us-east-1
   aws s3api put-bucket-versioning --bucket crypto-lakehouse-prod --versioning-configuration Status=Enabled
   ```
2. **Directory Structure:**
   ```text
   s3://crypto-lakehouse-prod/
   ├── bronze/
   │   └── crypto_trades/       # Raw JSON payloads (partitioned by trade_date)
   ├── silver/
   │   ├── crypto_trades/       # Curated & deduplicated Delta Lake table
   │   └── quarantine_dlq/      # Dead-letter queue for corrupt/rejected records
   └── gold/
       └── marts/               # Materialized OHLCV candlesticks & feature sets
   ```
3. **Storage Tiering (Cost Optimization):**
   - Configure S3 Intelligent-Tiering or lifecycle rules to transition Bronze partitions older than 90 days to Glacier Instant Retrieval.

### GCP Cloud Storage (GCS) Setup
1. **Create Bucket:**
   ```bash
   gcloud storage buckets create gs://crypto-lakehouse-prod --location=us-central1 --uniform-bucket-level-access
   ```
2. **Delta Lake Connector for GCS:**
   - Use `io.delta:delta-spark_2.12:3.2.0` with `com.google.cloud.bigdataoss:gcs-connector:hadoop3-2.2.14`.

---

## 3. Spark Batch Execution in the Cloud

In the local environment, `bronze_to_silver.py` runs inside `de-workspace` with local Spark. In the cloud, it runs as an autoscaling serverless batch job.

### AWS EMR Serverless
Submit the Bronze-to-Silver PySpark job using the AWS CLI or Airflow's `EmrServerlessStartJobRunOperator`:

```bash
aws emr-serverless start-job-run \
    --application-id $EMR_APP_ID \
    --execution-role-arn $EMR_ROLE_ARN \
    --job-driver '{
        "sparkSubmit": {
            "entryPoint": "s3://crypto-lakehouse-prod/scripts/bronze_to_silver.py",
            "sparkSubmitParameters": "--packages io.delta:delta-spark_2.12:3.2.0,org.apache.hadoop:hadoop-aws:3.3.4 --conf spark.sql.extensions=io.delta.sql.DeltaSparkSessionExtension --conf spark.sql.catalog.spark_catalog=org.apache.spark.sql.delta.catalog.DeltaCatalog"
        }
    }' \
    --configuration-overrides '{
        "monitoringConfiguration": {
            "s3MonitoringConfiguration": {
                "logUri": "s3://crypto-lakehouse-prod/logs/spark/"
            }
        }
    }'
```

### GCP Dataproc Serverless
Submit the PySpark batch job using `gcloud` or Airflow's `DataprocCreateBatchOperator`:

```bash
gcloud dataproc batches submit pyspark gs://crypto-lakehouse-prod/scripts/bronze_to_silver.py \
    --project=$GCP_PROJECT_ID \
    --region=us-central1 \
    --jars=gs://spark-lib/bigquery/spark-bigquery-latest_2.12.jar \
    --properties=spark.sql.extensions=io.delta.sql.DeltaSparkSessionExtension,spark.sql.catalog.spark_catalog=org.apache.spark.sql.delta.catalog.DeltaCatalog,spark.jars.packages=io.delta:delta-spark_2.12:3.2.0
```

---

## 4. Orchestration via Managed Airflow (MWAA / Cloud Composer)

The Airflow DAG [data_engineering/orchestration/dags/crypto_lakehouse_pipeline.py](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/data_engineering/orchestration/dags/crypto_lakehouse_pipeline.py) orchestrates the entire workflow:

```mermaid
flowchart LR
    S["1. detect_new_bronze_data<br/>(PostgreSQL Sensor)"] --> B["2. run_bronze_to_silver_batch<br/>(PySpark Delta Merge)"]
    B --> G["3. run_gold_dbt_marts<br/>(dbt-duckdb Marts & Tests)"]
    G --> CHK{"4. check_ai_training_threshold<br/>(Volume Gate >= 50k)"}
    CHK -->|Volume Met| TR["5a. train_candidate_model<br/>(PyTorch / ML Pipeline)"]
    CHK -->|Below Threshold| SK["5b. skip_ai_training<br/>(Save Cloud Compute)"]
    TR --> FIN["6. pipeline_completed"]
    SK --> FIN
```

### Deploying to Cloud Airflow:
1. **DAG Synchronization:**
   - **AWS MWAA:** Sync the `data_engineering/orchestration/dags/` folder directly to `s3://<mwaa-bucket>/dags/`.
   - **GCP Cloud Composer:** Upload DAGs to `gs://<composer-bucket>/dags/` via `gcloud composer environments storage dags import`.
2. **Task Operators for Cloud:**
   - In production, swap the local `BashOperator(docker exec ...)` in the DAG for native cloud operators:
     - `EmrServerlessStartJobRunOperator` (AWS) or `DataprocCreateBatchOperator` (GCP) for Silver Spark.
     - `EcsRunTaskOperator` (AWS) or `CloudRunExecuteJobOperator` (GCP) for dbt Gold runs.
3. **Connection Configuration:**
   - Add PostgreSQL connection (`postgres-airflow`) in Airflow Admin pointing to AWS RDS or GCP Cloud SQL.

---

## 5. Environment Variables & Secret Configuration

When deploying containers or cloud functions, provide the following environment variables:

| Environment Variable | Local Docker Value | Cloud Production Value (AWS / GCP) |
| :--- | :--- | :--- |
| `S3_ENDPOINT` | `http://minio:9000` | Leave unset for native AWS S3 (or `https://storage.googleapis.com` for GCS) |
| `S3_BUCKET` | `crypto-lakehouse` | `crypto-lakehouse-prod` |
| `AWS_ACCESS_KEY_ID` | `minioadmin` | Sourced dynamically via IAM Instance Profile or IRSA (no hardcoded keys) |
| `AWS_SECRET_ACCESS_KEY` | `minioadminpassword` | Sourced dynamically via IAM Instance Profile or IRSA |
| `POSTGRES_HOST` | `postgres` | `rds-crypto-lakehouse.xxxx.us-east-1.rds.amazonaws.com` |
| `POSTGRES_PORT` | `5432` | `5432` |
| `POSTGRES_DB` | `airflow` | `observability_prod` |
| `KAFKA_BOOTSTRAP_SERVERS` | `kafka-broker:29092` | `b-1.msk-crypto.xxxx.c2.kafka.us-east-1.amazonaws.com:9092` |
| `AIRFLOW_MIN_TRAIN_TRADES` | `50000` | `50000` (Configurable volume threshold for AI training) |

---

## 6. Cloud Migration Step-by-Step Checklist

1. [ ] **Provision Object Storage:** Create S3 / GCS production buckets with versioning and encryption enabled (SSE-S3 or KMS).
2. [ ] **Upload Initial Data (Cold Ingestion):** Sync historical Bronze partitions from local MinIO to Cloud S3 via `aws s3 sync` or `rclone`.
3. [ ] **Provision Managed PostgreSQL:** Deploy AWS RDS or GCP Cloud SQL instance, apply [init_observability_schema.sql](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/data_engineering/monitoring/init_observability_schema.sql).
4. [ ] **Deploy Airflow Environment:** Initialize MWAA or Cloud Composer, configure environment variables and connections.
5. [ ] **Deploy Streaming Infrastructure:** Launch Amazon MSK / Managed Kafka cluster and deploy `binance_ws.py` multiplexer on ECS / Cloud Run.
6. [ ] **Deploy Web Observability Hub:** Containerize `Dockerfile.web` and deploy onto AWS App Runner or GCP Cloud Run for zero-downtime monitoring.
7. [ ] **Verify End-to-End Run:** Trigger `crypto_lakehouse_pipeline` manually and verify execution telemetry in the dashboard.
