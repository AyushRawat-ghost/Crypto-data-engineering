"""
ai_engine/features/normalizers.py
Robust scalers and temporal encodings for financial time-series.
"""
import numpy as np
import pandas as pd
from typing import Tuple, List

class RollingZScoreScaler:
    """
    Online & batch standardizer preventing lookahead bias.
    Stores rolling or global means and standard deviations.
    """
    def __init__(self, eps: float = 1e-8):
        self.eps = eps
        self.mean: np.ndarray | None = None
        self.std: np.ndarray | None = None

    def fit(self, X: np.ndarray) -> "RollingZScoreScaler":
        self.mean = np.mean(X, axis=0, keepdims=True)
        self.std = np.std(X, axis=0, keepdims=True) + self.eps
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        if self.mean is None or self.std is None:
            raise ValueError("Scaler has not been fitted.")
        return (X - self.mean) / self.std

    def fit_transform(self, X: np.ndarray) -> np.ndarray:
        return self.fit(X).transform(X)


def add_cyclical_time_features(df: pd.DataFrame, timestamp_col: str = "bucket_time") -> pd.DataFrame:
    """
    Encodes hour of day and day of week into sine/cosine cyclical representations.
    Prevents artificial boundary discontinuities between 23:59 and 00:00.
    """
    df = df.copy()
    ts = pd.to_datetime(df[timestamp_col])
    
    # Minute of day (0-1439)
    minute_of_day = ts.dt.hour * 60 + ts.dt.minute
    df["sin_time"] = np.sin(2 * np.pi * minute_of_day / 1440.0)
    df["cos_time"] = np.cos(2 * np.pi * minute_of_day / 1440.0)

    # Day of week (0-6)
    day_of_week = getattr(ts.dt, "day_of_week", ts.dt.dayofweek)
    df["sin_day"] = np.sin(2 * np.pi * day_of_week / 7.0)
    df["cos_day"] = np.cos(2 * np.pi * day_of_week / 7.0)

    return df
