"""
tests/unit/test_ai_models.py
Unit tests for BiLSTM Temporal Attention architecture, Asymmetric Volatility Loss,
and XGBoost Direction Classifier.
"""
import pytest
import torch
import numpy as np
from ai_engine.models.lstm_volatility import BiLSTMAttentionVolatility, TemporalAttention
from ai_engine.models.loss_functions import AsymmetricVolatilityLoss, SharpePenalizedLoss
from ai_engine.models.xgboost_direction import XGBoostMicrostructureModel


class TestBiLSTMArchitecture:
    def test_temporal_attention(self):
        batch_size = 8
        seq_len = 60
        hidden_dim = 64
        attention = TemporalAttention(hidden_dim=hidden_dim)
        
        dummy_lstm_out = torch.randn(batch_size, seq_len, hidden_dim)
        context = attention(dummy_lstm_out)
        
        assert context.shape == (batch_size, hidden_dim)

    def test_bilstm_forward_pass_and_non_negativity(self):
        batch_size = 4
        seq_len = 30
        input_dim = 16
        hidden_dim = 32
        
        model = BiLSTMAttentionVolatility(
            input_dim=input_dim,
            hidden_dim=hidden_dim,
            num_layers=1,
            dropout=0.0
        )
        
        dummy_input = torch.randn(batch_size, seq_len, input_dim)
        output = model(dummy_input)
        
        assert output.shape == (batch_size,)
        # Output should be strictly non-negative due to Softplus activation
        assert torch.all(output >= 0.0)


class TestLossFunctions:
    def test_asymmetric_volatility_loss_penalizes_underprediction(self):
        criterion = AsymmetricVolatilityLoss(alpha=2.0)
        
        # True volatility = 1.0
        y_true = torch.tensor([[1.0]])
        
        # Underprediction (predicted 0.5, error = -0.5)
        y_pred_under = torch.tensor([[0.5]])
        loss_under = criterion(y_pred_under, y_true).item()
        
        # Overprediction (predicted 1.5, error = +0.5)
        y_pred_over = torch.tensor([[1.5]])
        loss_over = criterion(y_pred_over, y_true).item()
        
        # Underprediction should have alpha * overprediction loss
        assert np.isclose(loss_under, 2.0 * loss_over)

    def test_sharpe_penalized_loss(self):
        criterion = SharpePenalizedLoss(sharpe_weight=0.1)
        y_true = torch.tensor([0.02, -0.01, 0.03])
        y_pred = torch.tensor([0.02, -0.01, 0.03])
        returns = torch.tensor([0.02, -0.01, 0.03])
        
        loss = criterion(y_pred, y_true, returns)
        assert isinstance(loss, torch.Tensor)
        assert not torch.isnan(loss)


class TestXGBoostClassifier:
    def test_fit_and_predict(self, tmp_path):
        import pandas as pd
        X = pd.DataFrame(np.random.randn(100, 10).astype(np.float32), columns=[f"f_{i}" for i in range(10)])
        y = pd.Series(np.random.choice([0, 1, 2], size=100))
        
        predictor = XGBoostMicrostructureModel(params={
            "n_estimators": 10,
            "max_depth": 3,
            "objective": "multi:softprob",
            "num_class": 3,
            "eval_metric": "mlogloss",
            "tree_method": "hist"
        })
        predictor.train(X.iloc[:80], y.iloc[:80], X.iloc[80:], y.iloc[80:])
        
        preds = predictor.predict_direction(X.iloc[:10])
        assert preds.shape == (10,)
        assert set(preds).issubset({0, 1, 2})
        
        proba = predictor.predict_probabilities(X.iloc[:10])
        assert proba.shape == (10, 3)
        assert np.allclose(np.sum(proba, axis=1), 1.0, atol=1e-5)
