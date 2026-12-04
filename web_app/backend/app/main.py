import os
import logging
from contextlib import asynccontextmanager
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

logger = logging.getLogger("web_app.main")
GOLD_DB_LOCAL_PATH = Path(__file__).resolve().parent / "gold.duckdb"


def sync_gold_duckdb_from_s3() -> bool:
    """Downloads gold.duckdb from AWS S3 when running in cloud mode."""
    storage_backend = os.getenv("STORAGE_BACKEND", "").lower()
    if storage_backend not in ("aws", "cloud", "s3"):
        return False

    bucket = os.getenv("S3_BUCKET_NAME", "")
    key = os.getenv("GOLD_DUCKDB_S3_KEY", "gold/gold.duckdb")
    region = os.getenv("AWS_REGION", "us-east-1")
    if not bucket:
        logger.warning("STORAGE_BACKEND=aws set but S3_BUCKET_NAME is empty; skipping DuckDB sync.")
        return False

    try:
        import boto3
        s3 = boto3.client("s3", region_name=region)
        tmp_path = GOLD_DB_LOCAL_PATH.with_suffix(".duckdb.tmp")
        logger.info(f"Downloading s3://{bucket}/{key} -> {GOLD_DB_LOCAL_PATH}...")
        s3.download_file(bucket, key, str(tmp_path))
        tmp_path.replace(GOLD_DB_LOCAL_PATH)
        logger.info("Successfully synced gold.duckdb from S3.")
        return True
    except Exception as e:
        logger.warning(f"Could not download gold.duckdb from s3://{bucket}/{key}: {e}")
        return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    sync_gold_duckdb_from_s3()
    yield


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
    return {
        "status": "healthy",
        "service": "crypto-lakehouse-backend",
        "observability": "active",
        "storage": os.getenv("STORAGE_BACKEND", "local"),
        "gold_db": "loaded" if GOLD_DB_LOCAL_PATH.exists() else "missing"
    }
