"""
Lambda Architecture Speed Layer (Hot Path):
Connects to Binance Spot WebSocket (or Coinbase Exchange WebSocket fallback for US AWS),
maintains real-time 1m & 5m forming OHLCV candles in memory, computes live
microstructure AI signals, tracks exact lag (ms), and flushes hot ticks to S3.
"""

import os
import json
import time
import asyncio
import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

logger = logging.getLogger("web_app.lambda_speed_layer")

BINANCE_WS_URL = (
    "wss://stream.binance.com:9443/stream"
    "?streams=btcusdt@trade/ethusdt@trade/solusdt@trade"
)
COINBASE_WS_URL = "wss://ws-feed.exchange.coinbase.com"
COINBASE_SYMBOL_MAP = {
    "BTC-USD": "BTCUSDT",
    "ETH-USD": "ETHUSDT",
    "SOL-USD": "SOLUSDT",
}


class LambdaSpeedLayer:
    def __init__(self):
        self.running: bool = False
        self.connected: bool = False
        self.feed_source: str = "offline"
        self.total_ticks: int = 0
        self.last_tick_received_ms: Optional[int] = None
        self.last_lag_ms: Optional[int] = None
        self.latest_ticks: Dict[str, Dict[str, Any]] = {}
        self.candles_1m: Dict[str, Dict[int, Dict[str, Any]]] = {}
        self.candles_5m: Dict[str, Dict[int, Dict[str, Any]]] = {}
        self.hot_buffer: List[str] = []
        self.s3_flushes: int = 0

    def _update_candle(
        self,
        store: Dict[str, Dict[int, Dict[str, Any]]],
        symbol: str,
        bucket_epoch: int,
        price: float,
        qty: float,
        quote_vol: float,
        taker_side: str,
    ):
        sym_store = store.setdefault(symbol, {})
        bar = sym_store.get(bucket_epoch)
        bucket_iso = datetime.fromtimestamp(bucket_epoch, tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

        if bar is None:
            sym_store[bucket_epoch] = {
                "bucket_time": bucket_iso,
                "open": price,
                "high": price,
                "low": price,
                "close": price,
                "volume": qty,
                "quote_volume": quote_vol,
                "trade_count": 1,
                "taker_buy_volume": qty if taker_side == "BUY" else 0.0,
                "taker_sell_volume": qty if taker_side == "SELL" else 0.0,
                "is_speed_layer": True,
            }
            if len(sym_store) > 120:
                oldest = min(sym_store.keys())
                del sym_store[oldest]
        else:
            bar["high"] = max(bar["high"], price)
            bar["low"] = min(bar["low"], price)
            bar["close"] = price
            bar["volume"] += qty
            bar["quote_volume"] += quote_vol
            bar["trade_count"] += 1
            if taker_side == "BUY":
                bar["taker_buy_volume"] += qty
            else:
                bar["taker_sell_volume"] += qty

    def _record_normalized_trade(
        self,
        trade_id: Any,
        symbol: str,
        price: float,
        qty: float,
        trade_time_ms: int,
        is_buyer_maker: bool,
        source: str,
    ):
        quote_vol = price * qty
        taker_side = "SELL" if is_buyer_maker else "BUY"
        now_ms = int(time.time() * 1000)
        lag_ms = max(0, now_ms - trade_time_ms)

        self.total_ticks += 1
        self.last_tick_received_ms = now_ms
        self.last_lag_ms = lag_ms
        self.latest_ticks[symbol] = {
            "symbol": symbol,
            "price": price,
            "quantity": qty,
            "taker_side": taker_side,
            "trade_time_ms": trade_time_ms,
            "lag_ms": lag_ms,
        }

        trade_sec = trade_time_ms // 1000
        bucket_1m = trade_sec - (trade_sec % 60)
        bucket_5m = trade_sec - (trade_sec % 300)

        self._update_candle(self.candles_1m, symbol, bucket_1m, price, qty, quote_vol, taker_side)
        self._update_candle(self.candles_5m, symbol, bucket_5m, price, qty, quote_vol, taker_side)

        self.hot_buffer.append(json.dumps({
            "trade_id": trade_id,
            "symbol": symbol,
            "price": price,
            "quantity": qty,
            "quote_volume": quote_vol,
            "trade_time": datetime.fromtimestamp(trade_time_ms / 1000.0, tz=timezone.utc).isoformat(),
            "is_buyer_maker": is_buyer_maker,
            "taker_side": taker_side,
            "source": source,
        }))
        if len(self.hot_buffer) > 5000:
            self.hot_buffer = self.hot_buffer[-5000:]

    def process_binance_event(self, payload: Dict[str, Any]):
        data = payload.get("data", payload)
        if data.get("e") != "trade":
            return
        symbol = str(data.get("s", "")).upper()
        if not symbol:
            return
        self._record_normalized_trade(
            trade_id=data.get("t"),
            symbol=symbol,
            price=float(data["p"]),
            qty=float(data["q"]),
            trade_time_ms=int(data["T"]),
            is_buyer_maker=bool(data.get("m", False)),
            source="binance_ws_hot",
        )

    def process_coinbase_event(self, payload: Dict[str, Any]):
        if payload.get("type") not in ("match", "last_match"):
            return
        product_id = payload.get("product_id", "")
        symbol = COINBASE_SYMBOL_MAP.get(product_id)
        if not symbol:
            return
        time_str = payload.get("time", "")
        try:
            dt = datetime.fromisoformat(time_str.replace("Z", "+00:00"))
            trade_time_ms = int(dt.timestamp() * 1000)
        except Exception:
            trade_time_ms = int(time.time() * 1000)

        # In Coinbase match events, 'side' is maker side ("buy" => buyer was maker)
        is_buyer_maker = str(payload.get("side", "")).lower() == "buy"
        self._record_normalized_trade(
            trade_id=payload.get("trade_id"),
            symbol=symbol,
            price=float(payload["price"]),
            qty=float(payload["size"]),
            trade_time_ms=trade_time_ms,
            is_buyer_maker=is_buyer_maker,
            source="coinbase_ws_hot",
        )

    def get_forming_candles(self, symbol: str, interval: str = "1m", limit: int = 30) -> List[Dict[str, Any]]:
        store = self.candles_1m if interval == "1m" else self.candles_5m
        sym_store = store.get(symbol.upper(), {})
        keys = sorted(sym_store.keys())[-limit:]
        return [dict(sym_store[k]) for k in keys]

    def get_live_ai_signals(self) -> Dict[str, Dict[str, Any]]:
        signals: Dict[str, Dict[str, Any]] = {}
        for sym, sym_store in self.candles_1m.items():
            if not sym_store:
                continue
            latest_key = max(sym_store.keys())
            bar = sym_store[latest_key]
            vol = bar["volume"] or 0.0
            buy_ratio = (bar["taker_buy_volume"] / vol) if vol > 0 else 0.5
            vwap = (bar["quote_volume"] / vol) if vol > 0 else bar["close"]
            vwap_spread_bps = ((bar["close"] - vwap) / vwap * 10000.0) if vwap > 0 else 0.0
            hl_spread_bps = ((bar["high"] - bar["low"]) / bar["low"] * 10000.0) if bar["low"] > 0 else 0.0

            direction = "BULLISH" if buy_ratio > 0.55 else ("BEARISH" if buy_ratio < 0.45 else "NEUTRAL")
            signals[sym] = {
                "symbol": sym,
                "last_price": bar["close"],
                "buy_ratio": round(buy_ratio, 4),
                "vwap_spread_bps": round(vwap_spread_bps, 2),
                "high_low_spread_bps": round(hl_spread_bps, 2),
                "signal": direction,
                "trade_count_1m": bar["trade_count"],
            }
        return signals

    def get_telemetry(self) -> Dict[str, Any]:
        return {
            "speed_active": self.connected,
            "feed_source": self.feed_source,
            "total_ticks_ingested": self.total_ticks,
            "lag_ms": self.last_lag_ms,
            "s3_hot_flushes": self.s3_flushes,
            "latest_prices": {
                sym: info["price"] for sym, info in self.latest_ticks.items()
            },
            "active_symbols": list(self.latest_ticks.keys()),
            "live_signals": self.get_live_ai_signals(),
        }

    async def flush_hot_buffer_loop(self):
        """Periodically flushes buffered Hot Path ticks to AWS S3 bronze/hot/."""
        while self.running:
            await asyncio.sleep(60)
            if not self.hot_buffer:
                continue
            if os.getenv("STORAGE_BACKEND", "").lower() not in ("aws", "cloud", "s3"):
                self.hot_buffer.clear()
                continue
            bucket = os.getenv("S3_BUCKET_NAME", "")
            if not bucket:
                continue
            lines = self.hot_buffer[:]
            self.hot_buffer.clear()
            now_utc = datetime.now(timezone.utc)
            key = f"bronze/hot/trade_date={now_utc.strftime('%Y-%m-%d')}/ticks_{int(time.time())}.jsonl"
            body_bytes = "\n".join(lines).encode("utf-8")
            try:
                import boto3
                s3 = boto3.client("s3", region_name=os.getenv("AWS_REGION", "us-east-1"))
                await asyncio.to_thread(
                    s3.put_object,
                    Bucket=bucket,
                    Key=key,
                    Body=body_bytes,
                )
                self.s3_flushes += 1
                await asyncio.to_thread(
                    self._record_hot_flush_to_pg,
                    now_utc.strftime("%Y-%m-%d"),
                    len(lines),
                    len(body_bytes),
                )
            except Exception as e:
                logger.debug(f"Hot path S3 flush failed: {e}")

    def _record_hot_flush_to_pg(self, trade_date: str, records: int, byte_count: int) -> None:
        """Upserts daily HOT_STREAM entry in observability.bronze_pipeline_runs so Bronze dashboard shows Hot Path rows."""
        try:
            import psycopg2
            conn = psycopg2.connect(
                host=os.getenv("POSTGRES_HOST", "postgres-airflow"),
                port=int(os.getenv("POSTGRES_PORT", "5432")),
                dbname=os.getenv("POSTGRES_DB", "airflow"),
                user=os.getenv("POSTGRES_USER", "airflow"),
                password=os.getenv("POSTGRES_PASSWORD", "airflow"),
                connect_timeout=2,
            )
            run_id = f"hot_stream_{trade_date}"
            with conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO observability.bronze_pipeline_runs (
                            run_id, pipeline_type, symbol, target_partition, status,
                            records_ingested, bytes_processed, started_at, finished_at, duration_seconds
                        ) VALUES (%s, 'HOT_STREAM', 'ALL', %s, 'SUCCESS', %s, %s, NOW(), NOW(), 0)
                        ON CONFLICT (run_id) DO UPDATE SET
                            records_ingested = observability.bronze_pipeline_runs.records_ingested + EXCLUDED.records_ingested,
                            bytes_processed = observability.bronze_pipeline_runs.bytes_processed + EXCLUDED.bytes_processed,
                            finished_at = NOW(),
                            status = 'SUCCESS';
                        """,
                        (run_id, trade_date, records, byte_count),
                    )
            conn.close()
        except Exception as e:
            logger.debug(f"Hot path Postgres telemetry skipped: {e}")

    async def run_forever(self):
        self.running = True
        asyncio.create_task(self.flush_hot_buffer_loop())
        prefer_coinbase = os.getenv("STORAGE_BACKEND", "").lower() in ("aws", "cloud", "s3")

        while self.running:
            import websockets
            if not prefer_coinbase:
                try:
                    async with websockets.connect(BINANCE_WS_URL, ping_interval=20, ping_timeout=10) as ws:
                        self.connected = True
                        self.feed_source = "binance_ws"
                        logger.info("Connected to Binance Spot WebSocket (Lambda Speed Layer active).")
                        async for msg in ws:
                            if not self.running:
                                break
                            self.process_binance_event(json.loads(msg))
                except Exception as e:
                    self.connected = False
                    logger.info(f"Binance WS unavailable ({e}); switching to Coinbase Exchange WS...")
                    prefer_coinbase = True

            if prefer_coinbase and self.running:
                try:
                    async with websockets.connect(COINBASE_WS_URL, ping_interval=20, ping_timeout=10) as ws:
                        sub_msg = json.dumps({
                            "type": "subscribe",
                            "product_ids": list(COINBASE_SYMBOL_MAP.keys()),
                            "channels": ["matches"],
                        })
                        await ws.send(sub_msg)
                        self.connected = True
                        self.feed_source = "coinbase_ws"
                        logger.info("Connected to Coinbase Exchange WebSocket (Lambda Speed Layer active).")
                        async for msg in ws:
                            if not self.running:
                                break
                            self.process_coinbase_event(json.loads(msg))
                except Exception as e:
                    self.connected = False
                    self.feed_source = "offline"
                    logger.debug(f"Coinbase WS disconnected ({e}); retrying in 5s...")
                    await asyncio.sleep(5)


speed_layer = LambdaSpeedLayer()
