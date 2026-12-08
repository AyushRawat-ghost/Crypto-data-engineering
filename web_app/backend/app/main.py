import os
import asyncio
import logging
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone, timedelta
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.routers.bronze_reporting import router as bronze_router
from app.routers.silver_reporting import router as silver_router
from app.routers.gold_reporting import router as gold_router
from app.routers.lakehouse_overview import router as layers_router
from app.routers.observability_reporting import router as observability_router
from app.routers.infra_reporting import router as infra_router
from app.routers.orchestration_reporting import router as orchestration_router
from app.routers.admin_tools import router as admin_router
from app.routers.user_portal import router as user_router
from app.routers.auth import router as auth_router
from app.services.lambda_speed_layer import speed_layer

logger = logging.getLogger("web_app.main")
BACKEND_LOG_BUFFER: deque = deque(maxlen=400)


IST = timezone(timedelta(hours=5, minutes=30), "IST")


class _ISTFormatter(logging.Formatter):
    def formatTime(self, record: logging.LogRecord, datefmt: str | None = None) -> str:
        dt = datetime.fromtimestamp(record.created, tz=IST)
        if datefmt:
            return dt.strftime(datefmt)
        return dt.strftime("%Y-%m-%d %H:%M:%S IST")


class _RingBufferHandler(logging.Handler):
    def emit(self, record: logging.LogRecord):
        try:
            msg = self.format(record)
            BACKEND_LOG_BUFFER.append({
                "ts": int(record.created * 1000),
                "level": record.levelname,
                "source": "webapp",
                "logger": record.name,
                "message": msg,
            })
        except Exception:
            pass


_ring_handler = _RingBufferHandler()
_ring_handler.setFormatter(_ISTFormatter("%(asctime)s [%(levelname)s] [%(name)s] %(message)s", "%H:%M:%S IST"))
logging.getLogger().addHandler(_ring_handler)
logging.getLogger().setLevel(logging.INFO)

GOLD_DB_LOCAL_PATH = Path(__file__).resolve().parent / "gold.duckdb"
_LAST_GOLD_ETAG: str = ""
_LAST_MANIFEST_ETAG: str = ""


def sync_models_from_s3(s3=None, bucket: str = "", force: bool = False) -> bool:
    """Syncs AI model_manifest.json, mlflow.db, and trained weights from S3 independently of Gold DuckDB."""
    global _LAST_MANIFEST_ETAG
    if os.getenv("STORAGE_BACKEND", "").lower() not in ("aws", "cloud", "s3"):
        return False
    bucket = bucket or os.getenv("S3_BUCKET_NAME", "")
    region = os.getenv("AWS_REGION", "us-east-1")
    if not bucket:
        return False
    try:
        if s3 is None:
            import boto3
            s3 = boto3.client("s3", region_name=region)
        head = s3.head_object(Bucket=bucket, Key="models/model_manifest.json")
        etag = head.get("ETag", "")
        reg_dir = Path(__file__).resolve().parent.parent.parent.parent / "ai_engine" / "registry"
        manifest_local = reg_dir / "model_manifest.json"
        if not force and manifest_local.exists() and etag and etag == _LAST_MANIFEST_ETAG:
            return False

        reg_dir.mkdir(parents=True, exist_ok=True)
        resp = s3.list_objects_v2(Bucket=bucket, Prefix="models/")
        for obj in resp.get("Contents", []):
            s3_key = obj.get("Key", "")
            fname = s3_key.split("/")[-1]
            if not fname or "/" in s3_key[len("models/"):]:
                continue
            tmp_m = reg_dir / f"{fname}.tmp"
            s3.download_file(bucket, s3_key, str(tmp_m))
            tmp_m.replace(reg_dir / fname)
        _LAST_MANIFEST_ETAG = etag
        logger.info(f"Synced AI models & MLflow registry from s3://{bucket}/models/ (ETag={etag}).")
        return True
    except Exception as e:
        logger.debug(f"Could not sync models from s3://{bucket}/models/: {e}")
        return False


def sync_gold_duckdb_from_s3(force: bool = False) -> bool:
    """Downloads gold.duckdb from AWS S3 when running in cloud mode if ETag changed."""
    global _LAST_GOLD_ETAG
    storage_backend = os.getenv("STORAGE_BACKEND", "").lower()
    if storage_backend not in ("aws", "cloud", "s3"):
        return False

    bucket = os.getenv("S3_BUCKET_NAME", "")
    key = os.getenv("GOLD_DUCKDB_S3_KEY", "gold/gold.duckdb")
    region = os.getenv("AWS_REGION", "us-east-1")
    if not bucket:
        return False

    try:
        import boto3
        s3 = boto3.client("s3", region_name=region)
        head = s3.head_object(Bucket=bucket, Key=key)
        etag = head.get("ETag", "")
        if not force and GOLD_DB_LOCAL_PATH.exists() and etag and etag == _LAST_GOLD_ETAG:
            sync_models_from_s3(s3=s3, bucket=bucket, force=False)
            return False

        tmp_path = GOLD_DB_LOCAL_PATH.with_suffix(".duckdb.tmp")
        logger.info(f"Downloading s3://{bucket}/{key} (ETag={etag}) -> {GOLD_DB_LOCAL_PATH}...")
        s3.download_file(bucket, key, str(tmp_path))
        tmp_path.replace(GOLD_DB_LOCAL_PATH)
        _LAST_GOLD_ETAG = etag
        logger.info("Successfully synced gold.duckdb from S3.")

        sync_models_from_s3(s3=s3, bucket=bucket, force=True)
        return True
    except Exception as e:
        logger.warning(f"Could not sync gold.duckdb from s3://{bucket}/{key}: {e}")
        return False


