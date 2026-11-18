# 🗄️ Entity-Relationship & Schema Diagram

This document models the relational schemas, composite keys, datatypes, and integrity constraints across the Lakehouse tables and PostgreSQL observability database.

---

## 1. Complete ER Diagram

```mermaid
erDiagram
    %% Bronze Layer
    BRONZE_CRYPTO_TRADES {
        string key PK "Symbol key (e.g. SOLUSDT)"
        string raw_payload "Raw JSON {s, t, p, q, T, m}"
        string source "Origin: binance_vision_cold / websocket_hot"
        timestamp ingested_at "Ingestion arrival timestamp"
        string trade_date PARTITION "Calendar date partition"
    }

    %% Silver Layer
    SILVER_CRYPTO_TRADES {
        bigint trade_id PK "Unique Binance execution ID"
        varchar symbol PK "Trading pair (BTCUSDT, etc.)"
        decimal price "Cast Decimal(18,8)"
        decimal quantity "Cast Decimal(18,8)"
        decimal quote_volume "Computed: price * quantity"
        varchar taker_side "Enriched: BUY or SELL"
        boolean is_buyer_maker "Liquidity maker indicator"
        timestamp trade_time "Normalized UTC timestamp"
        date trade_date PARTITION "Daily partition key"
        varchar source "Ingestion channel origin"
    }

    %% Quarantine DLQ
    QUARANTINE_CRYPTO_TRADES_DLQ {
        string record_hash PK "xxhash64 of payload and source"
        string key "Kafka / Partition key"
        string raw_payload "Original malformed string"
        string source "Ingestion channel origin"
        array failed_rules "List of violated invariant tags"
        timestamp quarantined_at "Isolation capture timestamp"
        string trade_date PARTITION "Original Bronze partition date"
    }

    %% Gold OHLCV 1m Mart
    GOLD_CRYPTO_OHLCV_1M {
        timestamp window_start PK "Start of 1-minute candle"
        timestamp window_end "End of 1-minute candle"
        varchar symbol PK "Trading pair"
        decimal open "First executed price"
        decimal high "Highest executed price"
        decimal low "Lowest executed price"
        decimal close "Last executed price"
        decimal volume "Total quantity traded"
        decimal quote_volume "Total quote volume traded"
        decimal vwap "Continuous Volume-Weighted Price"
        bigint trades_count "Total trades in candle"
        decimal buy_volume "Aggressive buyer volume"
        decimal sell_volume "Aggressive seller volume"
    }

    %% Gold AI Feature Store 5m
    GOLD_ML_CRYPTO_FEATURES_5M {
        timestamp window_start PK "Start of 5-minute candle"
        varchar symbol PK "Trading pair"
        decimal close "Close price"
        decimal volume "5-minute volume"
        float log_return "ln(close / lag(close))"
        float realized_volatility_1h "Rolling 1h stddev(log_return)"
        float vwap_deviation "(close - vwap) / vwap"
        float taker_imbalance "(buy_vol - sell_vol) / volume"
        float volume_acceleration "volume / avg_volume_1h"
        float target_next_return_5m "Supervised regression label"
        integer target_direction_5m "Supervised classification label"
    }

    %% PostgreSQL Observability Tables
    OBSERVABILITY_PIPELINE_RUNS {
        varchar run_id PK "Unique pipeline run ID"
        varchar pipeline_type "COLD_BATCH / HOT_STREAM / SILVER_BATCH"
        varchar symbol "Symbol or ALL"
        varchar target_partition "Target date partition"
        varchar status "RUNNING / SUCCESS / FAILED / STOPPED"
        bigint records_ingested "Total records processed"
        bigint bytes_processed "Bytes footprint"
        timestamp started_at "Run start time"
        timestamp finished_at "Run completion time"
        integer duration_seconds "Total elapsed duration"
        text error_summary "High-level failure message"
    }

    OBSERVABILITY_ERROR_LOGS {
        serial error_id PK "Auto-incrementing incident ID"
        varchar run_id FK "References bronze_pipeline_runs"
        timestamp timestamp "Incident occurrence time"
        varchar component "Pipeline component name"
        varchar symbol "Trading symbol"
        varchar severity "INFO / WARN / ERROR / FATAL"
        varchar error_type "Error class or exception"
        text error_message "Clean diagnostic error message"
        text stack_trace "Full Python / Java traceback"
        jsonb context_data "Metadata payload"
        boolean is_resolved "Incident resolution status"
        timestamp resolved_at "Time resolved"
        varchar resolved_by "Operator ID / Dashboard user"
    }

    OBSERVABILITY_PARTITION_METRICS {
        date trade_date PK "Partition calendar date"
        varchar symbol PK "Trading pair"
        varchar source PK "Ingestion source"
        bigint row_count "Total row count"
        integer file_count "Number of Parquet files"
        bigint storage_size_bytes "Disk footprint in bytes"
        timestamp last_sync_at "Last sync timestamp"
    }

    %% Logical Relationships
    BRONZE_CRYPTO_TRADES ||--o{ SILVER_CRYPTO_TRADES : "filters & cleans into"
    BRONZE_CRYPTO_TRADES ||--o{ QUARANTINE_CRYPTO_TRADES_DLQ : "quarantines invalid to"
    SILVER_CRYPTO_TRADES ||--o{ GOLD_CRYPTO_OHLCV_1M : "aggregates into"
    GOLD_CRYPTO_OHLCV_1M ||--o{ GOLD_ML_CRYPTO_FEATURES_5M : "generates features for"
    OBSERVABILITY_PIPELINE_RUNS ||--o{ OBSERVABILITY_ERROR_LOGS : "logs failures to"
```

---

## 2. Table Indexing & Physical Partitioning Matrix

| Table Name | Physical Storage Engine | Partition Key | Primary Clustering / Index |
| :--- | :--- | :--- | :--- |
| `bronze.crypto_trades` | MinIO S3 (Delta Lake) | `trade_date` | `key`, `ingested_at` |
| `silver.crypto_trades` | MinIO S3 (Delta Lake) | `trade_date` | `symbol`, `trade_id` |
| `quarantine.crypto_trades_dlq` | MinIO S3 (Delta Lake) | `trade_date` | `record_hash` |
| `gold.crypto_ohlcv_1m` | MinIO S3 (Delta Lake) | None / Monthly | `symbol`, `window_start` |
| `gold.fct_ml_crypto_features_5m` | MinIO S3 (Delta Lake) | None / Monthly | `symbol`, `window_start` |
| `observability.bronze_pipeline_runs` | PostgreSQL (B-tree) | Relational Table | `run_id` (PK), `started_at DESC` |
| `observability.bronze_error_logs` | PostgreSQL (B-tree) | Relational Table | `error_id` (PK), `run_id` (FK), `severity` |
| `observability.bronze_partition_metrics` | PostgreSQL (B-tree) | Relational Table | Composite `(trade_date, symbol, source)` |
