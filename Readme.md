# ⚡ Real-Time Crypto Lakehouse & AI Microstructure Platform

A production-grade, end-to-end **Cryptocurrency Lakehouse and Machine Learning Platform** implementing a dual-path (Lambda/Kappa) streaming and batch architecture. The system ingests tick-level trade and order book data for major crypto pairs (`BTCUSDT`, `ETHUSDT`, `SOLUSDT`), enforces strict financial invariants across a **Medallion Architecture (Bronze $\to$ Silver $\to$ Gold + Quarantine DLQ)**, and serves analytics and ML features through a **FastAPI + React Observability Hub**.

---

## 🏛️ System Architecture

```
                                      ┌─────────────────────────────────────────────────────────┐
                                      │                    DATA INGESTION                       │
                                      └────────────────────────────┬────────────────────────────┘
                                                                   │
                                     ┌─────────────────────────────┴────────────────────────────┐
                                     ▼                                                          ▼
                     ┌──────────────────────────────┐                           ┌──────────────────────────────┐
                     │          COLD PATH           │                           │           HOT PATH           │
                     │  Binance Vision Data Dumps   │                           │ Binance Real-Time WebSocket  │
                     │ (Historical Monthly Batches) │                           │  (BTC, ETH, SOL Multiplexer) │
                     └──────────────┬───────────────┘                           └──────────────┬───────────────┘
                                    │                                                          │
                                    │ Direct S3 Upload                                         ▼
                                    │                                            ┌───────────────────────────┐
                                    │                                            │    Apache Kafka Broker    │
                                    │                                            │  (crypto.trades.v1 topic) │
                                    │                                            └─────────────┬─────────────┘
                                    │                                                          │
                                    │                                                          ▼
                                    │                                            ┌───────────────────────────┐
                                    │                                            │ Spark Structured Stream   │
                                    │                                            │ (Continuous Micro-Batch)  │
                                    │                                            └─────────────┬─────────────┘
                                    │                                                          │
                                    └──────────────────────────┬───────────────────────────────┘
                                                               │
                                                               ▼
                     ┌──────────────────────────────────────────────────────────────────────────────────┐
                     │                  BRONZE LAYER (s3a://crypto-lakehouse/bronze/)                   │
                     │           874M+ Raw JSON Payloads · Immutable Delta Lake Partitioning            │
                     └─────────────────────────────────────────┬────────────────────────────────────────┘
                                                               │
                                                               ▼
                     ┌──────────────────────────────────────────────────────────────────────────────────┐
                     │             SILVER LAYER ETL (data_engineering/batch/bronze_to_silver.py)        │
                     │   Timestamp Epoch Fix (µs/ms) · Decimal(18,8) Precision · (symbol, t) Dedup     │
                     └────────────────────────┬────────────────────────────────┬────────────────────────┘
                                              │                                │
                           7 Data Quality Invariants Met                       │ Violates Quality Invariant
                                              ▼                                ▼
┌────────────────────────────────────────────────────────────────────────┐ ┌────────────────────────────────────────────────────┐
│              SILVER TABLE (silver.crypto_trades)                       │ │        QUARANTINE DLQ (quarantine.crypto_trades_dlq)    │
│  trade_id (PK), symbol (PK), price, quantity, quote_volume,           │ │  record_hash (PK), raw_payload, failed_rules,    │
│  taker_side (BUY/SELL), is_buyer_maker, trade_time, trade_date (PART) │ │  quarantined_at, trade_date (PART)               │
└───────────────────────────────────┬────────────────────────────────────┘ └────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌───────────────────────────────────────────────────────────────────────────────────────────────────────┐
│              GOLD LAYER MARTS (data_engineering/crypto_lakehouse_dbt_gold/)                           │
│     dbt-duckdb Powered Models · 1m / 5m / 1h OHLCV Candlesticks · Continuous Rolling VWAP             │
└───────────────────────────────────┬───────────────────────────────────────────────────────────────────┘
                                    │
                  ┌─────────────────┴──────────────────┐
                  ▼                                    ▼
┌───────────────────────────────────┐ ┌─────────────────────────────────────────────────────────────────┐
│     AI & ML FEATURE PLATFORM      │ │             FASTAPI + REACT OBSERVABILITY HUB                   │
│  PyTorch LSTM Volatility Engine   │ │  Port 8000 (FastAPI API) · Port 3000 (React Vite Live Dev)      │
│  XGBoost Microstructure Models    │ │  Real-Time Telemetry · Stack Trace Diagnostics · Error Resolve  │
│  JupyterLab (ai-engine:8888)      │ │  Dedicated Schemas & Metrics per Medallion Layer                │
└───────────────────────────────────┘ └─────────────────────────────────────────────────────────────────┘
```

