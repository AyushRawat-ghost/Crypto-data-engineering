import sys
import json
import logging
from pathlib import Path
from typing import Any

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from confluent_kafka import Producer
from config.base_settings import settings


logger = logging.getLogger("hot_path.kafka")

class LakehouseKafkaProducer:
    def __init__(self):
        conf = {
            "bootstrap.servers": settings.kafka_bootstrap_servers,
            "client.id": "binance-hot-path-producer",
            "linger.ms": 10,
            "batch.num.messages": 500,
            "compression.type": "snappy",
            "queue.buffering.max.messages": 100000,
            "acks": 1,
        }
        self.producer = Producer(conf)
    
    def _delivery_report(self, err, msg):
        if err is not None:
            logger.error(f"Kafka delivery failed: {err}")
    
    def publish(self, topic: str, key: str, payload: Any):
        try:
            self.producer.produce(
                topic=topic,
                key=key.encode("utf-8"),
                value=json.dumps(payload).encode("utf-8") if not isinstance(payload, (str, bytes)) else (payload.encode("utf-8") if isinstance(payload, str) else payload),
                on_delivery=self._delivery_report,
            )
            self.producer.poll(0)
        except BufferError:
            logger.warning("Producer queue full, flushing buffer...")
            self.producer.flush(1.0)
            self.publish(topic, key, payload)

    def flush(self):
        self.producer.flush()
