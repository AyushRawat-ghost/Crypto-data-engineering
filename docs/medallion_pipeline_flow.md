# 📊 Medallion Pipeline Flow & State Machine

This document details the state lifecycle, end-to-end data sequence, and transaction boundaries across the **Medallion Lakehouse Architecture**.

---

## 1. End-to-End Ingestion & Processing Sequence

The sequence below illustrates the lifecycle of cryptocurrency trades from exchange broadcast down to analytical marts and monitoring alerts.

```mermaid
sequenceDiagram
    autonumber
    actor Exchange as Binance API
    participant Ingest as Python Ingestor (WS / Batch)
    participant Kafka as Apache Kafka Broker
    participant SparkStream as Spark Streaming Worker
    participant MinIO as MinIO S3 (Delta Lake)
    participant SparkBatch as PySpark Batch ETL
    participant Postgres as PostgreSQL Observability
    participant dbt as dbt-duckdb Engine
    participant UI as Observability Dashboard

    %% Real-time streaming branch
    rect rgb(20, 30, 45)
        note right of Exchange: Hot Path (Real-Time WebSocket Stream)
        Exchange->>Ingest: Stream trade JSON {s, t, p, q, T, m}
        Ingest->>Kafka: Produce to crypto.trades.v1 topic
        Kafka->>SparkStream: Poll micro-batch records
        SparkStream->>MinIO: Commit Bronze Delta Micro-Batch
    end

    %% Historical batch branch
    rect rgb(30, 25, 20)
        note right of Exchange: Cold Path (Historical Archive)
        Exchange->>Ingest: Download monthly trade CSV/ZIP dumps
        Ingest->>MinIO: Direct Parquet/Delta multipart append
    end

    %% Silver Processing
    rect rgb(20, 40, 30)
        note over SparkBatch,Postgres: Silver Invariant & Quality Processing
        SparkBatch->>Postgres: start_pipeline_run('SILVER_BATCH')
        SparkBatch->>MinIO: Read Bronze partition (trade_date)
        SparkBatch->>SparkBatch: Parse JSON & normalize epoch (µs/ms)
        SparkBatch->>SparkBatch: Evaluate 7 Data Quality Invariants
        
        alt Valid Record (Clean)
            SparkBatch->>MinIO: MERGE INTO silver.crypto_trades ON (symbol, trade_id)
        else Invalid Record (Malformed / Non-positive)
            SparkBatch->>MinIO: MERGE INTO quarantine.crypto_trades_dlq ON (record_hash)
        end

        SparkBatch->>Postgres: finish_pipeline_run('SUCCESS', clean_count, quarantine_count)
    end

    %% Gold Transformations
    rect rgb(40, 35, 15)
        note over dbt,MinIO: Gold Marts & OHLCV Candlesticks
        dbt->>MinIO: Read clean Silver trades via delta_scan()
        dbt->>dbt: Compute 1m / 5m / 1h OHLCV + Continuous VWAP
        dbt->>MinIO: Write Gold Delta tables (s3://crypto-lakehouse/gold/*)
        dbt->>dbt: Execute Invariant Tests (High >= Low, Vol > 0)
    end

    %% Observability Hub
    rect rgb(15, 35, 30)
        note over UI,Postgres: Observability & Incident Telemetry
        UI->>Postgres: Fetch /api/bronze/summary & /api/silver/summary
        Postgres-->>UI: Return throughput, clean counts & incident traces
    end
```

---

## 2. Medallion State Transitions

```mermaid
stateDiagram-v2
    [*] --> RawExchangeData: Trade Executed on Exchange

    state "Bronze Layer (Landing Zone)" as Bronze {
        RawExchangeData --> UnvalidatedBronze: Append JSON payload
        UnvalidatedBronze --> BronzeCommitted: Write _delta_log transaction
    }

    state "Silver Layer (Refined Zone)" as Silver {
        BronzeCommitted --> InvariantCheck: Extract schema & epoch
        
        state QualityEvaluation <<choice>>
        InvariantCheck --> QualityEvaluation

        QualityEvaluation --> CleanSilver: Passed 7 Quality Rules
        QualityEvaluation --> QuarantineDLQ: Failed 1+ Rules (price <= 0, etc.)

        CleanSilver --> EnrichedSilver: Compute quote_volume & taker_side
        EnrichedSilver --> DeduplicatedSilver: dropDuplicates(symbol, trade_id)
        DeduplicatedSilver --> SilverCommitted: Delta MERGE INTO by trade_date
    }

    state "Gold Layer (Curated Zone)" as Gold {
        SilverCommitted --> StagingView: dbt Staging View
        StagingView --> Candlestick1m: Tumbling 1m Window
        StagingView --> Candlestick5m: Tumbling 5m Window (AI Features)
        StagingView --> Candlestick1h: Tumbling 1h Window + VWAP
        Candlestick5m --> AIFeatureStore: Compute Log Returns, Volatility, Flow
        
        Candlestick1m --> GoldCommitted
        Candlestick5m --> GoldCommitted
        Candlestick1h --> GoldCommitted
        AIFeatureStore --> GoldCommitted
    }

    QuarantineDLQ --> DLQCommitted: Persist to quarantine_trades_dlq
    DLQCommitted --> DLQAudit: fct_quarantine_audit model

    GoldCommitted --> [*]: Available for ML Training & Dashboards
```

---

## 3. Idempotency & Transactional Guarantees

- **No Duplicates on Reruns:** All Silver and Quarantine updates use Delta Lake's `MERGE INTO` operation with partition pruning:
  ```sql
  target.trade_date = '2024-11-01'
  AND target.symbol = source.symbol
  AND target.trade_id = source.trade_id
  ```
  If a batch is re-executed, existing rows are untouched or updated rather than appended twice.
- **Time Travel & Auditing:** Delta Lake retains historical commits, enabling full rollback and point-in-time querying for compliance.
