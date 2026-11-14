import sys
import asyncio
import signal
import logging
from pathlib import Path

# Ensure data_engineering directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from ingestion.hot_path.kafka_producer import LakehouseKafkaProducer
from ingestion.hot_path.binance_ws import BinanceLiveStream


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("hot_path.runner")

def main():
    producer = LakehouseKafkaProducer()
    streamer = BinanceLiveStream(kafka_producer=producer)
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    def handle_exit():
        logger.info("Shutdown signal received. Flushing Kafka producer...")
        streamer.stop()
        loop.stop()

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, handle_exit)
        except NotImplementedError:
            pass

    try:
        loop.run_until_complete(streamer.connect_and_stream())
    except KeyboardInterrupt:
        logger.info("Manual interrupt received.")
    finally:
        producer.flush()
        logger.info("Hot path producer stopped cleanly.")

if __name__ == "__main__":
    main()