---

## 💎 Medallion Lakehouse Architecture

### 1. Bronze Layer (Raw Ingestion)
- **Target Path:** `s3a://crypto-lakehouse/bronze/crypto_trades`
- **Volume:** **874,204,144+ raw trade records** committed to MinIO S3.
- **Contract:**
  | Column | Spark DataType | Description |
  | :--- | :--- | :--- |
  | `key` | `StringType` | Ingestion symbol identifier (`SOLUSDT`, `BTCUSDT`, etc.) |
  | `raw_payload` | `StringType` | Untouched JSON payload containing `{s, t, p, q, T, m}` |
  | `source` | `StringType` | Origin tag (`binance_vision_cold` or `websocket_hot`) |
  | `ingested_at` | `TimestampType` | Ingestion arrival timestamp |
  | `trade_date` | `StringType` | Physical partition key |

---

### 2. Silver Layer (Clean, Enriched & Deduplicated)
- **ETL Script:** `data_engineering/batch/bronze_to_silver.py`
- **Target Path:** `s3a://crypto-lakehouse/silver/crypto_trades`
- **Core Transformations & Financial Invariants:**
  1. **Dual-Epoch Timestamp Normalization:** Historical cold loads record timestamps in microseconds (`16 digits`), while live WebSocket streams record milliseconds (`13 digits`). The Silver ETL dynamically converts both into proper UTC Timestamps.
  2. **Decimal Precision Guard:** Replaces floating-point math with exact `DecimalType(18, 8)` to prevent currency rounding errors.
  3. **Composite Deduplication:** Drops duplicates across cold and hot streams on composite key `(symbol, trade_id)`.
  4. **Financial Enrichments:**
     - `quote_volume = price * quantity` (`DecimalType(24, 8)`)
     - `taker_side = CASE WHEN is_buyer_maker THEN 'SELL' ELSE 'BUY' END`
  5. **Daily Partitioning:** Physically clustered on `trade_date`.

---

### 3. Quarantine Dead-Letter Queue (DLQ)
- **Script:** `data_engineering/Quarantine/crypto_trades_dlq.py`
- **Target Path:** `s3a://crypto-lakehouse/quarantine/crypto_trades_dlq`
- **Invariant Rules:**
  - `MALFORMED_JSON`: Payload fails JSON parsing against Binance schema.
  - `MISSING_TRADE_ID`: `trade_id IS NULL`.
  - `MISSING_SYMBOL`: `symbol IS NULL OR symbol = ''`.
  - `INVALID_PRICE`: `price IS NULL OR price <= 0`.
  - `INVALID_QUANTITY`: `quantity IS NULL OR quantity <= 0`.
  - `MISSING_MAKER_FLAG`: `is_buyer_maker IS NULL`.
  - `INVALID_TIMESTAMP`: `trade_time IS NULL`.
- Rejected records are hashed via `xxhash64` and quarantined without failing the primary pipeline.

---

### 4. Gold Layer (dbt Analytics Marts)
- **Project Directory:** `data_engineering/crypto_lakehouse_dbt_gold/`
- **Engine:** `dbt-duckdb` querying and writing Delta tables directly on MinIO S3.
- **Analytics Models:**
  - High-frequency 1-minute, 5-minute, and 1-hour OHLCV candlestick bars.
  - Rolling Volume Weighted Average Price (VWAP) benchmarks.
  - Buy vs. Sell volume ratios and taker pressure indicators.

---

