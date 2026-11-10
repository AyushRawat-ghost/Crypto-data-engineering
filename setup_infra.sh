#!/usr/bin/env bash
set -e

echo "========================================================"
echo "    Initializing Crypto Lakehouse Local Infrastructure   "
echo "========================================================"

# 1. Guard check: Ensure script is run from project root
if [ ! -d "infra/local" ]; then
    echo "Error: Cannot find 'infra/local'. Make sure you run this script from the repo root:"
    echo "   ./setup_infra.sh"
    exit 1
fi

if [ ! -f "infra/local/.env" ]; then
    echo "Error: 'infra/local/.env' is missing. Please create it first."
    exit 1
fi

# 2. Scaffold missing sub-paths inside your existing core folders (idempotent - won't overwrite existing files)
echo "📁 Checking and scaffolding internal project directories..."
mkdir -p data/historical_raw
mkdir -p data_engineering/ingestion/cold_path
mkdir -p data_engineering/ingestion/hot_path
mkdir -p data_engineering/streaming/jobs
mkdir -p data_engineering/batch
mkdir -p data_engineering/dbt_transforms
mkdir -p data_engineering/orchestration/dags
mkdir -p data_engineering/orchestration/plugins

mkdir -p ai_engine/notebooks
mkdir -p ai_engine/models
mkdir -p ai_engine/features

mkdir -p web_app/backend/app
mkdir -p web_app/frontend

# 3. Create a minimal FastAPI stub if backend is empty (prevents web-app container from crash-looping)
if [ ! -f "web_app/backend/app/main.py" ]; then
    echo "Creating initial FastAPI healthcheck endpoint at web_app/backend/app/main.py..."
    cat << 'EOF' > web_app/backend/app/main.py
from fastapi import FastAPI

app = FastAPI(title="Crypto Lakehouse API", version="1.0.0")

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "crypto-lakehouse-backend",
        "storage": "connected"
    }
EOF
fi

# 4. Spin up the multi-container infrastructure
echo "Building and starting containers via Docker Compose..."
cd infra/local

# Pull standard images first, then build custom runners (de-workspace, ai-engine, web-app)
docker compose --env-file .env build
docker compose --env-file .env up -d

echo ""
echo "========================================================"
echo "           Infrastructure is Live!                   "
echo "========================================================"
echo "• MinIO S3 Console:    http://localhost:9001 (User: minioadmin / Pass: minioadminpassword)"
echo "• Airflow UI:          http://localhost:8080 (User: airflow    / Pass: airflow)"
echo "• JupyterLab (AI):     http://localhost:8888"
echo "• Backend API:         http://localhost:8000/health"
echo "• Kafka Broker:        localhost:9092"
echo ""
echo "To attach to the Data Engineering container:"
echo "   docker exec -it de-workspace bash"
echo "========================================================"