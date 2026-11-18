-- Observability & Lakehouse Reporting Schema for PostgreSQL
CREATE SCHEMA IF NOT EXISTS observability;

-- 1. Pipeline Execution Runs (Cold & Hot Paths)
CREATE TABLE IF NOT EXISTS observability.bronze_pipeline_runs (
    run_id VARCHAR(64) PRIMARY KEY,
    pipeline_type VARCHAR(32) NOT NULL, -- 'COLD_BATCH', 'HOT_STREAM', 'SPARK_BRONZE_STREAM'
    symbol VARCHAR(16) NOT NULL,        -- 'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'ALL'
    target_partition VARCHAR(32),       -- '2024-11', '2026-11-14', etc.
    status VARCHAR(16) NOT NULL,        -- 'RUNNING', 'SUCCESS', 'FAILED', 'ABORTED'
    records_ingested BIGINT DEFAULT 0,
    bytes_processed BIGINT DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    duration_seconds INTEGER,
    error_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bronze_runs_status ON observability.bronze_pipeline_runs(status);
CREATE INDEX IF NOT EXISTS idx_bronze_runs_type ON observability.bronze_pipeline_runs(pipeline_type);
CREATE INDEX IF NOT EXISTS idx_bronze_runs_symbol ON observability.bronze_pipeline_runs(symbol);
CREATE INDEX IF NOT EXISTS idx_bronze_runs_started ON observability.bronze_pipeline_runs(started_at DESC);

-- 2. Structured Error & Incident Logs
CREATE TABLE IF NOT EXISTS observability.bronze_error_logs (
    error_id SERIAL PRIMARY KEY,
    run_id VARCHAR(64) REFERENCES observability.bronze_pipeline_runs(run_id) ON DELETE SET NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    component VARCHAR(64) NOT NULL,     -- 'binance_downloader', 'raw_to_bronze', 'binance_ws', 'spark_stream'
    symbol VARCHAR(16),                 -- 'BTCUSDT', 'ETHUSDT', 'SOLUSDT'
    severity VARCHAR(16) NOT NULL,      -- 'INFO', 'WARN', 'ERROR', 'FATAL'
    error_type VARCHAR(64) NOT NULL,    -- 'NETWORK_DROP', 'SCHEMA_ERROR', 'DISK_FULL', 'KAFKA_ERROR', 'SPARK_ERROR'
    error_message TEXT NOT NULL,
    stack_trace TEXT,
    context_data JSONB DEFAULT '{}'::jsonb,
    is_resolved BOOLEAN DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    resolved_by VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bronze_err_severity ON observability.bronze_error_logs(severity);
CREATE INDEX IF NOT EXISTS idx_bronze_err_comp ON observability.bronze_error_logs(component);
CREATE INDEX IF NOT EXISTS idx_bronze_err_resolved ON observability.bronze_error_logs(is_resolved);
CREATE INDEX IF NOT EXISTS idx_bronze_err_time ON observability.bronze_error_logs(timestamp DESC);

-- 3. Lakehouse Partition Audit Metrics (Daily Snapshot)
CREATE TABLE IF NOT EXISTS observability.bronze_partition_metrics (
    trade_date DATE NOT NULL,
    symbol VARCHAR(16) NOT NULL,
    source VARCHAR(32) NOT NULL,        -- 'binance_vision_cold', 'binance_ws_live'
    row_count BIGINT DEFAULT 0,
    file_count INTEGER DEFAULT 0,
    storage_size_bytes BIGINT DEFAULT 0,
    last_sync_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (trade_date, symbol, source)
);

CREATE INDEX IF NOT EXISTS idx_bronze_parts_date ON observability.bronze_partition_metrics(trade_date DESC);
CREATE INDEX IF NOT EXISTS idx_bronze_parts_sym ON observability.bronze_partition_metrics(symbol);
