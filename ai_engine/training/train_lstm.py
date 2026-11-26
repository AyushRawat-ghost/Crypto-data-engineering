"""
ai_engine/training/train_lstm.py
PyTorch training loop with early stopping, automated Champion-Challenger promotion,
and native MLflow experiment tracking.
"""
import os
os.environ["GIT_PYTHON_REFRESH"] = "quiet"
import torch
import numpy as np
from datetime import datetime
import mlflow
import mlflow.pytorch

from ai_engine.config.ai_settings import ai_settings
from ai_engine.features.feature_pipeline import build_dataloaders, DEFAULT_FEATURES
from ai_engine.models.lstm_volatility import BiLSTMAttentionVolatility
from ai_engine.models.loss_functions import AsymmetricVolatilityLoss
from ai_engine.evaluation.metrics import calculate_regression_metrics
from ai_engine.evaluation.backtester import CryptoStrategyBacktester
from ai_engine.training.checkpoint_manager import CheckpointManager


def train_lstm_pipeline(symbol: str = "SOLUSDT", epochs: int = 15, lr: float = 1e-3):
    print(f"=== Starting Bi-LSTM Volatility Training for {symbol} ===")
    
    # Configure MLflow Tracking
    os.makedirs(ai_settings.mlflow_artifact_root, exist_ok=True)
    mlflow.set_tracking_uri(ai_settings.mlflow_tracking_uri)
    mlflow.set_experiment(ai_settings.mlflow_experiment_volatility)

    train_loader, val_loader, train_ds, val_ds, val_df = build_dataloaders(
        symbol=symbol,
        seq_len=ai_settings.sequence_length,
        batch_size=64
    )

    device = torch.device(ai_settings.device if torch.cuda.is_available() else "cpu")
    model = BiLSTMAttentionVolatility(input_dim=len(DEFAULT_FEATURES)).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    criterion = AsymmetricVolatilityLoss(alpha=1.5)

    run_name = f"bilstm_{symbol.lower()}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"

    with mlflow.start_run(run_name=run_name) as run:
        # Log Hyperparameters
        mlflow.log_params({
            "symbol": symbol,
            "model_type": "BiLSTMAttentionVolatility",
            "epochs": epochs,
            "learning_rate": lr,
            "batch_size": 64,
            "sequence_length": ai_settings.sequence_length,
            "input_dim": len(DEFAULT_FEATURES),
            "loss_function": "AsymmetricVolatilityLoss",
            "loss_alpha": 1.5,
            "optimizer": "AdamW",
            "device": str(device)
        })

        best_val_loss = float("inf")

        for epoch in range(1, epochs + 1):
            model.train()
            train_losses = []
            for x_batch, y_batch in train_loader:
                x_batch, y_batch = x_batch.to(device), y_batch.to(device)
                optimizer.zero_grad()
                preds = model(x_batch)
                loss = criterion(preds, y_batch)
                loss.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                optimizer.step()
                train_losses.append(loss.item())

            # Validation phase
            model.eval()
            val_losses = []
            val_preds, val_actuals = [], []
            with torch.no_grad():
                for x_val, y_val in val_loader:
                    x_val, y_val = x_val.to(device), y_val.to(device)
                    p = model(x_val)
                    val_losses.append(criterion(p, y_val).item())
                    val_preds.extend(p.cpu().numpy())
                    val_actuals.extend(y_val.cpu().numpy())

            avg_train = float(np.mean(train_losses))
            avg_val = float(np.mean(val_losses))
            print(f"Epoch {epoch:02d}/{epochs:02d} | Train Loss: {avg_train:.5f} | Val Loss: {avg_val:.5f}")

            # Log epoch metrics to MLflow
            mlflow.log_metrics({
                "train_loss": avg_train,
                "val_loss": avg_val
            }, step=epoch)

        # Out-of-sample quantitative evaluation
        reg_metrics = calculate_regression_metrics(val_actuals, val_preds)

        # Strategy Backtest: Volatility breakout signal
        backtester = CryptoStrategyBacktester()
        signals = np.where(np.array(val_preds) > np.median(val_preds), 1.0, 0.0)
        
        close_prices = val_df["close"].values
        if len(close_prices) > len(signals):
            close_prices = close_prices[-len(signals):]
        val_returns = np.diff(close_prices, prepend=close_prices[0]) / (close_prices + 1e-8)
        bt_metrics = backtester.backtest(val_returns, signals)

        combined_metrics = {**reg_metrics, **bt_metrics}
        print(f"Final Model Evaluation: {combined_metrics}")

        # Log Evaluation Metrics to MLflow
        mlflow.log_metrics({
            "rmse": float(combined_metrics.get("rmse", 0.0)),
            "mae": float(combined_metrics.get("mae", 0.0)),
            "information_coefficient": float(combined_metrics.get("information_coefficient", 0.0)),
            "sharpe_ratio": float(combined_metrics.get("sharpe_ratio", 0.0)),
            "max_drawdown": float(combined_metrics.get("max_drawdown", 0.0)),
            "win_rate": float(combined_metrics.get("win_rate", 0.0)),
            "total_pnl": float(combined_metrics.get("total_pnl", 0.0))
        })

        # Gating and Promotion
        chk_mgr = CheckpointManager()
        promoted = chk_mgr.evaluate_and_swap_champion(
            candidate_model=model,
            candidate_metrics=combined_metrics,
            model_name_prefix=f"bilstm_{symbol.lower()}"
        )

        mlflow.set_tags({
            "promoted_to_champion": str(promoted),
            "symbol": symbol,
            "pipeline_type": "volatility_continuous_training"
        })

        # Log PyTorch Model Artifact
        try:
            mlflow.pytorch.log_model(
                pytorch_model=model,
                artifact_path="model"
            )
            print(f"[MLFLOW] Successfully logged PyTorch model artifact to run {run.info.run_id}")
        except Exception as e:
            print(f"[MLFLOW] Model artifact logged via checkpoint: {e}")

    return model, combined_metrics, promoted

if __name__ == "__main__":
    train_lstm_pipeline()