### 5. Full-Stack Observability Hub
A unified control room built with **Python (FastAPI)** and **React (Vite, Tailwind CSS, Lucide Icons)**:

- **Dual Access Modes:**
  - **React Vite Live Dev Server:** `http://localhost:3000` (features instant Hot Module Replacement).
  - **FastAPI Production Server:** `http://localhost:8000/dashboard` (served directly by Python).
- **Responsive Hamburger Navigation:**
  - 🟠 **Bronze Layer (`#F59E0B` Amber):** Real-time ingestion counters, batch history, partition storage metrics.
  - ⚪ **Silver Layer (`#94A3B8` Slate):** Clean vs. Quarantined metrics, 7 active DQ rules matrix, dual schema inspection.
  - 🟡 **Gold Layer (`#FACC15` Gold):** Aggregation window states, VWAP metrics, candlestick schemas.
  - 🟣 **AI Engine (`#A855F7` Purple):** PyTorch LSTM & XGBoost model telemetry, feature engineering manifest.
  - 🟢 **Web App (`#10B981` Emerald):** Host disk space (100+ GB monitored), 8 Docker container health checks, API catalog.
- **Diagnostics & Error Mitigation:**
  - Full Python/Java stack trace viewer modal.
  - One-click error resolution persistent in PostgreSQL (`observability.bronze_error_logs`).

---

## 📂 Project Structure

```text
Crypto-data-engineering/
├── README.md                                    # Comprehensive system documentation
├── .env                                         # Local environment secrets & S3 credentials
├── .gitignore                                   # Global Git ignore rules
│
├── data_engineering/                            # Core Data Engineering codebase
│   ├── config/
│   │   ├── base_settings.py                     # Pydantic environment configuration
│   │   └── spark_session.py                     # SparkSession builder with Delta & S3A configs
│   ├── batch/
│   │   ├── bronze_to_silver.py                  # PySpark Bronze -> Silver & Quarantine ETL
│   │   └── schemas/
│   │       └── silver_schemas.py                # StructType schemas for Silver & DLQ tables
│   ├── crypto_lakehouse_dbt_gold/               # dbt project for Gold analytics marts
│   │   ├── dbt_project.yml                      # dbt project configuration
│   │   └── models/                              # Staging and marts SQL models
│   ├── ingestion/
│   │   ├── cold_path/                           # Binance Vision historical batch downloader & loader
│   │   └── hot_path/                            # Binance real-time WebSocket multiplexer -> Kafka
│   ├── streaming/
│   │   └── jobs/
│   │       └── spark_bronze_stream.py           # Spark Structured Streaming Kafka -> Bronze Delta
│   ├── monitoring/
│   │   ├── db_logger.py                         # PostgreSQL observability & run telemetry logger
│   │   ├── init_observability_schema.sql        # Observability schema DDL for PostgreSQL
│   │   └── sync_lakehouse_telemetry.py          # Delta partition metadata sync utility
│   └── Quarantine/
│       └── crypto_trades_dlq.py                 # Delta Lake Quarantine inspection & audit script
│
├── web_app/                                     # Full-stack observability dashboard
│   ├── backend/
│   │   └── app/
│   │       ├── main.py                          # FastAPI server & static distribution mount
│   │       └── routers/
│   │           ├── bronze_reporting.py          # Bronze REST endpoints & error resolution
│   │           ├── silver_reporting.py          # Silver & Quarantine telemetry endpoints
│   │           └── lakehouse_overview.py        # System health & architectural endpoints
│   └── frontend/                                # React 18 + Vite + Tailwind CSS dashboard
│       ├── package.json                         # Frontend dependencies (lucide-react, etc.)
│       ├── vite.config.js                       # Proxy configuration to FastAPI backend
│       └── src/
│           ├── App.jsx                          # Main React dashboard controller & polling state
│           └── components/
│               ├── Header.jsx                   # Live status pill & countdown auto-refresh
│               ├── Sidebar.jsx                  # Hamburger drawer & Medallion accordions
│               ├── BronzeView.jsx               # Bronze ingestion KPIs & execution table
│               ├── SilverView.jsx               # Silver telemetry, DQ matrix & schema tabs
│               ├── GoldView.jsx                 # Candlestick aggregations & VWAP indicators
│               ├── AiView.jsx                   # Model specifications & feature store
│               ├── WebAppView.jsx               # Container health & REST route catalog
│               └── ErrorModal.jsx               # Stack trace diagnostics modal
│
├── ai_engine/                                   # AI Microstructure & Predictive Modeling
│   └── models/                                  # PyTorch LSTM & XGBoost model weights
│
└── infra/local/                                 # Containerized local infrastructure
    ├── docker-compose.yml                       # Docker Compose topology (8 services)
    └── dockerfiles/
        ├── Dockerfile.de                        # PySpark, Delta, dbt-duckdb workspace
        ├── Dockerfile.web                       # FastAPI & Node.js 20 web environment
        └── Dockerfile.ai                        # JupyterLab & PyTorch environment
```

