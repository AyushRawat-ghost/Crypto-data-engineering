"""
tests/unit/test_ai_features.py
Unit tests for AI feature normalizers, temporal encodings, and PyTorch dataset sliding windows.
"""
import pytest
import numpy as np
import pandas as pd
import torch
from ai_engine.features.normalizers import RollingZScoreScaler, add_cyclical_time_features
from ai_engine.features.crypto_dataset import CryptoTimeSeriesDataset


class TestRollingZScoreScaler:
    def test_fit_and_transform(self):
        scaler = RollingZScoreScaler()
        data = np.array([[10.0, 100.0], [20.0, 200.0], [30.0, 300.0]], dtype=np.float32)
        
        scaler.fit(data)
        transformed = scaler.transform(data)
        
        assert transformed.shape == (3, 2)
        # Mean should be close to 0, std close to 1
        assert np.allclose(np.mean(transformed, axis=0), [0.0, 0.0], atol=1e-5)
        assert np.allclose(np.std(transformed, axis=0), [1.0, 1.0], atol=1e-5)

    def test_unfitted_transform_raises(self):
        scaler = RollingZScoreScaler()
        with pytest.raises(ValueError, match="Scaler has not been fitted"):
            scaler.transform(np.array([[1.0, 2.0]]))

    def test_fit_transform(self):
        scaler = RollingZScoreScaler()
        data = np.array([[5.0], [15.0], [25.0]], dtype=np.float32)
        transformed = scaler.fit_transform(data)
        assert transformed.shape == (3, 1)
        assert np.isclose(np.mean(transformed), 0.0, atol=1e-5)


class TestCyclicalTimeFeatures:
    def test_cyclical_encoding_bounds(self):
        dates = pd.date_range("2026-01-01 00:00:00", periods=288, freq="5min")
        df = pd.DataFrame({"bucket_time": dates, "val": np.random.randn(288)})
        
        encoded = add_cyclical_time_features(df, timestamp_col="bucket_time")
        
        for col in ["sin_time", "cos_time", "sin_day", "cos_day"]:
            assert col in encoded.columns
            assert np.all(encoded[col] >= -1.0)
            assert np.all(encoded[col] <= 1.0)
            
        # Check trigonometric identity: sin^2 + cos^2 = 1
        time_ident = encoded["sin_time"]**2 + encoded["cos_time"]**2
        assert np.allclose(time_ident, 1.0, atol=1e-5)


class TestCryptoTimeSeriesDataset:
    def test_dataset_windowing(self):
        n_rows = 100
        seq_len = 20
        df = pd.DataFrame({
            "feature_1": np.arange(n_rows, dtype=np.float32),
            "feature_2": np.arange(n_rows, dtype=np.float32) * 2,
            "target_volatility": np.arange(n_rows, dtype=np.float32) * 0.1
        })
        
        feature_cols = ["feature_1", "feature_2"]
        dataset = CryptoTimeSeriesDataset(
            df=df,
            feature_cols=feature_cols,
            seq_len=seq_len,
            target_col="target_volatility",
            is_train=True
        )
        
        expected_len = n_rows - seq_len
        assert len(dataset) == expected_len
        
        x_sample, y_sample = dataset[0]
        assert isinstance(x_sample, torch.Tensor)
        assert isinstance(y_sample, torch.Tensor)
        assert x_sample.shape == (seq_len, len(feature_cols))
        assert y_sample.ndim == 0  # scalar target
