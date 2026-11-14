import os
from pathlib import Path
from pydantic import BaseModel, Field

class LakehouseSettings(BaseModel):
    # Environment ("local" vs "cloud")
    env: str = os.getenv("ENV", "local")

    # MinIO / S3 Credentials
    aws_access_key_id: str = os.getenv("AWS_ACCESS_KEY_ID", "lakehouse_admin")
    aws_secret_access_key: str = os.getenv("AWS_SECRET_ACCESS_KEY", "lakehouse_secret_key")
    s3_endpoint: str = os.getenv("S3_ENDPOINT") or os.getenv("S3_ENDPOINT_URL", "http://minio:9000")
    s3_bucket: str = os.getenv("S3_BUCKET_NAME", "crypto-lakehouse")

    # Local storage mounts
    raw_data_dir: Path = Path("/workspace/data/raw/historical")
    binance_vision_base_url: str = "https://data.binance.vision/data/spot/monthly/trades"

    # Hot Path: Kafka & Binance WebSockets
    # Inside Docker use kafka:29092; on host use localhost:9092
    kafka_bootstrap_servers: str = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:29092")
    trades_topic: str = os.getenv("KAFKA_TRADES_TOPIC", "crypto.trades.v1")
    depth_topic: str = os.getenv("KAFKA_DEPTH_TOPIC", "crypto.depth.v1")
    reconnect_backoff_factor: float = 1.5

    ws_base_url: str = "wss://stream.binance.com:9443/stream"
    symbols: list[str] = ["btcusdt", "ethusdt", "solusdt"]

    @property
    def kafka_trades_topic(self) -> str:
        return self.trades_topic

    @property
    def kafka_depth_topic(self) -> str:
        return self.depth_topic

settings = LakehouseSettings()
