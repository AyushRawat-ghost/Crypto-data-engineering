"""
ai_engine/inference/batch_inference.py
Scheduled batch scoring across the latest Gold feature bars.
"""
import duckdb
import numpy as np
import pandas as pd
from ai_engine.config.ai_settings import ai_settings
from ai_engine.features.gold_feature_loader import GoldFeatureLoader
from ai_engine.features.normalizers import add_cyclical_time_features
from ai_engine.features.feature_pipeline import DEFAULT_FEATURES
from ai_engine.inference.predictor import CryptoPredictor


def run_batch_scoring(symbol: str = "SOLUSDT", lookback: int = 500) -> pd.DataFrame:
    print(f"=== Running Batch Inference for {symbol} ===")
    loader = GoldFeatureLoader()
    raw_df = loader.load_features(symbol=symbol, limit=lookback)
    df = add_cyclical_time_features(raw_df)

    predictor = CryptoPredictor()
    if predictor.model is None:
        raise RuntimeError("No active model checkpoint found for batch scoring.")

    features = df[DEFAULT_FEATURES].values.astype(np.float32)
    seq_len = ai_settings.sequence_length

    predictions = []
    timestamps = []

    for i in range(len(features) - seq_len):
        seq = features[i : i + seq_len]
        pred_vol = predictor.predict_volatility(seq)
        predictions.append(pred_vol)
        timestamps.append(df["bucket_time"].iloc[i + seq_len])

    result_df = pd.DataFrame({
        "bucket_5m": timestamps,
        "symbol": symbol,
        "predicted_volatility": predictions,
        "model_version": predictor.current_version
    })

    print(f"Batch scoring complete: {len(result_df)} forecasts generated.")
    return result_df

if __name__ == "__main__":
    run_batch_scoring()
