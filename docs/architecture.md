# 🏛️ System Architecture & Infrastructure Design

This document details the complete end-to-end architecture, containerized topology, network communication boundaries, and component interaction models of the **Real-Time Crypto Lakehouse & AI Platform**.

---

## 1. High-Level System Architecture

The platform implements a **Dual-Path Lambda/Kappa Architecture** feeding an **ACID Lakehouse (Medallion Pattern)**, serving downstream AI modeling and real-time observability.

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

    subgraph Storage["Lakehouse Storage Engine (MinIO S3 + Delta Lake)"]
        BZ["Bronze Delta Table<br/>s3a://crypto-lakehouse/bronze/crypto_trades<br/>(874M+ Raw Records)"]
        SV["Silver Delta Table<br/>s3a://crypto-lakehouse/silver/crypto_trades<br/>(Deduplicated & Enriched)"]
        DLQ["Quarantine Delta DLQ<br/>s3a://crypto-lakehouse/quarantine/crypto_trades_dlq<br/>(Malformed / Invalid Records)"]
        GD["Gold Delta Tables<br/>s3a://crypto-lakehouse/gold/*<br/>(1m, 5m, 1h OHLCV & Features)"]
    end

    subgraph Processing["Batch & Transformation Engines"]
        SE["PySpark Batch Invariant Engine<br/>(data_engineering/batch/bronze_to_silver.py)"]
        DBT["dbt-duckdb Transformation Engine<br/>(data_engineering/crypto_lakehouse_dbt_gold)"]
    end

    subgraph AnalyticsAI["Downstream Analytics & AI Platform"]
        AI["AI Engine (JupyterLab)<br/>PyTorch LSTM & XGBoost Models<br/>(Port 8888)"]
        PG["PostgreSQL Database<br/>Schema: observability<br/>(Runs, Logs & Partitions)"]
        FAP["FastAPI Backend Engine<br/>(Port 8000)"]
        RCT["React Vite Frontend<br/>(Port 3000 / 8000)"]
    end

    %% Cold Flow
    BV -->|Direct HTTP Download & S3 Put| CD
    CD -->|Append Partitioned Parquet/Delta| BZ

    %% Hot Flow
    BWS -->|Live WS Frame Multiplexing| HWM
    HWM -->|Kafka Producer (JSON)| KB
    KB -->|Continuous Micro-Batch Pull| SSS
    SSS -->|Streaming Delta Append| BZ

    %% Silver Processing
    BZ -->|Read Raw Partitions| SE
    SE -->|Clean / Valid Records| SV
    SE -->|Breached Quality Invariants| DLQ
    SE -.->|Run Status & Errors| PG

    %% Gold Processing
    SV -->|dbt source scan| DBT
    DLQ -->|dbt source scan| DBT
    DBT -->|Materialize Marts & Candlesticks| GD

    %% Consumers
    GD -->|Load Feature Matrices| AI
    GD -.->|Analytical Queries| FAP
    PG -.->|Telemetry & Incident Queries| FAP
    FAP -->|REST APIs & Auto-Refresh| RCT

    classDef sourceStyle fill:#1e293b,stroke:#475569,color:#f8fafc;
    classDef storageStyle fill:#0f172a,stroke:#3b82f6,color:#f8fafc;
    classDef computeStyle fill:#172554,stroke:#60a5fa,color:#f8fafc;
    classDef uiStyle fill:#064e3b,stroke:#10b981,color:#f8fafc;

    class BV,BWS sourceStyle;
    class BZ,SV,DLQ,GD storageStyle;
    class CD,HWM,KB,SSS,SE,DBT computeStyle;
    class AI,PG,FAP,RCT uiStyle;
