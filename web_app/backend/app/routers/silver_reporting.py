import os
import logging
from typing import Optional, List, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Query, Path
from pydantic import BaseModel

logger = logging.getLogger("web_app.silver_reporting")
router = APIRouter(prefix="/api/silver", tags=["Silver Observability & Reporting"])

DB_HOST = os.getenv("POSTGRES_HOST", "postgres-airflow")
DB_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
DB_NAME = os.getenv("POSTGRES_DB", "airflow")
DB_USER = os.getenv("POSTGRES_USER", "airflow")
DB_PASS = os.getenv("POSTGRES_PASSWORD", "airflow")


def get_db():
    try:
        import psycopg2
        from psycopg2.extras import RealDictCursor
        return psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            dbname=DB_NAME,
            user=DB_USER,
            password=DB_PASS,
            connect_timeout=2,
            cursor_factory=RealDictCursor
        )
    except Exception as e:
        logger.debug(f"PostgreSQL not reachable (Docker stopped or offline): {e}")
        return None


@router.get("/summary")
def get_silver_summary():
    """Returns high-level Silver Layer and Quarantine DLQ metrics."""
    default_summary = {
        "status": "ready_for_execution",
        "theme_color": "#94A3B8",
        "metrics": {
            "target_table": "s3a://crypto-lakehouse/silver/crypto_trades",
            "quarantine_table": "s3a://crypto-lakehouse/quarantine/crypto_trades_dlq",
            "dedup_key": "(symbol, trade_id)",
            "total_records_processed": 0,
            "total_clean_records": 0,
            "total_quarantined_records": 0,
            "data_quality_rules_active": 7,
            "validation_status": "Script Fixed & Rules Active"
        },
        "model_schema": {
            "table": "silver.crypto_trades",
            "partition_key": "trade_date",
            "columns": [
                {"name": "trade_id", "type": "BIGINT", "key": "PK", "desc": "Unique execution identifier"},
                {"name": "symbol", "type": "VARCHAR(16)", "key": "PK", "desc": "Trading pair (BTCUSDT, ETHUSDT, SOLUSDT)"},
                {"name": "price", "type": "DECIMAL(18,8)", "key": "", "desc": "Normalized execution price"},
                {"name": "quantity", "type": "DECIMAL(18,8)", "key": "", "desc": "Normalized executed quantity"},
                {"name": "quote_volume", "type": "DECIMAL(24,8)", "key": "", "desc": "Calculated: price * quantity"},
                {"name": "taker_side", "type": "VARCHAR(4)", "key": "", "desc": "Enriched: BUY or SELL"},
                {"name": "is_buyer_maker", "type": "BOOLEAN", "key": "", "desc": "True if buyer was liquidity maker"},
                {"name": "trade_time", "type": "TIMESTAMPTZ", "key": "", "desc": "Normalized UTC trade timestamp"},
                {"name": "trade_date", "type": "DATE", "key": "PARTITION", "desc": "Partition key (YYYY-MM-DD)"},
                {"name": "source", "type": "VARCHAR(32)", "key": "", "desc": "Lineage: binance_vision_cold / websocket_hot"}
            ]
        },
        "quarantine_schema": {
            "table": "quarantine.crypto_trades_dlq",
            "partition_key": "trade_date",
            "columns": [
                {"name": "record_hash", "type": "BIGINT / STRING", "key": "PK", "desc": "xxhash64 of raw payload"},
                {"name": "key", "type": "VARCHAR(16)", "key": "", "desc": "Raw Kafka or partition key"},
                {"name": "raw_payload", "type": "TEXT", "key": "", "desc": "Unmodified malformed payload"},
                {"name": "source", "type": "VARCHAR(32)", "key": "", "desc": "Ingestion origin"},
                {"name": "failed_rules", "type": "ARRAY<STRING>", "key": "", "desc": "List of breached rules (INVALID_PRICE, etc.)"},
                {"name": "quarantined_at", "type": "TIMESTAMPTZ", "key": "", "desc": "Quarantine capture timestamp"},
                {"name": "trade_date", "type": "VARCHAR(32)", "key": "PARTITION", "desc": "Bronze partition key"}
            ]
        },
        "quality_rules": [
            {"rule": "MALFORMED_JSON", "condition": "payload IS NULL", "severity": "FATAL", "action": "Route to Quarantine DLQ"},
            {"rule": "MISSING_TRADE_ID", "condition": "trade_id IS NULL", "severity": "FATAL", "action": "Route to Quarantine DLQ"},
            {"rule": "MISSING_SYMBOL", "condition": "symbol IS NULL OR symbol = ''", "severity": "FATAL", "action": "Route to Quarantine DLQ"},
            {"rule": "INVALID_PRICE", "condition": "price IS NULL OR price <= 0", "severity": "ERROR", "action": "Route to Quarantine DLQ"},
            {"rule": "INVALID_QUANTITY", "condition": "quantity IS NULL OR quantity <= 0", "severity": "ERROR", "action": "Route to Quarantine DLQ"},
            {"rule": "MISSING_MAKER_FLAG", "condition": "is_buyer_maker IS NULL", "severity": "WARN", "action": "Route to Quarantine DLQ"},
            {"rule": "INVALID_TIMESTAMP", "condition": "trade_time IS NULL", "severity": "FATAL", "action": "Route to Quarantine DLQ"}
        ],
        "errors": []
    }

    conn = get_db()
    if not conn:
        return default_summary

    try:
        with conn:
            with conn.cursor() as cur:
                # Query Silver runs
                cur.execute("""
                    SELECT 
                        COUNT(*) as total_runs,
                        COALESCE(SUM(records_ingested), 0) as total_clean_records,
                        COUNT(*) FILTER (WHERE status = 'SUCCESS') as successful_runs,
                        COUNT(*) FILTER (WHERE status = 'FAILED') as failed_runs
                    FROM observability.bronze_pipeline_runs
                    WHERE pipeline_type = 'SILVER_BATCH';
                """)
                run_stats = cur.fetchone()
                if run_stats:
                    default_summary["metrics"]["total_clean_records"] = int(run_stats.get("total_clean_records") or 0)
                    default_summary["metrics"]["total_runs"] = int(run_stats.get("total_runs") or 0)
                    default_summary["metrics"]["successful_runs"] = int(run_stats.get("successful_runs") or 0)

                # Query Silver errors
                cur.execute("""
                    SELECT error_id, severity, error_type, error_message, timestamp, is_resolved as status
                    FROM observability.bronze_error_logs
                    WHERE component LIKE '%silver%'
                    ORDER BY timestamp DESC
                    LIMIT 10;
                """)
                errs = cur.fetchall()
                if errs:
                    default_summary["errors"] = [dict(e) for e in errs]
    except Exception as e:
        logger.warning(f"Error reading silver summary from DB: {e}")

    return default_summary


