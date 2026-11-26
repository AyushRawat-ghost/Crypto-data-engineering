# ⚡ Real-Time Crypto Lakehouse Platform

A production-grade, end-to-end **Cryptocurrency Lakehouse & Data Engineering Platform** implementing a dual-path (Lambda/Kappa) streaming and batch architecture. The system ingests tick-level trade and order book data for major crypto pairs (`BTCUSDT`, `ETHUSDT`, `SOLUSDT`), enforces strict financial invariants across an ACID **Medallion Architecture (Bronze $\to$ Silver $\to$ Gold + Quarantine DLQ)**, orchestrates continuous pipelines via **Apache Airflow**, and serves telemetry and analytics through a **FastAPI + React Observability Hub**.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Sources["External Market Data Sources"]
        BV["Binance Vision Data Dumps<br/>(Historical Monthly Archives)"]
        BWS["Binance Spot WebSocket API<br/>(BTCUSDT, ETHUSDT, SOLUSDT)"]
    end

    subgraph Ingestion["Ingestion Layer (Data Engineering)"]
        CD["Cold Batch Downloader<br/>(data_engineering/ingestion/cold_path)"]
        HWM["Hot WebSocket Multiplexer<br/>(data_engineering/ingestion/hot_path)"]
        KB["Apache Kafka Broker<br/>(Topic: crypto.trades.v1)"]
        SSS["Spark Structured Streaming<br/>(spark_bronze_stream.py)"]
    end

    subgraph Storage["Lakehouse Storage Engine (MinIO / S3 / GCS + Delta Lake)"]
        BZ["Bronze Delta Table<br/>s3a://crypto-lakehouse/bronze/crypto_trades<br/>(874.2M+ Raw Records)"]
        SV["Silver Delta Table<br/>s3a://crypto-lakehouse/silver/crypto_trades<br/>(73.6M+ Clean Curated Records)"]
        DLQ["Quarantine Delta DLQ<br/>s3a://crypto-lakehouse/silver/quarantine_dlq<br/>(0 Rejects / 100% Quality Pass)"]
        GD["Gold DuckDB / Delta Marts<br/>dev.duckdb / gold.duckdb<br/>(1m, 5m, 1h OHLCV & Feature Store)"]
    end

    subgraph Processing["Batch & Transformation Engines"]
        SE["PySpark Batch Invariant Engine<br/>(data_engineering/batch/bronze_to_silver.py)"]
        DBT["dbt-duckdb Transformation Engine<br/>(data_engineering/crypto_lakehouse_dbt_gold)"]
    end

    subgraph AIEngine["Continuous AI/ML & Deep Learning Engine (ai_engine)"]
        FL["Gold Feature Loader & Temporal Encoders<br/>(ai_engine/features)"]
        LSTM["Bi-LSTM Volatility Predictor + Temporal Attention<br/>(Asymmetric Loss alpha=1.5)"]
        XGB["XGBoost Microstructure Direction Classifier<br/>(Multi-Class Trade Direction)"]
        REG["Model Registry & Champion Gating<br/>(Sharpe Ratio Delta Rule >= +0.05)"]
        INF["CryptoPredictor Fast Inference<br/>(In-Memory Zero-Downtime Hot-Reload)"]
    end

    subgraph Orchestration["Workflow Orchestration (Apache Airflow)"]
        AF["DAG: crypto_lakehouse_pipeline<br/>Sensor ➔ Silver Spark Batch ➔ Gold dbt ➔ Retrain AI Gate"]
    end

    subgraph Observability["Observability & Diagnostics Hub"]
        PG["PostgreSQL Database<br/>Schema: observability<br/>(Pipeline Runs, Errors & Partitions)"]
        FAP["FastAPI Backend Engine<br/>(Port 8000 /api/*)"]
        RCT["React Vite Frontend<br/>(Port 3000 / 8000 Live Dev)"]
    end

    %% Ingestion Flows
    BV -->|Direct HTTP Ingest & S3 Put| CD
    CD -->|Append Partitioned Delta| BZ
    BWS -->|Live WS Multiplexing| HWM
    HWM -->|Kafka Producer| KB
    KB -->|Continuous Micro-Batch| SSS
    SSS -->|Streaming Delta Append| BZ

    %% Medallion Flows
    BZ -->|Read Raw Partitions| SE
    SE -->|Clean / Valid Records| SV
    SE -->|Breached Quality Invariants| DLQ
    SE -.->|Run Status & Telemetry| PG

    SV -->|dbt source scan| DBT
    DLQ -->|dbt source scan| DBT
    DBT -->|Materialize Marts & Candlesticks| GD

    %% AI / ML Flows
    GD -->|Load 5m Microstructure Features| FL
    FL -->|Sequence Windows & Rolling Scalers| LSTM
    FL -->|Feature Matrix| XGB
    LSTM & XGB -->|Backtest Sharpe & Accuracy| REG
    REG -->|Hot-Promote Champion Weights| INF

    %% Orchestration Control
    AF -.->|Schedules & Triggers| SE
    AF -.->|Executes Models & Tests| DBT
    AF -.->|Triggers Retraining If Threshold Met| LSTM
    AF -.->|Promotes Challenger Model| REG
    AF -.->|Syncs Telemetry| PG

    %% Observability Hub
    GD -.->|Analytical Queries| FAP
    PG -.->|Telemetry & Incident Queries| FAP
    INF -.->|Live Inferences & Model Status| FAP
    FAP -->|REST APIs & Auto-Refresh| RCT
