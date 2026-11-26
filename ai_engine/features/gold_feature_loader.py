"""
ai_engine/features/gold_feature_loader.py
Extracts ML features from DuckDB Gold Marts (fct_ml_crypto_features_5m).
"""
import os
import duckdb
import numpy as np
import pandas as pd
from typing import Optional
from ai_engine.config.ai_settings import ai_settings


class GoldFeatureLoader:
    def __init__(self, duckdb_path: Optional[str] = None):
        self.duckdb_path = duckdb_path or ai_settings.duckdb_gold_path

    def load_features(self, symbol: str = "SOLUSDT", limit: int = 50000) -> pd.DataFrame:
        """
        Loads chronological 5-minute feature bars from Gold Marts.
        Computes forward-looking volatility and direction targets.
        """
        if not os.path.exists(self.duckdb_path):
            raise FileNotFoundError(f"DuckDB database not found at {self.duckdb_path}")

        query = f"""
            SELECT 
                bucket_time,
                symbol,
                open,
                high,
                low,
                close,
                volume,
                log_return_5m,
                log_return_15m,
                vwap_spread_bps,
                buy_ratio,
                high_low_spread_bps,
                sma_1h,
                rolling_volatility_1h
            FROM {ai_settings.feature_table_name}
            WHERE symbol = '{symbol}'
            ORDER BY bucket_time ASC
            LIMIT {limit};
        """
        conn = duckdb.connect(self.duckdb_path, read_only=True)
        try:
            df = conn.execute(query).df()
        finally:
            conn.close()

        if df.empty:
            raise ValueError(f"No records returned for symbol {symbol} from {ai_settings.feature_table_name}")

        # Target 1: Next-bar realized volatility (continuous regression)
        df["target_volatility"] = df["rolling_volatility_1h"].shift(-1)

        # Target 2: Next-bar price return direction (classification: 0 = Down, 1 = Neutral, 2 = Up)
        returns = (df["close"].shift(-1) - df["close"]) / (df["close"] + 1e-8)
        df["target_direction"] = np.where(returns > 0.0005, 2, np.where(returns < -0.0005, 0, 1))

        # Forward-fill any indicator warmup NaNs and drop terminal target NaNs
        df = df.ffill().bfill().dropna().reset_index(drop=True)
        return df
