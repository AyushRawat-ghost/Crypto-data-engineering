import os
from typing import Optional, List, Dict, Any
from datetime import datetime
from fastapi import APIRouter, HTTPException, Query, Path
from pydantic import BaseModel

router = APIRouter(prefix="/api/bronze", tags=["Bronze Observability & Reporting"])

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
            cursor_factory=RealDictCursor
        )
    except Exception:
        return None

class RunResponse(BaseModel):
    run_id: str
    pipeline_type: str
    symbol: str
    target_partition: Optional[str]
    status: str
    records_ingested: int
    bytes_processed: int
    started_at: datetime
    finished_at: Optional[datetime]
    duration_seconds: Optional[int]
    error_summary: Optional[str]

class ErrorLogResponse(BaseModel):
    error_id: int
    run_id: Optional[str]
    timestamp: datetime
    component: str
    symbol: Optional[str]
    severity: str
    error_type: str
    error_message: str
    stack_trace: Optional[str]
    context_data: Optional[Dict[str, Any]]
    is_resolved: bool
    resolved_at: Optional[datetime]

class PartitionMetricResponse(BaseModel):
    trade_date: str
    symbol: str
    source: str
    row_count: int
    file_count: int
    storage_size_bytes: int
    last_sync_at: datetime

def _get_s3_bronze_partition_count() -> int:
    if os.getenv("STORAGE_BACKEND", "").lower() not in ("aws", "cloud", "s3"):
        return 0
    bucket = os.getenv("S3_BUCKET_NAME", "")
    if not bucket:
        return 0
    try:
        import boto3
        s3 = boto3.client("s3", region_name=os.getenv("AWS_REGION", "us-east-1"))
        total = 0
        for prefix in ("bronze/crypto_trades/", "bronze/hot/"):
            resp = s3.list_objects_v2(Bucket=bucket, Prefix=prefix, Delimiter="/")
            total += len(resp.get("CommonPrefixes", []))
        return total
    except Exception:
        return 0


@router.get("/summary")
def get_bronze_summary():
    """Returns high-level KPI and health metrics for the Bronze Layer."""
    conn = get_db()
    if conn is None:
        s3_parts = _get_s3_bronze_partition_count()
        return {
            "status": "offline",
            "runs": {
                "total_runs": 0,
                "total_records_ingested": 0,
                "successful_runs": 0,
                "failed_runs": 0,
                "running_runs": 0,
            },
            "errors": {"total_errors": 0, "unresolved_errors": 0, "fatal_errors": 0},
            "partitions": {"total_partitions": s3_parts, "total_partition_rows": 0},
            "symbol_sync": [],
        }

    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT 
                        COUNT(*) AS total_runs,
                        COALESCE(SUM(records_ingested), 0) AS total_records_ingested,
                        COUNT(*) FILTER (WHERE status = 'SUCCESS') AS successful_runs,
                        COUNT(*) FILTER (WHERE status = 'FAILED') AS failed_runs,
                        COUNT(*) FILTER (WHERE status = 'RUNNING') AS running_runs
                    FROM observability.bronze_pipeline_runs
                    WHERE pipeline_type IN ('SPARK_BRONZE_STREAM', 'COLD_BATCH', 'HOT_STREAM')
                       OR LEFT(pipeline_type, 6) = 'BRONZE';
                """)
                run_stats = cur.fetchone()

                cur.execute("""
                    SELECT 
                        COUNT(*) AS total_errors,
                        COUNT(*) FILTER (WHERE is_resolved = FALSE) AS unresolved_errors,
                        COUNT(*) FILTER (WHERE severity = 'FATAL') AS fatal_errors
                    FROM observability.bronze_error_logs
                    WHERE component IN ('binance_downloader', 'bronze_stream', 'bronze_cold') OR component LIKE 'bronze%' OR component LIKE 'binance%';
                """)
                error_stats = cur.fetchone()

                cur.execute("""
                    SELECT 
                        COUNT(DISTINCT trade_date) AS total_partitions,
                        COALESCE(SUM(row_count), 0) AS total_partition_rows
                    FROM observability.bronze_partition_metrics;
                """)
                part_stats = cur.fetchone()

                cur.execute("""
                    SELECT symbol, MAX(finished_at) AS last_sync
                    FROM observability.bronze_pipeline_runs
                    WHERE status = 'SUCCESS'
                    GROUP BY symbol;
                """)
                symbol_sync = cur.fetchall()

        if part_stats and int(part_stats.get("total_partitions") or 0) == 0:
            s3_parts = _get_s3_bronze_partition_count()
            if s3_parts > 0:
                part_stats = dict(part_stats)
                part_stats["total_partitions"] = s3_parts

        try:
            from app.services.lambda_speed_layer import speed_layer
            live_ticks = int(speed_layer.get_telemetry().get("total_ticks_ingested") or 0)
            run_stats = dict(run_stats)
            pg_total = int(run_stats.get("total_records_ingested") or 0)
            if live_ticks > pg_total:
                run_stats["total_records_ingested"] = live_ticks
        except Exception:
            pass

        return {
            "status": "healthy" if error_stats["unresolved_errors"] == 0 else "attention_needed",
            "runs": run_stats,
            "errors": error_stats,
            "partitions": part_stats,
            "symbol_sync": symbol_sync
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@router.get("/runs", response_model=List[RunResponse])
def get_bronze_runs(
    status: Optional[str] = Query(None, description="Filter by status (RUNNING, SUCCESS, FAILED)"),
    symbol: Optional[str] = Query(None, description="Filter by crypto symbol"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    """Retrieves execution run history of cold batch and hot streaming pipelines."""
    try:
        with get_db() as conn:
            with conn.cursor() as cur:
                query = "SELECT * FROM observability.bronze_pipeline_runs WHERE (pipeline_type IN ('SPARK_BRONZE_STREAM', 'COLD_BATCH', 'HOT_STREAM') OR pipeline_type LIKE 'BRONZE%')"
                params = []
                if status:
                    query += " AND status = %s"
                    params.append(status.upper())
                if symbol:
                    query += " AND symbol = %s"
                    params.append(symbol.upper())
                query += " ORDER BY started_at DESC LIMIT %s OFFSET %s"
                params.extend([limit, offset])

                cur.execute(query, tuple(params))
                return cur.fetchall()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/errors", response_model=List[ErrorLogResponse])
def get_bronze_errors(
    severity: Optional[str] = Query(None, description="Filter by severity (WARN, ERROR, FATAL)"),
    is_resolved: Optional[bool] = Query(None, description="Filter by resolved status"),
    symbol: Optional[str] = Query(None, description="Filter by symbol"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    """Retrieves structured error logs and stack traces."""
    try:
        with get_db() as conn:
            with conn.cursor() as cur:
                query = "SELECT * FROM observability.bronze_error_logs WHERE (component IN ('binance_downloader', 'bronze_stream', 'bronze_cold') OR component LIKE 'bronze%' OR component LIKE 'binance%')"
                params = []
                if severity:
                    query += " AND severity = %s"
                    params.append(severity.upper())
                if is_resolved is not None:
                    query += " AND is_resolved = %s"
                    params.append(is_resolved)
                if symbol:
                    query += " AND symbol = %s"
                    params.append(symbol.upper())
                query += " ORDER BY timestamp DESC LIMIT %s OFFSET %s"
                params.extend([limit, offset])

                cur.execute(query, tuple(params))
                return cur.fetchall()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/errors/{error_id}/resolve")
@router.patch("/errors/{error_id}/resolve")
def resolve_bronze_error(
    error_id: int = Path(..., ge=1),
    resolved_by: str = Query("operator", description="Username or system resolving the error")
):
    """Marks an incident/error log as resolved."""
    try:
        with get_db() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE observability.bronze_error_logs
                    SET is_resolved = TRUE,
                        resolved_at = NOW(),
                        resolved_by = %s
                    WHERE error_id = %s
                    RETURNING error_id, is_resolved, resolved_at;
                    """,
                    (resolved_by, error_id)
                )
                res = cur.fetchone()
                if not res:
                    raise HTTPException(status_code=404, detail="Error log not found")
                return {"status": "success", "message": f"Error {error_id} marked as resolved", "data": res}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/errors/{error_id}/toggle-status")