```

---

## 2. Containerized Infrastructure & Network Topology

All components communicate through a dedicated internal Docker bridge network (`lakehouse-net`). Host machines access services via bound ports.

```mermaid
flowchart LR
    subgraph Host["Host Machine (Windows / Local Dev)"]
        HBrowser["Web Browser<br/>http://localhost:3000 (React Dev)<br/>http://localhost:8000 (FastAPI UI)"]
        HJupyter["Browser<br/>http://localhost:8888 (JupyterLab)"]
        HMinIO["Browser<br/>http://localhost:9001 (MinIO Console)"]
    end

    subgraph DockerNetwork["Docker Network: lakehouse-net (Bridge)"]
        subgraph S3Service["Object Storage"]
            MINIO["minio-s3<br/>Ports: 9000 (S3 API), 9001 (Console)"]
        end

        subgraph EventBus["Streaming Bus"]
            KAFKA["kafka-broker<br/>Ports: 9092 (Host), 29092 (Internal)"]
        end

        subgraph MetaDB["Relational Metadata"]
            POSTGRES["postgres-airflow<br/>Port: 5432 (Internal)"]
        end

        subgraph Worker["Compute Engine"]
            DE["de-workspace<br/>PySpark 3.5.1 · OpenJDK 17 · dbt-duckdb"]
        end

        subgraph MLServer["Machine Learning"]
            AIENG["ai-engine<br/>Port: 8888<br/>PyTorch · JupyterLab · scikit-learn"]
        end

        subgraph WebServer["Observability & API"]
            WEBAPP["web-app<br/>Ports: 8000 (FastAPI), 3000 (Vite)<br/>Python 3.11 + Node.js 20"]
        end
    end

    HBrowser -->|HTTP| WEBAPP
    HJupyter -->|HTTP| AIENG
    HMinIO -->|HTTP| MINIO

    DE -->|S3A Protocol :9000| MINIO
    DE -->|PLAINTEXT :29092| KAFKA
    DE -->|PostgreSQL Wire :5432| POSTGRES

    WEBAPP -->|SQL Queries :5432| POSTGRES
    WEBAPP -->|S3 REST API :9000| MINIO

    AIENG -->|S3 REST API :9000| MINIO
```

---

## 3. Communication Protocols Matrix

| Sender | Receiver | Protocol | Default Port | Payload / Format |
| :--- | :--- | :--- | :--- | :--- |
| **Binance API** | `hot_path/binance_ws.py` | Secure WebSocket (`wss://`) | 9443 | Compressed JSON Trade Streams |
| `hot_path/binance_ws.py` | `kafka-broker` | Kafka Protocol (TCP) | 29092 | Serialized JSON (`crypto.trades.v1`) |
| `kafka-broker` | `spark_bronze_stream.py` | Kafka Consumer API | 29092 | Micro-batch DataFrames |
| PySpark / DuckDB | `minio-s3` | S3A / HTTP REST | 9000 | Parquet Columnar Files + Delta Action Logs |
| Python Logger / FastAPI | `postgres-airflow` | PostgreSQL Wire | 5432 | Parametrized SQL / JSONB Context |
| React Frontend | FastAPI Backend | HTTP / JSON REST | 8000 | OpenAPI Schemas & Telemetry Payloads |
| Browser | React Vite Server | HTTP / WebSocket | 3000 | Hot Module Replacement (HMR) Bundles |

---

## 4. Key Architectural Patterns

1. **Storage-Compute Decoupling:** Compute engines (`PySpark`, `DuckDB`) are fully stateless. All table data, historical versions, and checkpoints reside in MinIO S3 object storage.
2. **Delta Lake ACID Semantics:** All updates to Bronze, Silver, Gold, and Quarantine utilize Delta Lake's transaction log (`_delta_log/`) ensuring serializable isolation and read-consistency.
3. **Quarantine Isolation Pattern:** Rather than halting long-running Spark jobs when encountering corrupted records, the engine separates bad records into `quarantine/crypto_trades_dlq` and resumes processing clean records uninterrupted.
4. **Resilient Observability:** Backend reporting gracefully degrades when databases or streaming workers are offline, serving cached schemas and status alerts without 500 errors.
