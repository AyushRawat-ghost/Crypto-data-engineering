from math import trunc
import duckdb
import numpy as np
import pandas as pd
import torch
from typing inport Tuple,List
from torch.utils.data import Dataset

class GoldFeatureLoader:
    def __init__(self,duckdb_path : str = "/workspace/data_engineering/crypto_lakehouse_dbt_gold/dev.duckdb"):
        self.duckdb_path = duckdb_path
    
    def load_features(self,symbol : str,limit: int = 50000)->pd.DataFrame :
        query = """
            select
            bucket_5m,
                symbol,
                open,
                high,
                low,
                close,
                volume,
                rolling_vwap,
                rsi_14,
                macd,
                macd_signal,
                bb_upper,
                bb_lower,
                realized_volatility,
                taker_buy_ratio
            FROM fct_ml_crypto_features_5m
            WHERE symbol = '{symbol}'
            ORDER BY bucket_5m ASC
            LIMIT {limit};
        """
        conn = duckdb.connect(self.duckdb_path,read_only = True)
        df = conn.execute(query).df()
        conn.close()