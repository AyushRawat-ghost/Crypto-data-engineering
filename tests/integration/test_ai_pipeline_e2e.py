"""
tests/integration/test_ai_pipeline_e2e.py
End-to-end integration tests:
1. Feature processing & sequence windowing
2. Deep BiLSTM model training loop
3. Checkpoint promotion gating
4. In-memory hot-swapping in ProductionPredictor
"""
import pytest
import numpy as np
import pandas as pd
import torch
from ai_engine.features.normalizers import add_cyclical_time_features
from ai_engine.features.crypto_dataset import CryptoTimeSeriesDataset
from ai_engine.features.feature_pipeline import DEFAULT_FEATURES, split_train_val_test
from ai_engine.models.lstm_volatility import BiLSTMAttentionVolatility
from ai_engine.models.loss_functions import AsymmetricVolatilityLoss
from ai_engine.training.checkpoint_manager import CheckpointManager
from ai_engine.inference.predictor import CryptoPredictor


class TestEndToEndAIPipeline:
    @pytest.fixture
    def synthetic_feature_df(self):
        """Generates realistic 5-minute microstructure synthetic bars."""
        np.random.seed(42)
        n_bars = 200
        dates = pd.date_range("2026-01-01 00:00:00", periods=n_bars, freq="5min")
        
        df = pd.DataFrame({
            "bucket_time": dates,
            "symbol": ["SOLUSDT"] * n_bars,
            "open": 100.0 + np.cumsum(np.random.normal(0, 0.5, n_bars)),
            "high": 101.0 + np.cumsum(np.random.normal(0, 0.5, n_bars)),
            "low": 99.0 + np.cumsum(np.random.normal(0, 0.5, n_bars)),
            "close": 100.2 + np.cumsum(np.random.normal(0, 0.5, n_bars)),
            "volume": np.random.uniform(500, 2000, n_bars),
            "log_return_5m": np.random.normal(0, 0.002, n_bars),
            "log_return_15m": np.random.normal(0, 0.004, n_bars),
            "vwap_spread_bps": np.random.normal(0, 5, n_bars),
            "buy_ratio": np.random.uniform(0.3, 0.7, n_bars),
            "high_low_spread_bps": np.random.uniform(10, 50, n_bars),
            "sma_1h": 100.0 + np.random.normal(0, 0.2, n_bars),
            "rolling_volatility_1h": np.random.uniform(0.01, 0.05, n_bars),
            "target_volatility": np.random.uniform(0.01, 0.06, n_bars),
            "target_direction": np.random.choice([0, 1, 2], n_bars)
        })
        return add_cyclical_time_features(df, "bucket_time")

    def test_pipeline_train_gate_and_hotswap(self, tmp_path, synthetic_feature_df):
        checkpoint_dir = tmp_path / "checkpoints"
        manifest_path = tmp_path / "manifest.json"
        
        # 1. Feature pipeline & dataset
        train_df, val_df, _ = split_train_val_test(synthetic_feature_df, train_ratio=0.7, val_ratio=0.3)
        train_ds = CryptoTimeSeriesDataset(train_df, DEFAULT_FEATURES, seq_len=30, is_train=True)
        assert len(train_ds) > 0
        
        # 2. Mini-train loop (2 epochs)
        model = BiLSTMAttentionVolatility(input_dim=len(DEFAULT_FEATURES))
        criterion = AsymmetricVolatilityLoss(alpha=1.5)
        optimizer = torch.optim.Adam(model.parameters(), lr=0.01)
        
        loader = torch.utils.data.DataLoader(train_ds, batch_size=16, shuffle=True)
        model.train()
        for epoch in range(2):
            for X_b, y_b in loader:
                optimizer.zero_grad()
                pred = model(X_b).squeeze(-1)
                loss = criterion(pred, y_b)
                loss.backward()
                optimizer.step()
                
        # 3. Checkpoint promotion
        manager = CheckpointManager(checkpoint_dir=checkpoint_dir, manifest_path=manifest_path)
        metrics = {"sharpe_ratio": 1.45, "rmse": 0.012}
        promoted = manager.evaluate_and_swap_champion(
            candidate_model=model,
            candidate_metrics=metrics,
            model_name_prefix="e2e_model"
        )
        assert promoted is True
        
        # 4. Predictor hot-swapping
        predictor = CryptoPredictor(manifest_path=manifest_path)
        assert predictor.model is not None
        assert predictor.current_version is not None
        
        # Test inference produces valid non-negative volatility prediction
        sample_seq = np.random.randn(30, len(DEFAULT_FEATURES)).astype(np.float32)
        vol_pred = predictor.predict_volatility(sample_seq)
        assert isinstance(vol_pred, float)
        assert vol_pred >= 0.0
