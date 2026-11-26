"""
ai_engine/features/crypto_dataset.py
PyTorch sliding-window Dataset for time-series forecasting.
"""
import torch
import numpy as np
import pandas as pd
from torch.utils.data import Dataset
from typing import Tuple, List, Optional
from ai_engine.features.normalizers import RollingZScoreScaler


class CryptoTimeSeriesDataset(Dataset):
    """
    Constructs temporal sliding sequence windows:
    Input:  X of shape [seq_len, num_features] representing t-seq_len to t
    Target: y representing value at t+1
    """
    def __init__(
        self,
        df: pd.DataFrame,
        feature_cols: List[str],
        seq_len: int = 60,
        target_col: str = "target_volatility",
        scaler: Optional[RollingZScoreScaler] = None,
        is_train: bool = True
    ):
        self.seq_len = seq_len
        self.feature_cols = feature_cols
        self.target_col = target_col
        
        raw_features = df[feature_cols].values.astype(np.float32)
        raw_targets = df[target_col].values.astype(np.float32)

        # Scale features using provided or newly fitted scaler
        if scaler is None and is_train:
            self.scaler = RollingZScoreScaler()
            self.features = self.scaler.fit_transform(raw_features)
        elif scaler is not None:
            self.scaler = scaler
            self.features = self.scaler.transform(raw_features)
        else:
            self.scaler = None
            self.features = raw_features

        self.targets = raw_targets

    def __len__(self) -> int:
        return max(0, len(self.features) - self.seq_len)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor]:
        x = self.features[idx : idx + self.seq_len]
        y = self.targets[idx + self.seq_len]
        return torch.tensor(x, dtype=torch.float32), torch.tensor(y, dtype=torch.float32)