```

---

## 💎 Medallion Lakehouse Architecture

### 1. Bronze Layer (Raw Ingestion)
- **Target Path:** `s3a://crypto-lakehouse/bronze/crypto_trades`
- **Volume:** **874,204,144 raw records** committed across 121,691 active Parquet files in Delta Lake.
- **Contract:**
  | Column | Spark DataType | Description |
  | :--- | :--- | :--- |
  | `key` | `StringType` | Ingestion symbol identifier (`SOLUSDT`, `BTCUSDT`, etc.) |
  | `raw_payload` | `StringType` | Untouched JSON payload containing `{s, t, p, q, T, m}` |
  | `source` | `StringType` | Origin tag (`binance_vision_cold` or `websocket_hot`) |
  | `ingested_at` | `TimestampType` | Ingestion arrival timestamp |
  | `trade_date` | `StringType` | Physical partition key (`YYYY-MM-DD`) |

---

### 2. Silver Layer (Clean, Enriched & Deduplicated)
- **ETL Script:** `data_engineering/batch/bronze_to_silver.py`
- **Target Path:** `s3a://crypto-lakehouse/silver/crypto_trades`
- **Volume:** **94,434,426 clean records** across 175 active Parquet files.
- **Core Transformations & Financial Invariants:**
  1. **Dual-Epoch Timestamp Normalization:** Historical cold loads record timestamps in microseconds (`16 digits`), while live WebSocket streams record milliseconds (`13 digits`). The Silver ETL dynamically converts both into proper UTC Timestamps.
  2. **Decimal Precision Guard:** Replaces floating-point math with exact `DecimalType(18, 8)` to prevent currency rounding errors.
  3. **Composite Deduplication:** Drops duplicates across cold and hot streams on composite key `(symbol, trade_id)`.
  4. **Financial Enrichments:**
     - `quote_volume = price * quantity` (`DecimalType(24, 8)`)
     - `taker_side = CASE WHEN is_buyer_maker THEN 'SELL' ELSE 'BUY' END`
  5. **Incremental Partition Skipping:** Uses high-speed S3 prefix metadata scanning to instantly identify and skip partitions already processed in Silver.

---

### 3. Quarantine Dead-Letter Queue (DLQ)
- **Script:** `data_engineering/Quarantine/crypto_trades_dlq.py`
- **Target Path:** `s3a://crypto-lakehouse/silver/quarantine_dlq`
- **Volume:** **0 rows** (100% data quality passing rate across historical archives).
- **Enforced Invariant Rules:**
  - `MALFORMED_JSON`: Payload fails JSON parsing against Binance schema.
  - `MISSING_TRADE_ID`: `trade_id IS NULL`.
  - `MISSING_SYMBOL`: `symbol IS NULL OR symbol = ''`.
  - `INVALID_PRICE`: `price IS NULL OR price <= 0`.
  - `INVALID_QUANTITY`: `quantity IS NULL OR quantity <= 0`.
  - `MISSING_MAKER_FLAG`: `is_buyer_maker IS NULL`.
  - `INVALID_TIMESTAMP`: `trade_time IS NULL`.
