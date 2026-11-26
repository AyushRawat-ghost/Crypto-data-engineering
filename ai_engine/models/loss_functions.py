"""
ai_engine/models/loss_functions.py
Specialized quantitative loss functions for financial volatility and trading signals.
"""
import torch
import torch.nn as nn

class AsymmetricVolatilityLoss(nn.Module):
    """
    Asymmetric Mean Squared Error.
    Penalizes underpredicting volatility more heavily than overpredicting,
    protecting quantitative risk engines from catastrophic unexpected drawdowns.
    """
    def __init__(self, alpha: float = 1.5):
        super().__init__()
        self.alpha = alpha

    def forward(self, y_pred: torch.Tensor, y_true: torch.Tensor) -> torch.Tensor:
        diff = y_pred - y_true
        # If diff < 0 (underpredicted), scale penalty by alpha
        loss = torch.where(diff < 0, self.alpha * (diff ** 2), diff ** 2)
        return torch.mean(loss)


class SharpePenalizedLoss(nn.Module):
    """
    Loss function that optimizes both prediction accuracy and strategy Sharpe ratio.
    """
    def __init__(self, sharpe_weight: float = 0.1, eps: float = 1e-8):
        super().__init__()
        self.sharpe_weight = sharpe_weight
        self.eps = eps
        self.mse = nn.MSELoss()

    def forward(self, y_pred: torch.Tensor, y_true: torch.Tensor, returns: torch.Tensor) -> torch.Tensor:
        mse_loss = self.mse(y_pred, y_true)
        strategy_returns = torch.sign(y_pred) * returns
        mean_ret = torch.mean(strategy_returns)
        std_ret = torch.std(strategy_returns) + self.eps
        sharpe = mean_ret / std_ret
        return mse_loss - (self.sharpe_weight * sharpe)