@router.patch("/errors/{error_id}/toggle-status")
def toggle_bronze_error_status(
    error_id: int = Path(..., ge=1),
    resolved_by: str = Query("operator")
):
    """Toggles incident between ACTIVE and RESOLVED."""
    try:
        with get_db() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT error_id, is_resolved FROM observability.bronze_error_logs WHERE error_id = %s",
                    (error_id,)
                )
                existing = cur.fetchone()
                if not existing:
                    raise HTTPException(status_code=404, detail="Error log not found")
                new_resolved = not existing["is_resolved"]
                if new_resolved:
                    cur.execute(
                        """
                        UPDATE observability.bronze_error_logs
                        SET is_resolved = TRUE, resolved_at = NOW(), resolved_by = %s
                        WHERE error_id = %s
                        RETURNING error_id, is_resolved, resolved_at;
                        """,
                        (resolved_by, error_id)
                    )
                else:
                    cur.execute(
                        """
                        UPDATE observability.bronze_error_logs
                        SET is_resolved = FALSE, resolved_at = NULL, resolved_by = NULL
                        WHERE error_id = %s
                        RETURNING error_id, is_resolved, resolved_at;
                        """,
                        (error_id,)
                    )
                res = cur.fetchone()
                return {"status": "success", "new_status": "RESOLVED" if res["is_resolved"] else "ACTIVE", "data": res}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/partitions", response_model=List[PartitionMetricResponse])
def get_bronze_partitions(
    symbol: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500)
):
    """Returns partition-level metrics (daily row counts, file counts, sizes)."""
    try:
        with get_db() as conn:
            with conn.cursor() as cur:
                query = "SELECT trade_date::text, symbol, source, row_count, file_count, storage_size_bytes, last_sync_at FROM observability.bronze_partition_metrics WHERE 1=1"
                params = []
                if symbol:
                    query += " AND symbol = %s"
                    params.append(symbol.upper())
                query += " ORDER BY trade_date DESC LIMIT %s"
                params.append(limit)

                cur.execute(query, tuple(params))
                return cur.fetchall()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
