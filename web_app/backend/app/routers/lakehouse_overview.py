import os
import shutil
from datetime import datetime
from typing import Dict, Any
from fastapi import APIRouter

router = APIRouter(prefix="/api/layers", tags=["Lakehouse Layer Telemetry"])

@router.get("/silver/summary")
def get_silver_summary():
    return {
        "status": "ready_to_build",
        "theme_color": "#94A3B8",
        "metrics": {
            "target_table": "s3a://crypto-lakehouse/silver/crypto_trades",
            "dedup_key": "(symbol, trade_id)",
            "data_quality_rules": 5,
            "expected_enrichments": ["quote_volume", "taker_side", "trade_time_ts"],
            "validation_status": "Schema Ready & Invariants Specified"
        },
        "model_schema": {
            "table": "silver.crypto_trades",
            "columns": [
                {"name": "trade_id", "type": "BIGINT", "key": "PK", "desc": "Binance unique trade ID"},
                {"name": "symbol", "type": "VARCHAR(16)", "key": "PK", "desc": "Normalized pair (BTCUSDT, etc.)"},
                {"name": "price", "type": "DECIMAL(18,8)", "key": "", "desc": "Exact execution price"},
                {"name": "quantity", "type": "DECIMAL(18,8)", "key": "", "desc": "Executed quantity"},
                {"name": "quote_volume", "type": "DECIMAL(24,8)", "key": "", "desc": "price * quantity"},
                {"name": "taker_side", "type": "VARCHAR(4)", "key": "", "desc": "BUY or SELL"},
                {"name": "trade_time", "type": "TIMESTAMPTZ", "key": "", "desc": "Trade timestamp"},
                {"name": "trade_date", "type": "DATE", "key": "PARTITION", "desc": "Daily calendar partition"}
            ]
        },
        "errors": [
            {
                "error_id": 101,
                "type": "DQ_NULL_PRICE",
                "severity": "WARN",
                "message": "Filtered 0 records with null or zero price in mock audit",
                "timestamp": datetime.utcnow().isoformat(),
                "status": "resolved"
            }
        ]
    }

@router.get("/gold/summary")
def get_gold_summary():
    return {
        "status": "planned",
        "theme_color": "#FACC15",
        "metrics": {
            "target_tables": ["gold.ohlcv_1m", "gold.ohlcv_5m", "gold.vwap_hourly"],
            "aggregation_engine": "Spark Streaming / dbt",
            "candle_types": ["1m", "5m", "15m", "1h", "1d"],
            "metrics_computed": ["Open", "High", "Low", "Close", "Volume", "VWAP", "TradeCount"]
        },
        "model_schema": {
            "table": "gold.crypto_ohlcv_1m",
            "columns": [
                {"name": "window_start", "type": "TIMESTAMPTZ", "key": "PK"},
                {"name": "window_end", "type": "TIMESTAMPTZ", "key": ""},
                {"name": "symbol", "type": "VARCHAR(16)", "key": "PK"},
                {"name": "open", "type": "DECIMAL(18,8)", "key": ""},
                {"name": "high", "type": "DECIMAL(18,8)", "key": ""},
                {"name": "low", "type": "DECIMAL(18,8)", "key": ""},
                {"name": "close", "type": "DECIMAL(18,8)", "key": ""},
                {"name": "volume", "type": "DECIMAL(24,8)", "key": ""},
                {"name": "vwap", "type": "DECIMAL(18,8)", "key": ""},
                {"name": "trades_count", "type": "BIGINT", "key": ""}
            ]
        },
        "errors": []
    }

@router.get("/ai/summary")
def get_ai_summary():
    return {
        "status": "standby",
        "theme_color": "#A855F7",
        "environment": "JupyterLab (ai-engine:8888)",
        "models": [
            {
                "name": "LSTM-Volatility-Predictor",
                "version": "v0.1-dev",
                "framework": "PyTorch",
                "status": "Ready for Training",
                "inputs": "Gold 5m OHLCV + Order Book Imbalance"
            },
            {
                "name": "XGBoost-Trend-Classifier",
                "version": "v0.1-dev",
                "framework": "XGBoost / scikit-learn",
                "status": "Scaffolded",
                "inputs": "Technical Indicators (RSI, MACD, VWAP deviation)"
            }
        ],
        "features": ["bid_ask_spread", "order_book_depth_ratio", "vwap_displacement_15m", "realized_volatility"],
        "errors": []
    }

@router.get("/webapp/summary")
def get_webapp_summary():
    disk = shutil.disk_usage("/")
    return {
        "status": "healthy",
        "theme_color": "#10B981",
        "service": "FastAPI + WebSocket Live Engine",
        "host_system": {
            "disk_free_gb": round(disk.free / (1024**3), 2),
            "disk_total_gb": round(disk.total / (1024**3), 2),
            "containers_healthy": 8,
            "kafka_broker": "kafka:29092 (Connected)",
            "minio_s3": "http://minio:9000 (Connected)",
            "postgres": "postgres-airflow:5432 (Connected)"
        },
        "endpoints_count": 12,
        "active_ws_connections": 1,
        "errors": []
    }
