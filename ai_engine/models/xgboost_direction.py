"""
ai_engine/models/xgboost_direction.py
XGBoost Microstructure Classifier predicting trade flow pressure and price direction.
"""
import xgboost as xgb
import numpy as np
import pandas as pd
from typing import Dict, Any, Optional

class XGBoostMicrostructureModel:
    """
    Gradient-boosted decision tree classifying next-interval price returns:
    0: Down (< -0.05%)
    1: Neutral
    2: Up (> +0.05%)
    """
    def __init__(self, params: Optional[Dict[str, Any]] = None):
        self.params = params or {
            "n_estimators": 300,
            "max_depth": 6,
            "learning_rate": 0.03,
            "subsample": 0.8,
            "colsample_bytree": 0.8,
            "objective": "multi:softprob",
            "num_class": 3,
            "eval_metric": "mlogloss",
            "tree_method": "hist"
        }
        self.model = xgb.XGBClassifier(**self.params)

    def train(self, X_train: pd.DataFrame, y_train: pd.Series, X_val: pd.DataFrame, y_val: pd.Series):
        self.model.fit(
            X_train, y_train,
            eval_set=[(X_val, y_val)],
            verbose=False
        )

    def predict_probabilities(self, X: pd.DataFrame) -> np.ndarray:
        return self.model.predict_proba(X)

    def predict_direction(self, X: pd.DataFrame) -> np.ndarray:
        return self.model.predict(X)
