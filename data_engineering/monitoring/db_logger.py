import os
import sys
import uuid
import json
import logging
import traceback
from datetime import datetime
from typing import Optional, Dict, Any
import psycopg2
from psycopg2.extras import Json

logger = logging.getLogger("observability.db_logger")

DB_HOST = os.getenv("POSTGRES_HOST", "postgres-airflow")
DB_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
DB_NAME = os.getenv("POSTGRES_DB", "airflow")
DB_USER = os.getenv("POSTGRES_USER", "airflow")
DB_PASS = os.getenv("POSTGRES_PASSWORD", "airflow")

def get_connection():
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASS,
        connect_timeout=5
    )

def start_pipeline_run(
    pipeline_type: str,
    symbol: str,
    target_partition: Optional[str] = None,
    run_id: Optional[str] = None
) -> str:
    """Records the start of a pipeline run in PostgreSQL."""
    if not run_id:
        run_id = f"{pipeline_type.lower()}_{symbol.lower()}_{uuid.uuid4().hex[:8]}"
    
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO observability.bronze_pipeline_runs 
                        (run_id, pipeline_type, symbol, target_partition, status, started_at)
                    VALUES (%s, %s, %s, %s, 'RUNNING', NOW())
                    ON CONFLICT (run_id) DO UPDATE SET
                        status = 'RUNNING',
                        started_at = NOW();
                    """,
                    (run_id, pipeline_type, symbol, target_partition)
                )
    except Exception as e:
        logger.warning(f"Could not record start_pipeline_run in DB: {e}")
    return run_id

def finish_pipeline_run(
    run_id: str,
    status: str,
    records_ingested: int = 0,
    bytes_processed: int = 0,
    error_summary: Optional[str] = None
):
    """Marks a pipeline run as finished with final counts and status."""
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE observability.bronze_pipeline_runs
                    SET status = %s,
                        records_ingested = %s,
                        bytes_processed = %s,
                        finished_at = NOW(),
                        duration_seconds = EXTRACT(EPOCH FROM (NOW() - started_at))::INTEGER,
                        error_summary = %s
                    WHERE run_id = %s;
                    """,
                    (status, records_ingested, bytes_processed, error_summary, run_id)
                )
    except Exception as e:
        logger.warning(f"Could not update finish_pipeline_run in DB: {e}")

def log_pipeline_error(
    component: str,
    error_type: str,
    error_message: str,
    stack_trace: Optional[str] = None,
    symbol: Optional[str] = None,
    run_id: Optional[str] = None,
    severity: str = "ERROR",
    context_data: Optional[Dict[str, Any]] = None
) -> Optional[int]:
    """Logs a structured error event into observability.bronze_error_logs."""
    if stack_trace is None and sys.exc_info()[0] is not None:
        stack_trace = traceback.format_exc()
    
    ctx = context_data or {}
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO observability.bronze_error_logs
                        (run_id, component, symbol, severity, error_type, error_message, stack_trace, context_data)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING error_id;
                    """,
                    (run_id, component, symbol, severity, error_type, error_message, stack_trace, Json(ctx))
                )
                error_id = cur.fetchone()[0]
                return error_id
    except Exception as e:
        logger.warning(f"Could not persist error log in DB: {e}")
        return None

def upsert_partition_metrics(
    trade_date: str,
    symbol: str,
    source: str,
    row_count: int,
    file_count: int = 1,
    storage_size_bytes: int = 0
):
    """Inserts or updates daily partition metrics."""
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO observability.bronze_partition_metrics
                        (trade_date, symbol, source, row_count, file_count, storage_size_bytes, last_sync_at)
                    VALUES (%s, %s, %s, %s, %s, %s, NOW())
                    ON CONFLICT (trade_date, symbol, source) DO UPDATE SET
                        row_count = EXCLUDED.row_count,
                        file_count = EXCLUDED.file_count,
                        storage_size_bytes = EXCLUDED.storage_size_bytes,
                        last_sync_at = NOW();
                    """,
                    (trade_date, symbol, source, row_count, file_count, storage_size_bytes)
                )
    except Exception as e:
        logger.warning(f"Could not upsert partition metric in DB: {e}")

class PipelineRunTracker:
    """Context manager for automated run tracking and crash logging."""
    def __init__(self, pipeline_type: str, symbol: str, target_partition: Optional[str] = None):
        self.pipeline_type = pipeline_type
        self.symbol = symbol
        self.target_partition = target_partition
        self.run_id = None
        self.records_ingested = 0
        self.bytes_processed = 0

    def __enter__(self):
        self.run_id = start_pipeline_run(
            self.pipeline_type, self.symbol, self.target_partition
        )
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if exc_type is not None:
            tb_str = "".join(traceback.format_exception(exc_type, exc_val, exc_tb))
            err_msg = str(exc_val)
            log_pipeline_error(
                component=self.pipeline_type.lower(),
                error_type=exc_type.__name__,
                error_message=err_msg,
                stack_trace=tb_str,
                symbol=self.symbol,
                run_id=self.run_id,
                severity="ERROR"
            )
            finish_pipeline_run(
                self.run_id,
                status="FAILED",
                records_ingested=self.records_ingested,
                bytes_processed=self.bytes_processed,
                error_summary=err_msg
            )
            return False  # re-raise exception
        else:
            finish_pipeline_run(
                self.run_id,
                status="SUCCESS",
                records_ingested=self.records_ingested,
                bytes_processed=self.bytes_processed
            )
            return True
