Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "    Initializing Crypto Lakehouse Local Infrastructure   " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

# 1. Guard check: Ensure script is run from project root
if (-not (Test-Path "infra\local")) {
    Write-Host "Error: Cannot find 'infra\local'. Run this script from the repo root." -ForegroundColor Red
    Exit 1
}

if (-not (Test-Path "infra\local\.env")) {
    Write-Host " Error: 'infra\local\.env' is missing. Please create it first." -ForegroundColor Red
    Exit 1
}

# 2. Scaffold missing directories
Write-Host "Checking and scaffolding internal project directories..." -ForegroundColor Yellow
$dirs = @(
    "data\historical_raw",
    "data_engineering\ingestion\cold_path",
    "data_engineering\ingestion\hot_path",
    "data_engineering\streaming\jobs",
    "data_engineering\batch",
    "data_engineering\dbt_transforms",
    "data_engineering\orchestration\dags",
    "data_engineering\orchestration\plugins",
    "ai_engine\notebooks",
    "ai_engine\models",
    "ai_engine\features",
    "web_app\backend\app",
    "web_app\frontend"
)

foreach ($d in $dirs) {
    if (-not (Test-Path $d)) {
        New-Item -ItemType Directory -Path $d -Force | Out-Null
    }
}

# 3. Create minimal FastAPI stub if backend is empty
$mainPyPath = "web_app\backend\app\main.py"
if (-not (Test-Path $mainPyPath)) {
    Write-Host " Creating initial FastAPI healthcheck endpoint at $mainPyPath..." -ForegroundColor Yellow
    $stubContent = "from fastapi import FastAPI`n`napp = FastAPI(title=""Crypto Lakehouse API"", version=""1.0.0"")`n`n@app.get(""/health"")`ndef health_check():`n    return {`"status`": `"healthy`", `"service`": `"crypto-lakehouse-backend`", `"storage`": `"connected`"}`n"
    [System.IO.File]::WriteAllText($mainPyPath, $stubContent)
}

# 4. Build and start containers
Write-Host "Building and starting containers via Docker Compose..." -ForegroundColor Yellow
Set-Location "infra\local"

docker compose --env-file .env build
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: docker compose build failed with exit code $LASTEXITCODE." -ForegroundColor Red
    Set-Location "..\..\"
    Exit 1
}

docker compose --env-file .env up -d
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: docker compose up failed with exit code $LASTEXITCODE." -ForegroundColor Red
    Set-Location "..\..\"
    Exit 1
}

Set-Location "..\..\"

Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host "           Infrastructure is Live!                   " -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
Write-Host "• MinIO S3 Console:    http://localhost:9001 (User: minioadmin / Pass: minioadminpassword)"
Write-Host "• Airflow UI:          http://localhost:8080 (User: airflow    / Pass: airflow)"
Write-Host "• JupyterLab (AI):     http://localhost:8888"
Write-Host "• Backend API:         http://localhost:8000/health"
Write-Host "• Kafka Broker:        localhost:9092"
Write-Host ""
Write-Host "To attach to the Data Engineering container:"
Write-Host "   docker exec -it de-workspace bash" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Green
