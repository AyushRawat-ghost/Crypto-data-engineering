"""
Lambda Architecture Speed Layer (Hot Path):
Connects to Binance Spot WebSocket stream for BTCUSDT, ETHUSDT, and SOLUSDT,
maintains real-time 1m & 5m forming OHLCV candles in memory, tracks exact
network/processing lag (ms), and periodically flushes hot ticks to AWS S3.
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


class LambdaSpeedLayer:
    def __init__(self):
        self.running: bool = False
        self.connected: bool = False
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
            # Keep only last 120 buckets per symbol in memory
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

    def process_trade_event(self, payload: Dict[str, Any]):
        data = payload.get("data", payload)
        if data.get("e") != "trade":
            return

        symbol = str(data.get("s", "")).upper()
        if not symbol:
            return

        price = float(data["p"])
        qty = float(data["q"])
        quote_vol = price * qty
        trade_time_ms = int(data["T"])
        is_buyer_maker = bool(data.get("m", False))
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
            "trade_id": data.get("t"),
            "symbol": symbol,
            "price": price,
            "quantity": qty,
            "quote_volume": quote_vol,
            "trade_time": datetime.fromtimestamp(trade_time_ms / 1000.0, tz=timezone.utc).isoformat(),
            "is_buyer_maker": is_buyer_maker,
            "taker_side": taker_side,
            "source": "websocket_hot",
        }))
        if len(self.hot_buffer) > 5000:
            self.hot_buffer = self.hot_buffer[-5000:]

    def get_forming_candles(self, symbol: str, interval: str = "1m", limit: int = 30) -> List[Dict[str, Any]]:
        store = self.candles_1m if interval == "1m" else self.candles_5m
        sym_store = store.get(symbol.upper(), {})
        keys = sorted(sym_store.keys())[-limit:]
        return [dict(sym_store[k]) for k in keys]

    def get_telemetry(self) -> Dict[str, Any]:
        return {
            "speed_active": self.connected,
            "total_ticks_ingested": self.total_ticks,
            "lag_ms": self.last_lag_ms,
            "s3_hot_flushes": self.s3_flushes,
            "latest_prices": {
                sym: info["price"] for sym, info in self.latest_ticks.items()
            },
            "active_symbols": list(self.latest_ticks.keys()),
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
            try:
                import boto3
                s3 = boto3.client("s3", region_name=os.getenv("AWS_REGION", "us-east-1"))
                await asyncio.to_thread(
                    s3.put_object,
                    Bucket=bucket,
                    Key=key,
                    Body="\n".join(lines).encode("utf-8"),
                )
                self.s3_flushes += 1
            except Exception as e:
                logger.debug(f"Hot path S3 flush failed: {e}")

    async def run_forever(self):
        self.running = True
        asyncio.create_task(self.flush_hot_buffer_loop())

        while self.running:
            try:
                import websockets
                async with websockets.connect(BINANCE_WS_URL, ping_interval=20, ping_timeout=10) as ws:
                    self.connected = True
                    logger.info("Connected to Binance Spot WebSocket (Lambda Speed Layer active).")
                    async for msg in ws:
                        if not self.running:
                            break
                        self.process_trade_event(json.loads(msg))
            except Exception as e:
                self.connected = False
                logger.debug(f"Binance WS disconnected ({e}); retrying in 5s...")
                await asyncio.sleep(5)


speed_layer = LambdaSpeedLayer()