- Rejected records are hashed via `xxhash64` and quarantined with failure reasons without crashing batch execution.

---

### 4. Gold Layer (dbt Analytics Marts)
- **Project Directory:** `data_engineering/crypto_lakehouse_dbt_gold/`
- **Engine:** `dbt-duckdb` querying and writing Delta tables directly on S3 / local DuckDB.
- **Models & Current Row Counts (Entire Silver Layer):**
  | Model | Materialization | Description | Current Rows |
  | :--- | :--- | :--- | :--- |
  | `fct_crypto_ohlcv_1m` | Table | 1-minute OHLCV candlestick time buckets | **194,670** |
  | `fct_crypto_ohlcv_5m` | Table | 5-minute OHLCV candlestick time buckets | **38,937** |
  | `fct_crypto_1h` | Table | 1-hour OHLCV candlestick time buckets | **3,247** |
  | `fct_daily_market_summary` | Table | Daily macro market aggregates | **139** |
  | `fct_ml_crypto_features_5m` | Table | Feature store (RSI, MACD, Bollinger Bands, Volatility) | **38,937** |
  | `fct_qurantine_audit` | Table | Quarantine DLQ reconciliation & reject rate audit | **0** |
- **Data Invariant Testing:** Includes automated dbt test suite (`tests/assert_ohlcv_invariants.sql`) ensuring $High \ge Low$, $High \ge Open$, $High \ge Close$, and $Volume \ge 0$ (100% PASS).

---

### 5. Workflow Orchestration (Apache Airflow)
- **DAG File:** `data_engineering/orchestration/dags/crypto_lakehouse_pipeline.py`
- **Execution Pipeline:**
  1. `detect_new_bronze_data`: Sensor inspecting PostgreSQL `observability.bronze_pipeline_runs` for newly arrived raw partitions.
  2. `run_bronze_to_silver_batch`: Incremental PySpark job merging valid records into Silver and routing corrupt records to DLQ.
  3. `run_gold_dbt_marts`: Runs `dbt run` and `dbt test` to rebuild candlestick marts and verify financial invariants.
  4. `check_ai_training_threshold`: Conditional volume gate ($N \ge 50,000$ new trades) deciding whether to trigger continuous model retraining or skip to conserve compute.
  5. `train_candidate_model`: Retrains deep Bi-LSTM and XGBoost models on latest feature mart snapshots inside the `ai-engine` container.
  6. `evaluate_and_swap_model`: Runs champion-vs-challenger evaluation and hot-promotes superior models.

---

### 6. Continuous AI/ML & Deep Learning Platform (`ai_engine`)
A high-frequency quantitative microstructure modeling and continuous retraining (CT) system:

- **Feature Store & Sliding Windows:**
  - Loads 12 microstructure features (`open, high, low, close, volume, log_return_5m, log_return_15m, vwap_spread_bps, buy_ratio, high_low_spread_bps, sma_1h, rolling_volatility_1h`) plus cyclical temporal encodings (`sin_time, cos_time, sin_day, cos_day`) from `fct_ml_crypto_features_5m`.
  - PyTorch `CryptoTimeSeriesDataset` slices sequence lookback windows ($60 \times 5\text{m} = 5\text{ hours}$) with zero lookahead bias via rolling Z-score normalizers.
- **Deep Bi-LSTM Volatility Predictor:**
  - 2-Layer Bidirectional LSTM with Multi-Head Temporal Attention focusing on recent volatility regime changes.
  - Penalized via `AsymmetricVolatilityLoss` ($\alpha = 1.5$) which scales underprediction error by $\alpha$ to protect quantitative risk engines from catastrophic unexpected drawdowns.
- **XGBoost Direction Classifier:**
  - Histogram-accelerated gradient boosted trees predicting next-interval price returns (`0: Down`, `1: Neutral`, `2: Up`).
- **Champion vs. Challenger Gating:**
  - Automated quantitative registry ([ai_engine/training/checkpoint_manager.py](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/ai_engine/training/checkpoint_manager.py)) evaluating candidate models against the active Champion.
  - Requires $\ge +0.05$ annualized Sharpe Ratio improvement over the current Champion before checkpoint promotion.