async def s3_gold_etag_watcher():
    """Periodically polls S3 ETag every 60s to hot-reload updated Gold marts without restart."""
    while True:
        await asyncio.sleep(60)
        await asyncio.to_thread(sync_gold_duckdb_from_s3, False)


OBSERVABILITY_INIT_SQL = """
CREATE SCHEMA IF NOT EXISTS observability;
CREATE TABLE IF NOT EXISTS observability.bronze_pipeline_runs (
    run_id VARCHAR(64) PRIMARY KEY,
    pipeline_type VARCHAR(32) NOT NULL,
    symbol VARCHAR(16) NOT NULL,
    target_partition VARCHAR(32),
    status VARCHAR(16) NOT NULL,
    records_ingested BIGINT DEFAULT 0,
    bytes_processed BIGINT DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    duration_seconds INTEGER,
    error_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS observability.bronze_error_logs (
    error_id SERIAL PRIMARY KEY,
    run_id VARCHAR(64) REFERENCES observability.bronze_pipeline_runs(run_id) ON DELETE SET NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    component VARCHAR(64) NOT NULL,
    symbol VARCHAR(16),
    severity VARCHAR(16) NOT NULL,
    error_type VARCHAR(64) NOT NULL,
    error_message TEXT NOT NULL,
    stack_trace TEXT,
    context_data JSONB DEFAULT '{}'::jsonb,
    is_resolved BOOLEAN DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    resolved_by VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS observability.bronze_partition_metrics (
    trade_date DATE NOT NULL,
    symbol VARCHAR(16) NOT NULL,
    source VARCHAR(32) NOT NULL,
    row_count BIGINT DEFAULT 0,
    file_count INTEGER DEFAULT 0,
    storage_size_bytes BIGINT DEFAULT 0,
    last_sync_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (trade_date, symbol, source)
);
"""


def init_observability_postgres_schema() -> bool:
    """Ensures observability schema & tables exist when PostgreSQL/RDS is reachable."""
    host = os.getenv("POSTGRES_HOST", "")
    if not host:
        return False
    try:
        import psycopg2
        conn = psycopg2.connect(
            host=host,
            port=int(os.getenv("POSTGRES_PORT", "5432")),
            dbname=os.getenv("POSTGRES_DB", "airflow"),
            user=os.getenv("POSTGRES_USER", "airflow"),
            password=os.getenv("POSTGRES_PASSWORD", "airflow"),
            connect_timeout=3,
        )
        with conn:
            with conn.cursor() as cur:
                cur.execute(OBSERVABILITY_INIT_SQL)
        conn.close()
        logger.info("PostgreSQL observability schema initialized.")
        return True
    except Exception as e:
        logger.debug(f"PostgreSQL schema init skipped (offline): {e}")
        return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    sync_gold_duckdb_from_s3()
    init_observability_postgres_schema()
    speed_task = asyncio.create_task(speed_layer.run_forever())
    s3_watch_task = asyncio.create_task(s3_gold_etag_watcher())
    yield
    speed_layer.running = False
    speed_task.cancel()
    s3_watch_task.cancel()


app = FastAPI(
    title="Crypto Lakehouse API & Observability",
    description="Real-time ingestion telemetry, Bronze reporting, and error logging for Crypto Lakehouse",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend dashboard (Vite port 3000, production port 8000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(bronze_router)
app.include_router(silver_router)
app.include_router(gold_router)
app.include_router(layers_router)
app.include_router(observability_router)
app.include_router(infra_router)
app.include_router(orchestration_router)
app.include_router(admin_router)
app.include_router(user_router)
app.include_router(auth_router)

# Mount React Frontend Distribution
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
ASSETS_DIR = FRONTEND_DIST / "assets"

if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")

@app.get("/")
@app.get("/dashboard")
def serve_dashboard():
    index_file = FRONTEND_DIST / "index.html"
    if index_file.exists():
        return FileResponse(str(index_file))
    # Fallback to backend static if dist is building
    fallback = Path(__file__).resolve().parent / "static" / "index.html"
    if fallback.exists():
        return FileResponse(str(fallback))
    return {"message": "Crypto Lakehouse Dashboard React App"}

@app.get("/health")
def health_check():
    pg_ok = False
    pg_host = os.getenv("POSTGRES_HOST", "")
    if pg_host:
        try:
            import psycopg2
            conn = psycopg2.connect(
                host=pg_host,
                port=int(os.getenv("POSTGRES_PORT", "5432")),
                dbname=os.getenv("POSTGRES_DB", "airflow"),
                user=os.getenv("POSTGRES_USER", "airflow"),
                password=os.getenv("POSTGRES_PASSWORD", "airflow"),
                connect_timeout=2,
            )
            conn.close()
            pg_ok = True
        except Exception:
            pass
    return {
        "status": "healthy",
        "service": "crypto-lakehouse-backend",
        "observability": "active",
        "storage": os.getenv("STORAGE_BACKEND", "local"),
        "gold_db": "loaded" if GOLD_DB_LOCAL_PATH.exists() else "missing",
        "postgres": "connected" if pg_ok else "offline"
    }
