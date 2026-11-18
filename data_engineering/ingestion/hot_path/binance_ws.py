import sys
import asyncio
import json
import time
import logging
from pathlib import Path

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

import websockets
from config.base_settings import settings
from ingestion.hot_path.kafka_producer import LakehouseKafkaProducer
from monitoring.db_logger import log_pipeline_error

logger = logging.getLogger("hot_path.binance_ws")


class BinanceLiveStream:
    def __init__(self, kafka_producer: LakehouseKafkaProducer):
        self.kafka = kafka_producer
        self.running = False

        streams = []
        for sym in settings.symbols:
            streams.append(f"{sym}@trade")
            streams.append(f"{sym}@depth10@100ms")

        stream_path = "/".join(streams)
        self.stream_url = f"wss://stream.binance.com:9443/stream?streams={stream_path}"

    async def connect_and_stream(self):
        self.running = True
        attempt = 0
        backoff = 1.0

        while self.running:
            try:
                logger.info(f"Connecting to Binance Stream ({len(settings.symbols)} symbols)...")
                async with websockets.connect(
                    self.stream_url, ping_interval=20, ping_timeout=20
                ) as ws:
                    logger.info("Connected to Binance WebSocket.")
                    attempt = 0
                    backoff = 1.0

                    while self.running:
                        raw_msg = await ws.recv()
                        self._route_message(raw_msg)

            except (websockets.ConnectionClosed, Exception) as e:
                if not self.running:
                    break
                attempt += 1
                logger.warning(f"Stream dropped ({e}). Reconnect attempt {attempt} in {backoff:.1f}s...")
                try:
                    log_pipeline_error(
                        component="binance_ws",
                        error_type="WEBSOCKET_DROP",
                        error_message=str(e),
                        severity="WARN" if attempt < 5 else "ERROR",
                        context_data={"attempt": attempt, "backoff_seconds": backoff, "symbol_count": len(settings.symbols)}
                    )
                except Exception:
                    pass
                await asyncio.sleep(backoff)
                backoff = min(backoff * settings.reconnect_backoff_factor, 30.0)

    def _route_message(self, raw_msg: str):
        envelope = json.loads(raw_msg)
        stream_name = envelope.get("stream", "")
        payload = envelope.get("data", {})
        ingest_ms = int(time.time() * 1000)

        if "@trade" in stream_name:
            symbol = payload.get("s", "UNKNOWN")
            payload["_ingest_time_ms"] = ingest_ms
            self.kafka.publish(settings.kafka_trades_topic, key=symbol, payload=payload)

        elif "@depth" in stream_name:
            symbol = stream_name.split("@")[0].upper()
            payload["s"] = symbol
            payload["_ingest_time_ms"] = ingest_ms
            self.kafka.publish(settings.kafka_depth_topic, key=symbol, payload=payload)

    def stop(self):
        self.running = False
        self.kafka.flush()