- **Zero-Downtime Serving & Hot-Swapping:**
  - `CryptoPredictor` continuously monitors [model_manifest.json](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/ai_engine/registry/model_manifest.json) and dynamically swaps model weights in RAM without server restarts.
- **Automated Test Suite:**
  - 17 unit and integration tests passing (`tests/unit` & `tests/integration`) covering scalers, attention layers, asymmetric loss, backtesters, gating rules, and end-to-end retraining.

---

### 7. Full-Stack Observability Hub
A unified control room built with **FastAPI** and **React (Vite, Tailwind CSS, Lucide Icons)**:

- **React Vite Live Dev Server:** `http://localhost:3000` (instant HMR).
- **FastAPI Production Server:** `http://localhost:8000/dashboard` (served directly by Python).
- **Theme-Coded Layer Views:**
  - 🟠 **Bronze (`#F59E0B`):** Real-time ingestion counters, batch history, partition storage metrics.
  - ⚪ **Silver (`#94A3B8`):** Clean vs. Quarantined metrics, 7 active DQ rules matrix, dual schema inspection.
  - 🟡 **Gold (`#FACC15`):** Candlestick time aggregations, VWAP metrics, feature store status.
  - 🟣 **AI Engine (`#A855F7`):** Feature store inspection and model architecture specifications.
  - 🟢 **Web App (`#10B981`):** Container health checks, disk space, and REST API catalog.

---

## ☁️ Running in Cloud Environments (AWS / GCP)

The entire pipeline is architected to run seamlessly in production cloud environments. For full cloud architecture mappings, IAM configurations, and deployment scripts, refer to the **[Cloud Deployment Guide](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/cloud_deployment_guide.md)**.

### Service Mapping Summary:
- **Object Storage:** Amazon S3 / Google Cloud Storage (GCS) replaces local MinIO.
- **Spark Execution:** AWS EMR Serverless / AWS Glue or GCP Dataproc Serverless replaces local Docker Spark.
- **Airflow:** Amazon MWAA or GCP Cloud Composer 3 hosts `crypto_lakehouse_pipeline.py`.
- **Database:** Amazon RDS PostgreSQL or GCP Cloud SQL replaces local PostgreSQL container.
- **Streaming Buffer:** Amazon MSK or Managed Kafka replaces local Kafka container.

---

## 📂 Project Structure

