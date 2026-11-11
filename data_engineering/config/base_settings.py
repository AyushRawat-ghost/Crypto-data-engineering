import os
from pathlib import Path
from typing import Optional
from pydantic import BaseModel

class LakehouseSettings(BaseModel):
    aws_access_key_id: str = os.getenv("AWS_ACCESS_KEY_ID", "minioadmin")
    aws_secret_access_key: str = os.getenv("AWS_SECRET_ACCESS_KEY", "minioadminpassword")
    s3_endpoint: str = os.getenv("S3_ENDPOINT") or os.getenv("S3_ENDPOINT_URL", "http://minio:9000")
    s3_bucket: str = os.getenv("S3_BUCKET_NAME", "crypto-lakehouse")

    raw_data_dir: Path = Path("/workspace/data/raw/historical")
    binance_vision_base_url: str = "https://data.binance.vision/data/spot/monthly/trades"

settings = LakehouseSettings()