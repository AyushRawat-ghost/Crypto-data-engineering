import os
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

app = FastAPI(
    title="Crypto Lakehouse API & Observability",
    description="Real-time ingestion telemetry, Bronze reporting, and error logging for Crypto Lakehouse",
    version="1.0.0"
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
        "storage": "connected"
    }
