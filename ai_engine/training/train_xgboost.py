"""
ai_engine/training/train_xgboost.py
XGBoost training pipeline with MLflow tracking and directional accuracy evaluation.
"""
import os
os.environ["GIT_PYTHON_REFRESH"] = "quiet"
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
import mlflow
import mlflow.xgboost

from ai_engine.config.ai_settings import ai_settings
from ai_engine.features.gold_feature_loader import GoldFeatureLoader
from ai_engine.features.normalizers import add_cyclical_time_features
from ai_engine.features.feature_pipeline import DEFAULT_FEATURES
from ai_engine.models.xgboost_direction import XGBoostMicrostructureModel
from ai_engine.evaluation.metrics import calculate_directional_accuracy


def train_xgboost_pipeline(symbol: str = "SOLUSDT", val_split: float = 0.20):
    print(f"=== Starting XGBoost Direction Training for {symbol} ===")
    
    # Configure MLflow Tracking
    os.makedirs(ai_settings.mlflow_artifact_root, exist_ok=True)
    mlflow.set_tracking_uri(ai_settings.mlflow_tracking_uri)
    mlflow.set_experiment(ai_settings.mlflow_experiment_direction)

    loader = GoldFeatureLoader()
    raw_df = loader.load_features(symbol=symbol)
    df = add_cyclical_time_features(raw_df)

    split_idx = int(len(df) * (1.0 - val_split))
    train_df = df.iloc[:split_idx]
    val_df = df.iloc[split_idx:]

    X_train, y_train = train_df[DEFAULT_FEATURES], train_df["target_direction"]
    X_val, y_val = val_df[DEFAULT_FEATURES], val_df["target_direction"]

    run_name = f"xgboost_{symbol.lower()}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"

    with mlflow.start_run(run_name=run_name) as run:
        mlflow.log_params({
            "symbol": symbol,
            "model_type": "XGBoostMicrostructureClassifier",
            "val_split": val_split,
            "train_samples": len(train_df),
            "val_samples": len(val_df),
            "features_count": len(DEFAULT_FEATURES)
        })

        model = XGBoostMicrostructureModel()
        model.train(X_train, y_train, X_val, y_val)

        val_preds = model.predict_direction(X_val)
        accuracy = float(np.mean(val_preds == y_val.values))
        print(f"XGBoost Validation Directional Accuracy: {accuracy * 100:.2f}%")

        mlflow.log_metrics({
            "directional_accuracy": accuracy,
            "train_samples": float(len(train_df)),
            "val_samples": float(len(val_df))
        })

        # Serialize weights to registry
        version = datetime.utcnow().strftime("v%Y%m%d_%H%M%S")
        save_path = ai_settings.checkpoint_dir / f"xgboost_direction_{symbol.lower()}_{version}.joblib"
        joblib.dump(model.model, str(save_path))
        print(f"[XGBOOST] Saved model weights to {save_path}")

        mlflow.set_tags({
            "symbol": symbol,
            "version": version,
            "checkpoint_path": str(save_path),
            "pipeline_type": "direction_classification"
        })

        try:
            mlflow.xgboost.log_model(
                xgb_model=model.model,
                artifact_path="model"
            )
            print(f"[MLFLOW] Successfully logged XGBoost model artifact to run {run.info.run_id}")
        except Exception as e:
            print(f"[MLFLOW] XGBoost artifact saved via joblib: {e}")

    return model, accuracy

if __name__ == "__main__":
    train_xgboost_pipeline()
