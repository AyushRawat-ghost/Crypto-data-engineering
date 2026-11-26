"""
ai_engine/evaluation/backtester.py
Quant backtester verifying Sharpe ratio, max drawdown, and slippage-adjusted PnL.
"""
import numpy as np
import pandas as pd
from typing import Dict

class CryptoStrategyBacktester:
    """
    Simulates execution with taker fee (e.g. 4 bps) and market slippage (e.g. 2 bps).
    Computes annualized Sharpe Ratio, Maximum Drawdown, and cumulative PnL.
    """
    def __init__(self, taker_fee_bps: float = 4.0, slippage_bps: float = 2.0):
        self.cost_per_trade = (taker_fee_bps + slippage_bps) / 10000.0

    def backtest(self, returns: np.ndarray, signals: np.ndarray) -> Dict[str, float]:
        """
        Signals: -1 (Short), 0 (Flat), 1 (Long)
        Returns: 1D array of single-bar price returns
        """
        returns = np.asarray(returns, dtype=np.float64)
        signals = np.asarray(signals, dtype=np.float64)

        # Shift signals by 1 bar to prevent lookahead bias
        traded_signals = np.roll(signals, 1)
        traded_signals[0] = 0.0

        # Position transitions incur fee + slippage
        position_changes = np.abs(np.diff(traded_signals, prepend=0.0))
        trade_costs = position_changes * self.cost_per_trade

        # Net strategy returns
        net_returns = (traded_signals * returns) - trade_costs

        # Annualized Sharpe (288 bars/day * 365 days = 105,120 bars/year)
        mean_ret = np.mean(net_returns)
        std_ret = np.std(net_returns) + 1e-8
        annualized_factor = np.sqrt(105120.0)
        sharpe_ratio = float((mean_ret / std_ret) * annualized_factor)

        # Drawdown calculation
        cumulative_pnl = np.cumsum(net_returns)
        running_max = np.maximum.accumulate(cumulative_pnl)
        drawdowns = cumulative_pnl - running_max
        max_drawdown = float(np.min(drawdowns)) if len(drawdowns) > 0 else 0.0

        # Win rate
        winning_trades = np.sum(net_returns > 0)
        active_trades = np.sum(traded_signals != 0) + 1e-8
        win_rate = float(winning_trades / active_trades)

        return {
            "sharpe_ratio": round(sharpe_ratio, 3),
            "max_drawdown": round(max_drawdown, 4),
            "win_rate": round(win_rate, 4),
            "total_pnl": round(float(cumulative_pnl[-1]), 4) if len(cumulative_pnl) > 0 else 0.0
        }
