# ⚡ Real-Time Crypto Lakehouse Platform

[![Architecture: Medallion](https://img.shields.io/badge/Architecture-Medallion%20Lakehouse-blue.svg)](file:///docs/architecture.md)
[![Delta Lake](https://img.shields.io/badge/Storage-Delta%20Lake%20ACID-00ADD8.svg)](https://delta.io/)
[![Apache Spark](https://img.shields.io/badge/Processing-PySpark%203.5-E25A1C.svg)](https://spark.apache.org/)
[![dbt-duckdb](https://img.shields.io/badge/Marts-dbt--duckdb%20%2B%2049%20Tests-FF694B.svg)](https://docs.getdbt.com/)
[![MLflow](https://img.shields.io/badge/Tracking-MLflow%20Registry-0194E2.svg)](https://mlflow.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A production-grade, end-to-end **Cryptocurrency Lakehouse & Continuous AI Platform** implementing a dual-path (streaming & batch) Medallion Architecture. Ingesting tick-level trades for major cryptocurrency pairs (`BTCUSDT`, `ETHUSDT`, `SOLUSDT`), the platform enforces financial invariants across **Bronze $\to$ Silver $\to$ Gold + Quarantine DLQ**, orchestrates scheduled pipelines via **Apache Airflow**, tracks deep learning experiments with **MLflow**, and serves real-time analytics through a dual-role **React + FastAPI Observability Hub**.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Sources["External Market Feeds"]
        BWS["Binance Spot WebSocket API<br/>(BTCUSDT, ETHUSDT, SOLUSDT)"]
        BVD["Binance Historical Archives<br/>(Monthly Parquet/CSV)"]
    end

    subgraph Ingestion["Ingestion & Streaming Layer"]
        PROD["WebSocket Ingestion Multiplexer<br/>(hot_path/binance_ws.py)"]
        KAFKA["Apache Kafka Broker<br/>(Topic: crypto.trades.v1)"]
        S_STREAM["PySpark Structured Streaming<br/>(spark_bronze_stream.py)"]
    end

    subgraph Lakehouse["Lakehouse Storage Engine (MinIO S3 / AWS S3 + Delta Lake)"]
        BRONZE["Bronze Delta Layer<br/>s3://crypto-lakehouse/bronze/crypto_trades<br/>(Raw Partitions by trade_date)"]
        SILVER["Silver Delta Layer<br/>s3://crypto-lakehouse/silver/crypto_trades<br/>(Deduplicated, Validated & Cleaned)"]
        DLQ["Quarantine DLQ<br/>s3://crypto-lakehouse/silver/quarantine_dlq<br/>(Corrupt & Non-Conforming Trades)"]
        GOLD["Gold DuckDB / Delta Marts<br/>(fct_crypto_ohlcv_1m, 5m, 1h, ML features)"]
    end

    subgraph Processing["Batch & Transformation Engines"]
        SPARK_BATCH["PySpark Silver Invariant Engine<br/>(batch/bronze_to_silver.py)"]
        DBT_GOLD["dbt-duckdb Gold Marts Engine<br/>(49 Data Quality & Invariant Tests)"]
    end

    subgraph Orchestration["Orchestration & Workflow Engine"]
        AIRFLOW["Apache Airflow 2.8+<br/>DAG: crypto_lakehouse_pipeline<br/>(Sensor ➔ Silver Merge ➔ Gold dbt ➔ Retrain Gate)"]
    end

    subgraph AIEngine["Continuous AI/ML Engine"]
        FEAT["5m Rolling Feature Store<br/>(Log Returns, VWAP Spread, Buy Ratio)"]
        BILSTM["PyTorch BiLSTM Volatility Predictor<br/>(Temporal Attention + Asymmetric Loss)"]
        XGB["XGBoost Microstructure Classifier<br/>(Directional Trend Predictor)"]
        MLFLOW["MLflow Model Registry<br/>(Automated Champion Evaluation & Gating)"]
    end

    subgraph WebObservability["Web Application & Observability Hub (Port 8000 / 3000)"]
        direction TB
        ADMIN["👑 Lakehouse Admin Control Panel<br/>• Medallion Layer Telemetry & Partitions<br/>• Error Handling & Interactive Trace Inspector<br/>• Service Operations (8/8 Containers Up/Down)<br/>• Dev Studio (SQL Runner, dbt Hub, JupyterLab, MLflow UI)"]
        USER["👤 General User Visualizer<br/>• Real-time Multi-Asset Candlestick Charts<br/>• 24h High/Low/Turnover Metrics<br/>• Live AI Predictive Chatbot Assistant"]
    end

    %% Flow Connections
    BWS --> PROD --> KAFKA --> S_STREAM --> BRONZE
    BVD --> BRONZE
    BRONZE --> SPARK_BATCH
    SPARK_BATCH -->|Valid Trades| SILVER
    SPARK_BATCH -->|Corrupt Records| DLQ
    SILVER --> DBT_GOLD --> GOLD
    GOLD --> FEAT --> BILSTM & XGB --> MLFLOW
    AIRFLOW -.->|Schedules & Triggers| SPARK_BATCH & DBT_GOLD & BILSTM
    GOLD & SILVER & BRONZE & MLFLOW --> ADMIN & USER
```

---

## 🌟 Key Capabilities & Highlights

### 1. Dual-Path Medallion Architecture
* **Bronze Layer (Raw Ingestion):** Append-only raw JSON tick streams partitioned by `trade_date` with schema enforcement and Delta ACID logs.
* **Silver Layer (Curated & Enriched):** PySpark deduplication on `(symbol, trade_id)` within 10-minute watermarks, strict casting (`DoubleType`, `TimestampType`), quote turnover enrichment, and corrupt trade isolation to the **Quarantine Dead Letter Queue (DLQ)**.
* **Gold Layer (Analytics & Features):** Resampled 1-minute, 5-minute, and 1-hour OHLCV candles, volume-weighted average price (VWAP), taker buy/sell ratios, and rolling volatility metrics.

### 2. Automated Data Quality & Invariant Testing (`dbt test`)
A production-grade testing suite with **49 automated tests** executed on every run:
* **Financial Invariant Assertions:** Ensures $\text{High} \ge \max(\text{Low}, \text{Open}, \text{Close})$, $\text{Low} \le \min(\text{Open}, \text{Close})$, positive prices, and non-negative volume.
* **Volume Conservation:** Asserts that $\text{Taker Buy Volume} + \text{Taker Sell Volume} = \text{Total Volume}$ within floating-point tolerance ($0.001$).
* **Time Alignment:** Verifies that candle timestamps land precisely on epoch boundaries with zero future drift.
* **Grain & Primary Key Uniqueness:** Guarantees zero duplicate candles across all time horizons.

### 3. Continuous AI/ML Modeling & MLflow Registry
* **BiLSTM + Temporal Attention:** PyTorch neural network forecasting volatility using custom asymmetric loss functions ($\alpha=1.5$) to penalize underestimation risks.
* **XGBoost Direction Classifier:** Predicts short-term price trend breakouts from order-flow microstructure features.
* **MLflow Tracking & Gating:** All model runs, hyperparameters, RMSE, AUC-ROC, and artifacts are logged in `mlflow.db`. Automatic champion-challenger promotion only promotes models exceeding the Sharpe threshold ($\Delta \ge +0.05$).

### 4. Dual-Role Observability Dashboard
Built with **FastAPI** backend and **React + Vite + Tailwind CSS** frontend:
* **👑 Lakehouse Admin:**
  * **Layer Observability:** Real-time ingestion counters, storage sizes, and partition metrics for Bronze, Silver, and Gold.
  * **Error Handling & Logs:** Interactive audit log with one-click trace inspection and resolved/active state toggling.
  * **Service Operations:** Live health monitors and start/stop controls for all 8 Docker services.
  * **Dev Studio:** Embedded interactive SQL Runner, dbt Runner, JupyterLab hub link, and direct MLflow Registry explorer.
* **👤 General User View:**
  * Interactive multi-asset Candlestick charts (`BTCUSDT`, `ETHUSDT`, `SOLUSDT`).
  * Real-time 24h market stats (High, Low, Volume, USD Turnover, 5m vectors).
  * Market AI Assistant chatbot grounded in live Lakehouse features.

### 5. Multi-Target Cloud Readiness
* **AWS Terraform IaC:** Production blueprints for S3 Lakehouse storage, Glacier Instant Retrieval lifecycle tiering, SQS event notifications, and IAM roles.
* **Databricks Delta Live Tables (DLT):** Auto Loader streaming pipeline definitions with `@dlt.expect_or_drop` assertions.
* **Multi-Target dbt:** `profiles.yml` supporting instant switching between `dev` (DuckDB), `databricks` (Unity Catalog), and `snowflake`.

---

## 📁 Repository Layout

```text
├── .github/                       # GitHub Actions CI/CD workflows
├── ai_engine/                     # Continuous Deep Learning & MLflow Engine
│   ├── evaluation/                # Performance metrics, backtesting & champion gating
│   ├── features/                  # Normalizers, cyclical time encoders & feature store
│   ├── models/                    # PyTorch BiLSTM + Attention & XGBoost models
│   ├── registry/                  # MLflow tracking database (mlflow.db) & artifacts
│   └── training/                  # End-to-end model training pipelines & checkpoints
├── data_engineering/              # Core Lakehouse & Pipeline Components
│   ├── batch/                     # PySpark Bronze-to-Silver & Gold runner scripts
│   ├── crypto_lakehouse_dbt_gold/ # dbt project (models, marts, macros, tests, profiles)
│   ├── ingestion/                 # Hot-path WebSockets & Cold-path historical downloader
│   ├── monitoring/                # PostgreSQL observability schema & db_logger
│   ├── orchestration/             # Apache Airflow DAGs, sensors, and operators
│   ├── Quarantine/                # Dead-letter queue handlers & validation rules
│   ├── streaming/                 # Kafka streaming consumers & PySpark micro-batches
│   └── utils/                     # Cloud-agnostic storage & Spark S3 config resolver
├── docs/                          # Comprehensive architectural diagrams & documentation
│   ├── architecture.md            # Docker network topology & container specs
│   ├── cloud_deployment_guide.md  # AWS, GCP, Databricks & Snowflake deployment manual
│   ├── data_flow_diagram.md       # Level 0, 1, 2 DFDs
│   ├── er_diagram.md              # Relational schemas & entity relationships
│   └── medallion_pipeline_flow.md # End-to-end sequence & state machine diagrams
├── infra/                         # Infrastructure as Code
│   ├── aws/                       # AWS Terraform (S3, IAM, SQS) & Databricks DLT
│   │   ├── databricks/            # Delta Live Tables pipeline & Workflow JSON
│   │   ├── terraform/             # Terraform main.tf, variable.tf, outputs.tf
│   │   └── .env.cloud.example     # Cloud deployment environment template
│   └── local/                     # Local Docker Compose setup & Dockerfiles
├── tests/                         # Automated testing suite
│   ├── unit/                      # PyTest unit tests (models, features, evaluation)
│   └── integration/               # End-to-end pipeline integration tests
├── web_app/                       # Web Observability & User Visualizer Hub
│   ├── backend/                   # FastAPI REST API, WebSocket proxy, and DuckDB sync
│   └── frontend/                  # React + Vite + Tailwind CSS dashboard
└── Readme.md                      # Project documentation
```

---

## 🚀 Quickstart: Running Locally with Docker

### Prerequisites
* [Docker Desktop](https://www.docker.com/products/docker-desktop/) (v24.0+ with WSL2 on Windows, or native Linux/macOS)
* [Python 3.10+](https://www.python.org/)
* Minimum 12 GB RAM allocated to Docker

### 1. Clone & Set Up Environment
```bash
git clone https://github.com/your-username/Crypto-data-engineering.git
cd Crypto-data-engineering

# Copy local environment template
cp infra/local/.env.example infra/local/.env
```

### 2. Start the Complete Lakehouse Stack
```bash
cd infra/local
docker compose up -d
```

### 3. Verify Container Health
Run `docker ps` to verify all 8 services are active:
| Container Name | Service | Exposed Port | Purpose |
| :--- | :--- | :--- | :--- |
| `web-app` | FastAPI + React Hub | `http://localhost:8000` | Lakehouse Admin & User BI Visualizer |
| `airflow-webserver` | Apache Airflow UI | `http://localhost:8080` | Pipeline orchestration & DAG monitor |
| `ai-engine` | MLflow & AI Testing Studio | `http://localhost:8888` | Model training & MLflow UI |
| `minio-s3` | S3 Object Storage | `http://localhost:9000` / `9001` | Lakehouse storage & MinIO Console |
| `kafka-broker` | Apache Kafka Broker | `localhost:9092` / `29092` | Real-time trade stream ingestion |
| `postgres-airflow` | PostgreSQL Database | `localhost:5432` | Airflow metadata & Observability schema |
| `de-workspace` | Data Engineering Engine | Internal CLI | PySpark batch jobs & dbt test suite |
| `airflow-scheduler` | Airflow Daemon | Internal | Task scheduling & worker triggers |

### 4. Run the Pipeline & Validate Data Quality
```bash
# Execute PySpark Silver Invariant Batch Ingestion
docker exec de-workspace python /workspace/data_engineering/batch/bronze_to_silver.py

# Execute Gold dbt Marts and Invariant Tests (49 tests)
docker exec -w /workspace/data_engineering/crypto_lakehouse_dbt_gold de-workspace dbt run --profiles-dir .
docker exec -w /workspace/data_engineering/crypto_lakehouse_dbt_gold de-workspace dbt test --profiles-dir .

# Run AI Model Evaluation Unit Tests
docker exec -e PYTHONPATH=/workspace ai-engine pytest tests/unit
```

---

## ☁️ Cloud Deployment (AWS & Databricks)

### 1. Deploy AWS Infrastructure via Terraform
```bash
cd infra/aws/terraform
terraform init
terraform plan
terraform apply -auto-approve
```

### 2. Deploy Databricks Delta Live Tables (DLT)
1. Open your Databricks Workspace $\to$ **Delta Live Tables** $\to$ **Create Pipeline**.
2. Select [infra/aws/databricks/dlt_crypto_medallion.py](file:///infra/aws/databricks/dlt_crypto_medallion.py) as source code.
3. Configure the Unity Catalog target (`crypto_lakehouse.gold`) and start the pipeline.

### 3. Configure Multi-Target dbt
Set `DBT_TARGET=databricks` or `DBT_TARGET=snowflake` along with the credentials defined in [infra/aws/.env.cloud.example](file:///infra/aws/.env.cloud.example).

---

## 📊 Observability & Web Endpoints

* **Lakehouse Admin & BI Visualizer:** [http://localhost:8000](http://localhost:8000)
* **Airflow DAG Orchestrator:** [http://localhost:8080](http://localhost:8080) (Default login: `airflow` / `airflow`)
* **MinIO Object Browser:** [http://localhost:9001](http://localhost:9001) (Default login: `minioadmin` / `minioadminpassword`)
* **FastAPI OpenAPI Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 📜 License
Distributed under the MIT License. See `LICENSE` for more information.
