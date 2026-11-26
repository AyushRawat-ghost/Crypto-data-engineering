"""
ai_engine/features/feature_pipeline.py
End-to-end dataset builder and PyTorch DataLoader factory.
"""
import pandas as pd
from typing import Tuple, List, Dict
from torch.utils.data import DataLoader
from ai_engine.features.gold_feature_loader import GoldFeatureLoader
from ai_engine.features.normalizers import add_cyclical_time_features
from ai_engine.features.crypto_dataset import CryptoTimeSeriesDataset
from ai_engine.config.ai_settings import ai_settings

DEFAULT_FEATURES = [
    "open", "high", "low", "close", "volume",
    "log_return_5m", "log_return_15m", "vwap_spread_bps",
    "buy_ratio", "high_low_spread_bps", "sma_1h", "rolling_volatility_1h",
    "sin_time", "cos_time", "sin_day", "cos_day"
]

def split_train_val_test(
    df: pd.DataFrame,
    train_ratio: float = 0.70,
    val_ratio: float = 0.20
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """
    Chronological time-series split with strict zero lookahead bias.
    """
    n = len(df)
    train_end = int(n * train_ratio)
    val_end = int(n * (train_ratio + val_ratio))

    train_df = df.iloc[:train_end].reset_index(drop=True)
    val_df = df.iloc[train_end:val_end].reset_index(drop=True)
    test_df = df.iloc[val_end:].reset_index(drop=True)
    return train_df, val_df, test_df

def build_dataloaders(
    symbol: str = "SOLUSDT",
    seq_len: int = 60,
    batch_size: int = 32,
    val_split: float = 0.20,
    target_col: str = "target_volatility"
) -> Tuple[DataLoader, DataLoader, CryptoTimeSeriesDataset, CryptoTimeSeriesDataset, pd.DataFrame]:
    """
    Loads Gold marts, applies temporal features, splits chronologically, and returns DataLoaders.
    """
    loader = GoldFeatureLoader()
    raw_df = loader.load_features(symbol=symbol)
    df = add_cyclical_time_features(raw_df)

    split_idx = int(len(df) * (1.0 - val_split))
    train_df = df.iloc[:split_idx].reset_index(drop=True)
    val_df = df.iloc[split_idx:].reset_index(drop=True)

    train_ds = CryptoTimeSeriesDataset(
        df=train_df,
        feature_cols=DEFAULT_FEATURES,
        seq_len=seq_len,
        target_col=target_col,
        is_train=True
    )

    # Use training scaler for validation to prevent data leakage
    val_ds = CryptoTimeSeriesDataset(
        df=val_df,
        feature_cols=DEFAULT_FEATURES,
        seq_len=seq_len,
        target_col=target_col,
        scaler=train_ds.scaler,
        is_train=False
    )

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, drop_last=True)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False)

    return train_loader, val_loader, train_ds, val_ds, val_df
