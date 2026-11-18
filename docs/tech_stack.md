# 🛠️ Technology Stack & System Components

This document catalogs every framework, engine, database, and library powering the **Crypto Lakehouse & AI Platform**, detailing their specific architectural roles and configurations.

---

## 1. Technology Stack Matrix

```mermaid
flowchart TD
    subgraph Ingestion["Ingestion & Streaming"]
        T_WS["Binance WebSockets (Hot Path)"]
        T_BV["Binance Vision (Cold Path)"]
        T_KAFKA["Apache Kafka 7.6.0 (Broker)"]
        T_SPARK_STR["Spark Structured Streaming 3.5.1"]
    end

    subgraph Storage["Storage & Lakehouse"]
        T_MINIO["MinIO S3 (Object Storage)"]
        T_DELTA["Delta Lake 3.2.0 (ACID Engine)"]
        T_PARQUET["Apache Parquet (Columnar Storage)"]
    end

    subgraph Processing["Batch Transformation & Marts"]
        T_SPARK_BATCH["PySpark 3.5.1 (Batch Engine)"]
        T_DBT["dbt-core 1.8+ (Transformation Framework)"]
        T_DUCKDB["DuckDB 1.0+ (Local Analytical SQL Engine)"]
    end

    subgraph Database["Metadata & Observability"]
        T_PG["PostgreSQL 16 (Observability DB)"]
        T_PSYCOPG["psycopg2-binary (PostgreSQL Driver)"]
    end

    subgraph Frontend["Observability Hub UI"]
        T_FASTAPI["FastAPI 0.111+ (Asynchronous REST API)"]
        T_UVICORN["Uvicorn (ASGI Production Server)"]
        T_REACT["React 18.3 (Component Hierarchy)"]
        T_VITE["Vite 5.4 (Build & HMR Engine)"]
        T_TAILWIND["Tailwind CSS 3.4 (Theming & Responsive UI)"]
        T_LUCIDE["Lucide React (Vector Icon Library)"]
    end

    subgraph ML["AI & Machine Learning"]
        T_PYTORCH["PyTorch 2.3+ (Deep Learning / LSTM)"]
        T_XGB["XGBoost & scikit-learn (Trend Classifiers)"]
        T_JUPYTER["JupyterLab 4.0+ (Interactive Lab Environment)"]
    end

    Ingestion --> Storage
    Storage --> Processing
    Processing --> Storage
    Processing --> ML
    Processing -.-> Database
    Storage -.-> Frontend
    Database -.-> Frontend
```

---

## 2. Component Specifications

### 1. Ingestion & Streaming Bus
| Technology | Version | Role in Platform | Key Configuration |
| :--- | :--- | :--- | :--- |
| **Binance WebSocket API** | `v3` | Continuous live trade broadcasting for BTC, ETH, SOL | Multiplexed stream: `wss://stream.binance.com:9443/stream` |
| **Apache Kafka** | `7.6.0` (Confluent) | High-throughput decoupled message broker | Topic: `crypto.trades.v1` (3 partitions, replication factor 1) |
| **Confluent Kafka / Python** | `2.4.0` | Producer client with retry backoff and batching | `bootstrap.servers = kafka:29092` |
| **Spark Structured Streaming** | `3.5.1` | Fault-tolerant Kafka-to-Delta micro-batch pipeline | `trigger(processingTime="5 seconds")`, `checkpointLocation` |

---

### 2. Lakehouse Storage & ACID Layer
| Technology | Version | Role in Platform | Key Configuration |
| :--- | :--- | :--- | :--- |
| **MinIO S3** | `latest` | High-performance S3-compatible local object store | Bucket: `crypto-lakehouse` (Ports 9000 API, 9001 Console) |
| **Delta Lake** | `3.2.0` | ACID transactions, time travel, and `MERGE INTO` | `spark.sql.extensions = io.delta.sql.DeltaSparkSessionExtension` |
| **Apache Parquet** | `1.13+` | Columnar storage with Snappy compression | Clustered on `(symbol, trade_date)` |

---

### 3. Batch Transformation & Analytics Marts
| Technology | Version | Role in Platform | Key Configuration |
| :--- | :--- | :--- | :--- |
| **PySpark Batch** | `3.5.1` | Bronze-to-Silver ETL, epoch scaling, and quality filtering | `spark.sql.shuffle.partitions = 32`, `spark.driver.memory = 3g` |
| **DuckDB** | `1.0+` | In-process analytical OLAP engine querying S3 Delta tables | Extensions: `httpfs`, `delta` |
| **dbt-duckdb** | `1.8+` | SQL transformation framework building Gold OHLCV marts | `crypto_lakehouse_dbt_gold` (`profiles.yml` targeting S3) |

---

### 4. Observability & Relational Database
| Technology | Version | Role in Platform | Key Configuration |
| :--- | :--- | :--- | :--- |
| **PostgreSQL** | `16-alpine` | Observability schema, pipeline execution history, error logs | Host: `postgres-airflow:5432`, DB: `airflow`, Schema: `observability` |
| **psycopg2 / asyncpg** | `2.9.9` | Low-latency database driver with connection pooling | `connect_timeout = 5`, parametrized queries |

---

### 5. Full-Stack Web Platform
| Technology | Version | Role in Platform | Key Configuration |
| :--- | :--- | :--- | :--- |
| **FastAPI** | `0.111+` | Asynchronous backend API serving layer telemetry | Endpoints under `/api/bronze/*`, `/api/silver/*`, `/api/layers/*` |
| **Uvicorn** | `0.30+` | High-concurrency ASGI web server | Mounted on port `8000` with hot-reload |
| **React** | `18.3.1` | Single-page application (SPA) dashboard UI | Component hierarchy: `Sidebar`, `Header`, `*View`, `ErrorModal` |
| **Vite** | `5.4.21` | Frontend build tool and local dev server with HMR | Port `3000` with reverse proxy to `http://localhost:8000` |
| **Tailwind CSS** | `3.4.3` | Utility-first CSS styling with dark mode themes | Layer color themes: Bronze, Silver, Gold, AI, WebApp |
| **Lucide React** | `0.383+` | Vector icon suite | Responsive icons for layers and pipeline metrics |

---

### 6. Machine Learning & Predictive Modeling
| Technology | Version | Role in Platform | Key Configuration |
| :--- | :--- | :--- | :--- |
| **PyTorch** | `2.3+` | Deep learning framework training LSTM volatility networks | GPU/CPU acceleration in `ai-engine` container |
| **scikit-learn / XGBoost** | `1.5+` | Gradient boosting models for trade direction classification | Trained on `fct_ml_crypto_features_5m` Delta table |
| **JupyterLab** | `4.0+` | Interactive research, exploratory data analysis, and modeling | Running at `http://localhost:8888` |
