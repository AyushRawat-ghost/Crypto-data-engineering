# 🔄 Data Flow Diagrams (DFD)

This document provides multi-level **Data Flow Diagrams (DFD)** mapping the progression of data through the platform, from external cryptocurrency exchange interfaces down to machine learning features and web dashboards.

---

## 1. Level 0 DFD (Context Diagram)

The Level 0 diagram models the boundary between external entities and the Crypto Lakehouse platform.

```mermaid
flowchart LR
    E1["External Market:<br/>Binance Exchange<br/>(Vision Archive & WS API)"]
    P0["0.0<br/>Crypto Lakehouse &<br/>AI Analytics Platform"]
    E2["End Users & Traders:<br/>Observability Dashboard<br/>(React UI)"]
    E3["Machine Learning Models:<br/>PyTorch LSTM & XGBoost<br/>(ai-engine)"]

    E1 -->|"Raw Trade Feeds (HTTP / WS)"| P0
    P0 -->|"Telemetry, KPIs & Logs"| E2
    E2 -->|"Error Resolution Commands"| P0
    P0 -->|"Pre-Computed Feature Matrices"| E3
```

---

## 2. Level 1 DFD (System Decomposition)

The Level 1 diagram unpacks the internal processes, data stores, and pipelines.

```mermaid
flowchart TD
    %% External Entities
    E_BV["Binance Vision (Historical ZIPs)"]
    E_WS["Binance Live WebSocket"]
    E_USER["Observability User"]
    E_AI["AI Engine Models"]

    %% Data Stores
    D1[("D1: Bronze Delta Table<br/>s3a://.../bronze/crypto_trades")]
    D2[("D2: Silver Delta Table<br/>s3a://.../silver/crypto_trades")]
    D3[("D3: Quarantine DLQ Table<br/>s3a://.../quarantine/crypto_trades_dlq")]
    D4[("D4: Gold Delta Marts<br/>s3a://.../gold/*")]
    D5[("D5: Observability DB<br/>PostgreSQL (airflow/observability)")]

    %% Processes
    P1["1.0 Cold Path Ingest<br/>Download & Direct S3 Put"]
    P2["2.0 Hot Path Stream<br/>Kafka + Spark Micro-Batch"]
    P3["3.0 Silver ETL & Validation<br/>Evaluate 7 Invariants"]
    P4["4.0 Gold dbt Marts<br/>OHLCV & Indicator Engine"]
    P5["5.0 AI Feature Extraction<br/>Model Training & Inference"]
    P6["6.0 Telemetry & Monitoring<br/>FastAPI + Postgres Sync"]

    %% Flows
    E_BV -->|"1.1 Download CSV/ZIP"| P1
    P1 -->|"1.2 Append Raw Payloads"| D1

    E_WS -->|"2.1 Stream Trade Frames"| P2
    P2 -->|"2.2 Micro-Batch Append"| D1

    D1 -->|"3.1 Read Daily Partition"| P3
    P3 -->|"3.2 Upsert Clean (symbol, trade_id)"| D2
    P3 -->|"3.3 Route Corrupted / Malformed"| D3
    P3 -.->|"3.4 Record Run Metrics & Stack Traces"| D5

    D2 -->|"4.1 Source Clean Trades"| P4
    D3 -->|"4.2 Source Quarantine Audits"| P4
    P4 -->|"4.3 Materialize Candlesticks & VWAP"| D4

    D4 -->|"5.1 Load 5m Feature Matrix"| P5
    P5 -->|"5.2 Model Predictions & Signals"| E_AI

    D5 -->|"6.1 Query Incidents & Throughput"| P6
    P6 -->|"6.2 Serve REST Telemetry"| E_USER
    E_USER -->|"6.3 Resolve Error Incident"| P6
    P6 -->|"6.4 Update is_resolved=TRUE"| D5
```

---

## 3. Level 2 DFD: Process 3.0 (Silver Validation & Quarantine Split)

This diagram inspects the internal decision logic of `data_engineering/batch/bronze_to_silver.py`.

```mermaid
flowchart TD
    IN["Bronze Raw Record<br/>{key, raw_payload, source, trade_date}"] --> P31["3.1 JSON Parser<br/>from_json(raw_payload)"]

    P31 --> P32["3.2 Epoch Normalization<br/>T > 10^14 ? T/10^6 : T/10^3"]

    P32 --> P33["3.3 Invariant Evaluator<br/>Check 7 Quality Rules"]

    subgraph QualityRules["7 Quality Rules Array"]
        R1["MALFORMED_JSON: payload IS NULL"]
        R2["MISSING_TRADE_ID: trade_id IS NULL"]
        R3["MISSING_SYMBOL: symbol IS NULL OR empty"]
        R4["INVALID_PRICE: price <= 0"]
        R5["INVALID_QUANTITY: quantity <= 0"]
        R6["MISSING_MAKER_FLAG: is_buyer_maker IS NULL"]
        R7["INVALID_TIMESTAMP: trade_time IS NULL"]
    end

    P33 --- QualityRules

    P33 --> DEC{"size(failed_rules) == 0 ?"}

    %% Clean Branch
    DEC -->|YES - Clean Record| P34["3.4 Financial Enrichments<br/>quote_volume = price * qty<br/>taker_side = is_maker ? SELL : BUY"]
    P34 --> P35["3.5 Deduplication & Sort<br/>dropDuplicates(symbol, trade_id)<br/>sortWithinPartitions(symbol, trade_time)"]
    P35 --> D2_OUT[("Silver Delta Table<br/>s3a://.../silver/crypto_trades")]

    %% Quarantine Branch
    DEC -->|NO - Breached Rules| P36["3.6 Hash Generation<br/>record_hash = xxhash64(payload, source)"]
    P36 --> P37["3.7 Tag Metadata<br/>quarantined_at = NOW()<br/>trade_date = bronze_date"]
    P37 --> D3_OUT[("Quarantine Delta DLQ<br/>s3a://.../quarantine/crypto_trades_dlq")]
```

---

## 4. Data Stores Reference Table

| Store ID | Physical Storage Location | Engine / Format | Access Patterns | Retention / Compaction |
| :--- | :--- | :--- | :--- | :--- |
| **D1** | `s3a://crypto-lakehouse/bronze/` | Delta Lake / Parquet | Append-only, high throughput | Raw historical archive |
| **D2** | `s3a://crypto-lakehouse/silver/` | Delta Lake / Parquet | Idempotent `MERGE INTO` | Partitioned by `trade_date` |
| **D3** | `s3a://crypto-lakehouse/quarantine/` | Delta Lake / Parquet | Idempotent `MERGE INTO` | Quarantined for audit |
| **D4** | `s3a://crypto-lakehouse/gold/` | Delta Lake / Parquet | Overwrite / Append by interval | Clustered by `(symbol, window_start)` |
| **D5** | PostgreSQL `observability` | Relational Tables | Indexed reads, transactional writes | Permanent incident history |
