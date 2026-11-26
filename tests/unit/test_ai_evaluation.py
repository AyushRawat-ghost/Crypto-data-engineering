"""
tests/unit/test_ai_evaluation.py
Unit tests for regression metrics, directional accuracy, Sharpe ratio, and Drawdown calculations.
"""
import pytest
import numpy as np
import pandas as pd
from ai_engine.evaluation.metrics import calculate_regression_metrics, calculate_directional_accuracy
from ai_engine.evaluation.backtester import CryptoStrategyBacktester


class TestMetrics:
    def test_calculate_regression_metrics(self):
        y_true = np.array([1.0, 2.0, 3.0, 4.0, 5.0])
        y_pred = np.array([1.1, 1.9, 3.1, 3.9, 5.2])
        
        res = calculate_regression_metrics(y_true, y_pred)
        assert "rmse" in res
        assert "mae" in res
        assert "information_coefficient" in res
        assert res["rmse"] > 0
        assert res["mae"] > 0
        assert res["information_coefficient"] > 0.9

    def test_calculate_directional_accuracy(self):
        true_returns = np.array([0.05, -0.02, 0.03, -0.01])
        pred_returns = np.array([0.01, -0.04, -0.02, -0.05])
        acc = calculate_directional_accuracy(true_returns, pred_returns)
        assert acc == 0.75


class TestBacktester:
    def test_backtest_strategy(self):
        np.random.seed(42)
        n = 100
        returns = np.random.normal(0.001, 0.002, n)
        # Signals: -1 (Short), 0 (Flat), 1 (Long)
        signals = np.random.choice([-1.0, 0.0, 1.0], size=n)
        
        backtester = CryptoStrategyBacktester(taker_fee_bps=4.0, slippage_bps=2.0)
        res = backtester.backtest(returns, signals)
        
        assert "sharpe_ratio" in res
        assert "max_drawdown" in res
        assert "win_rate" in res
        assert "total_pnl" in res
        assert isinstance(res["sharpe_ratio"], float)
        assert isinstance(res["max_drawdown"], float)