```text
Crypto-data-engineering/
├── README.md                                    # System architecture & operations manual
├── .env                                         # Local environment secrets & S3 credentials
├── .gitignore                                   # Multi-cloud & data-safe Git ignore rules
│
├── data_engineering/                            # Core Data Engineering codebase
│   ├── config/
│   │   ├── base_settings.py                     # Pydantic configuration & S3 settings
│   │   └── spark_session.py                     # SparkSession builder with Delta & S3A configs
│   ├── batch/
│   │   ├── bronze_to_silver.py                  # PySpark Bronze -> Silver & Quarantine ETL
│   │   ├── run_gold_dbt.py                      # Gold dbt build, test & DuckDB sync script
│   │   └── schemas/
│   │       └── silver_schemas.py                # StructType schemas for Silver & DLQ tables
│   ├── crypto_lakehouse_dbt_gold/               # dbt project for Gold analytics marts
│   │   ├── dbt_project.yml                      # dbt project settings
│   │   ├── models/                              # Staging & Gold mart SQL models
│   │   └── tests/                               # Financial invariant test suites
│   ├── ingestion/
│   │   ├── cold_path/                           # Binance Vision historical batch downloader
│   │   └── hot_path/                            # Binance real-time WebSocket multiplexer -> Kafka
│   ├── streaming/
│   │   └── jobs/
│   │       └── spark_bronze_stream.py           # Spark Structured Streaming Kafka -> Bronze Delta
│   ├── monitoring/
│   │   ├── db_logger.py                         # PostgreSQL observability & run telemetry logger
│   │   ├── init_observability_schema.sql        # Observability schema DDL for PostgreSQL
│   │   └── sync_lakehouse_telemetry.py          # Delta partition metadata sync utility
│   ├── orchestration/
│   │   └── dags/
│   │       └── crypto_lakehouse_pipeline.py     # End-to-end Airflow orchestrator DAG
│   └── Quarantine/
│       └── crypto_trades_dlq.py                 # Delta Lake Quarantine inspection & audit script
│
├── web_app/                                     # Full-stack observability dashboard
│   ├── backend/
│   │   └── app/
│   │       ├── main.py                          # FastAPI server & static distribution mount
│   │       └── routers/                         # Bronze, Silver, Gold, and Lakehouse API routers
│   └── frontend/                                # React 18 + Vite + Tailwind CSS dashboard
│
├── ai_engine/                                   # Continuous AI/ML & Deep Learning Platform
│   ├── config/                                  # Pydantic AI settings & model hyperparameters
│   ├── features/                                # Gold feature loader, rolling normalizers & datasets
│   ├── models/                                  # PyTorch Bi-LSTM with Attention & XGBoost models
│   ├── evaluation/                              # Sharpe ratio backtester & regression metrics
│   ├── training/                                # Continuous training loops & checkpoint gating
│   ├── inference/                               # Predictor with zero-downtime hot-swap & FastAPI router
│   └── registry/                                # model_manifest.json & versioned checkpoints
│
├── tests/                                       # AI & Data Engineering Automated Test Suite
│   ├── unit/                                    # Feature scalers, models, loss & gating unit tests
│   └── integration/                             # End-to-end continuous training & hot-swap tests
│
├── docs/                                        # Comprehensive technical documentation
│   ├── README.md                                # Documentation index & quick links
│   ├── cloud_deployment_guide.md                # AWS & GCP cloud deployment guide
│   ├── architecture.md                          # Infrastructure design & Docker topology
│   ├── data_flow_diagram.md                     # Level 0, 1 & 2 Data Flow Diagrams
│   ├── medallion_pipeline_flow.md               # Sequence & State Machine diagrams
│   └── er_diagram.md                            # Complete Relational ER diagram
│
└── infra/local/                                 # Containerized local infrastructure
    ├── docker-compose.yml                       # Docker Compose topology (8 services)
    └── dockerfiles/                             # Dockerfiles for DE, Web, and AI services
```

---

## 🚀 Getting Started (Local Development)

### 1. Start Infrastructure Stack
```bash
docker compose --env-file infra/local/.env -f infra/local/docker-compose.yml up -d
```

### 2. Run the Silver Layer ETL
```bash
# Inside de-workspace container:
python /workspace/data_engineering/batch/bronze_to_silver.py
```

### 3. Run the Gold dbt Marts
```bash
python /workspace/data_engineering/batch/run_gold_dbt.py
```

### 4. Access the Interfaces
- **Observability Dashboard (React):** `http://localhost:3000`
- **API Documentation (FastAPI):** `http://localhost:8000/docs`
- **Airflow Orchestrator:** `http://localhost:8080` (airflow / airflow)
- **MinIO S3 Console:** `http://localhost:9001` (minioadmin / minioadminpassword)

---

## 📈 Roadmap

- [x] **Bronze Ingestion:** Cold historical batch downloaders + live WebSocket streaming into Delta Lake (874.2M+ rows).
- [x] **Silver Transformation:** Clean deduplication, Decimal(18,8) casting, financial enrichments, and DLQ routing (73.6M+ rows).
- [x] **Gold Layer (dbt):** 1m/5m/1h OHLCV candlesticks, rolling VWAP, feature marts, and financial invariant testing.
- [x] **Orchestration (Airflow):** End-to-end Medallion DAG with sensor, batch ETL, dbt marts, and conditional training gate.
- [x] **Observability Hub:** Full-stack FastAPI + React dashboard with layer themes, stack traces, and partition telemetry.
- [x] **Cloud Architecture:** Multi-cloud deployment guide for AWS (S3, EMR, MWAA) and GCP (GCS, Dataproc, Composer).
- [x] **AI/ML Engine:** Feature matrix generation from `fct_ml_crypto_features_5m`, PyTorch Bi-LSTM volatility model with temporal attention, XGBoost directional classifier, Champion/Challenger gating, and zero-downtime hot-reloading.