---

## 🚀 Getting Started

### 1. Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (with Linux Containers enabled)
- Python 3.11+
- Node.js 20+ & npm

### 2. Start the Lakehouse Infrastructure
Spin up the local Docker network and all 8 dependent services (MinIO S3, Kafka, PostgreSQL, Airflow, AI Engine, Web App):

```bash
docker compose --env-file infra/local/.env -f infra/local/docker-compose.yml up -d
```

### 3. Initialize PostgreSQL Observability Schema
Apply the observability tables to track pipeline executions and error incidents:

```powershell
Get-Content "data_engineering/monitoring/init_observability_schema.sql" -Raw | docker exec -i postgres-airflow psql -U airflow -d airflow
```

### 4. Execute the Silver Layer ETL
Transform raw Bronze trades into pristine Silver records and route invalid rows to the DLQ:

```bash
# Inside de-workspace container:
python /workspace/data_engineering/batch/bronze_to_silver.py

# Or process a specific daily partition:
python /workspace/data_engineering/batch/bronze_to_silver.py --date 2024-11-01
```

### 5. Inspect the Quarantine Dead-Letter Queue
Inspect any corrupt records flagged during Silver processing:

```bash
python /workspace/data_engineering/Quarantine/crypto_trades_dlq.py
```

### 6. Launch the Observability Dashboard
- **React Vite Development Server:**
  ```powershell
  cd web_app/frontend
  npm run dev
  # Accessible at: http://localhost:3000
  ```
- **FastAPI Production Server:**
  ```powershell
  # Accessible at: http://localhost:8000/dashboard
  ```

---

## 🛡️ Data Quality & Reliability Guarantees

| Invariant | Mechanism | Impact |
| :--- | :--- | :--- |
| **Financial Accuracy** | `DecimalType(18, 8)` | Prevents IEEE-754 floating-point inaccuracies during multi-million trade aggregations. |
| **Idempotent Commits** | Delta Lake `MERGE INTO` | Allows rerunning batch dates without duplicating records. |
| **Microsecond Robustness** | Timestamp dynamic scaling | Seamlessly bridges historical batch archives (µs) and WebSocket streams (ms). |
| **Fault Isolation** | Dead-Letter Queue (DLQ) | Bad data is quarantined into a dedicated Delta table rather than aborting high-throughput processing. |
| **Auditable Lineage** | PostgreSQL Observability | Every run, row count, byte volume, and traceback is permanently recorded for compliance. |

---

## 📈 Roadmap

- [x] **Bronze Ingestion:** Cold historical batch downloaders + live WebSocket streaming into Delta Lake.
- [x] **Silver Transformation:** Clean deduplication, Decimal casting, financial enrichments, and DLQ routing.
- [x] **Observability Hub:** Full-stack FastAPI + React dashboard with layer themes and stack trace inspection.
- [ ] **Gold Layer (dbt):** 1m/5m/1h OHLCV candlesticks, VWAP metrics, and test suites.
- [ ] **Orchestration (Airflow):** Automated scheduled DAGs with end-to-end Medallion dependencies.
- [ ] **AI Predictions:** PyTorch LSTM microstructure forecasting trained directly from Gold tables.
- [ ] **Cloud Deployment:** Migration of containers to AWS (EKS / ECS, S3, MSK, RDS).