@router.get("/rules")
def get_silver_rules():
    """Returns the registered Data Quality & Transformation rules for the Silver Layer."""
    return [
        {
            "id": "DQ-01",
            "name": "Payload Integrity",
            "rule": "MALFORMED_JSON",
            "target": "raw_payload",
            "expression": "from_json(raw_payload) IS NOT NULL",
            "description": "Verifies that incoming JSON matches Binance schema"
        },
        {
            "id": "DQ-02",
            "name": "Primary Key Integrity",
            "rule": "MISSING_TRADE_ID",
            "target": "trade_id",
            "expression": "payload.t IS NOT NULL",
            "description": "Ensures every trade has a valid Binance trade execution ID"
        },
        {
            "id": "DQ-03",
            "name": "Symbol Identification",
            "rule": "MISSING_SYMBOL",
            "target": "symbol",
            "expression": "coalesce(payload.s, key) IS NOT NULL AND length > 0",
            "description": "Guarantees trading pair identification"
        },
        {
            "id": "DQ-04",
            "name": "Price Non-Negativity",
            "rule": "INVALID_PRICE",
            "target": "price",
            "expression": "cast(payload.p as Decimal(18,8)) > 0",
            "description": "Enforces non-zero, positive Decimal(18,8) execution prices"
        },
        {
            "id": "DQ-05",
            "name": "Quantity Non-Negativity",
            "rule": "INVALID_QUANTITY",
            "target": "quantity",
            "expression": "cast(payload.q as Decimal(18,8)) > 0",
            "description": "Enforces non-zero, positive Decimal(18,8) execution quantities"
        },
        {
            "id": "DQ-06",
            "name": "Taker Side Assignment",
            "rule": "MISSING_MAKER_FLAG",
            "target": "is_buyer_maker",
            "expression": "payload.m IS NOT NULL",
            "description": "Enables deriving taker_side = BUY / SELL"
        },
        {
            "id": "DQ-07",
            "name": "Timestamp Epoch Normalization",
            "rule": "INVALID_TIMESTAMP",
            "target": "trade_time",
            "expression": "to_timestamp(from_unixtime(ts_sec)) IS NOT NULL",
            "description": "Converts microsecond / millisecond epoch into UTC Timestamp"
        }
    ]
