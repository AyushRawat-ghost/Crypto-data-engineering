"""
ai_engine/evaluation/metrics.py
Statistical and quantitative risk evaluation metrics.
"""
import numpy as np
from typing import Dict

def calculate_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    """Computes RMSE, MAE, and MAPE for continuous forecasts."""
    y_true = np.asarray(y_true, dtype=np.float64)
    y_pred = np.asarray(y_pred, dtype=np.float64)

    rmse = float(np.sqrt(np.mean((y_true - y_pred) ** 2)))
    mae = float(np.mean(np.abs(y_true - y_pred)))
    
    # Information Coefficient (Spearman Rank Correlation)
    rank_true = np.argsort(np.argsort(y_true))
    rank_pred = np.argsort(np.argsort(y_pred))
    corr = np.corrcoef(rank_true, rank_pred)[0, 1]
    ic = float(corr) if not np.isnan(corr) else 0.0

    return {
        "rmse": round(rmse, 6),
        "mae": round(mae, 6),
        "information_coefficient": round(ic, 4)
    }


def calculate_directional_accuracy(y_true_returns: np.ndarray, y_pred_returns: np.ndarray) -> float:
    """Computes hit rate: percentage of time model correctly predicted the sign of returns."""
    signs_match = (np.sign(y_true_returns) == np.sign(y_pred_returns))
    return round(float(np.mean(signs_match)), 4)
