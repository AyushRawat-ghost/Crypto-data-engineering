"""
ai_engine/inference/predictor.py
High-performance inference engine with automated in-memory model hot-reloading.
"""
import os
import json
import torch
import numpy as np
from typing import Dict, Any, Optional
from ai_engine.config.ai_settings import ai_settings
from ai_engine.models.lstm_volatility import BiLSTMAttentionVolatility
from ai_engine.features.feature_pipeline import DEFAULT_FEATURES


class CryptoPredictor:
    """
    Inference server engine.
    Monitors model_manifest.json and hot-reloads champion weights in RAM without server downtime.
    """
    def __init__(self, manifest_path: Optional[Any] = None):
        self.device = torch.device(ai_settings.device if torch.cuda.is_available() else "cpu")
        self.manifest_path = manifest_path or ai_settings.manifest_path
        self.model: Optional[BiLSTMAttentionVolatility] = None
        self.current_version: Optional[str] = None
        self.reload_if_updated()

    def reload_if_updated(self) -> bool:
        manifest_path = self.manifest_path
        if not os.path.exists(manifest_path):
            return False

        try:
            with open(manifest_path, "r") as f:
                manifest = json.load(f)
        except Exception:
            return False

        target_version = manifest.get("version")
        target_path = manifest.get("active_champion_path")

        if target_version != self.current_version and target_path and os.path.exists(target_path):
            new_model = BiLSTMAttentionVolatility(input_dim=len(DEFAULT_FEATURES)).to(self.device)
            new_model.load_state_dict(torch.load(target_path, map_location=self.device))
            new_model.eval()
            self.model = new_model
            self.current_version = target_version
            print(f"[PREDICTOR] In-memory hot-swap successful: active champion {self.current_version}")
            return True
        return False

    def predict_volatility(self, sequence: np.ndarray) -> float:
        """
        Input: sequence of shape [seq_len, num_features]
        Output: predicted next-interval realized volatility
        """
        self.reload_if_updated()
        if self.model is None:
            raise RuntimeError("Model has not been initialized or no champion checkpoint exists.")

        arr = np.asarray(sequence, dtype=np.float32)
        if arr.ndim == 2:
            arr = np.expand_dims(arr, axis=0) # [1, seq_len, num_features]

        tensor_in = torch.tensor(arr, dtype=torch.float32).to(self.device)
        with torch.no_grad():
            pred = self.model(tensor_in).item()
        return round(float(pred), 6)
