import os
from pathlib import Path
from pydantic_settings import BaseSettings
from pydantic import Field

class AISettings(BaseSettings):
    """
    Configuration for the Continuous AI/ML Microstructure & Predictive Engine.
    Handles paths to Gold marts, model registries, server ports, and continuous training gates.
    """
    # Environment
    app_env: str = Field(default="development", env="APP_ENV")
    device: str = Field(default="cuda" if os.environ.get("CUDA_VISIBLE_DEVICES") else "cpu", env="AI_DEVICE")
    
    # Base Directories
    base_dir: Path = Path(__file__).resolve().parent.parent
    registry_dir: Path = base_dir / "registry"
    checkpoint_dir: Path = registry_dir / "checkpoints"
    manifest_path: Path = registry_dir / "model_manifest.json"
    config_yaml_path: Path = base_dir / "config" / "model_configs.yaml"
    
    # Gold Layer Feature Store (DuckDB / S3)
    duckdb_gold_path: str = Field(
        default=os.getenv("GOLD_DUCKDB_PATH", "/workspace/data_engineering/crypto_lakehouse_dbt_gold/dev.duckdb"),
        env="GOLD_DUCKDB_PATH"
    )
    feature_table_name: str = "fct_ml_crypto_features_5m"
    candlestick_table_1m: str = "fct_crypto_ohlcv_1m"
    candlestick_table_5m: str = "fct_crypto_ohlcv_5m"
    
    # Sequence & Time Series Windowing
    sequence_length: int = Field(default=60, description="Number of 5-minute bars in lookback window (60 bars = 5 hours)")
    forecast_horizon: int = Field(default=1, description="Number of bars ahead to predict (1 = next 5-minute bar)")
    
    # Continuous Training (CT) Thresholds
    min_new_trades_for_retraining: int = Field(default=50000, env="AIRFLOW_MIN_TRAIN_TRADES")
    min_new_bars_for_retraining: int = Field(default=100, env="AIRFLOW_MIN_TRAIN_BARS")
    champion_sharpe_improvement_min: float = 0.05  # Challenger must beat Champion by 5% Sharpe to swap
    
    # Server / Inference Port
    server_host: str = Field(default="0.0.0.0", env="AI_SERVER_HOST")
    server_port: int = Field(default=8888, env="AI_SERVER_PORT")

    class Config:
        env_file = ".env"
        extra = "allow"

ai_settings = AISettings()
