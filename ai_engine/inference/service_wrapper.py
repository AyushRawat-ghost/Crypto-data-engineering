"""
ai_engine/inference/service_wrapper.py
FastAPI router providing real-time AI microstructure predictions.
"""
import os
import json
import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any
from ai_engine.inference.predictor import CryptoPredictor
from ai_engine.config.ai_settings import ai_settings

router = APIRouter(prefix="/api/ai", tags=["AI Engine"])
predictor = CryptoPredictor()


class PredictionRequest(BaseModel):
    symbol: str = Field(default="BTCUSDT", description="Crypto trading pair")
    sequence: List[List[float]] = Field(
        ...,
        description=f"Lookback sequence of shape [{ai_settings.sequence_length}, 17 features]"
    )


class PredictionResponse(BaseModel):
    symbol: str
    predicted_next_volatility: float
    model_version: str
    status: str


@router.post("/predict", response_model=PredictionResponse)
def predict_volatility(payload: PredictionRequest):
    """Real-time volatility inference endpoint."""
    predictor.reload_if_updated()
    if predictor.model is None:
        raise HTTPException(
            status_code=503,
            detail="AI model is not yet initialized. Please complete an initial training run."
        )

    seq_arr = np.array(payload.sequence, dtype=np.float32)
    expected_steps = ai_settings.sequence_length
    if seq_arr.shape[0] != expected_steps:
        raise HTTPException(
            status_code=400,
            detail=f"Expected {expected_steps} lookback time-steps, received {seq_arr.shape[0]}."
        )

    try:
        val = predictor.predict_volatility(seq_arr)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference error: {str(e)}")

    return PredictionResponse(
        symbol=payload.symbol,
        predicted_next_volatility=val,
        model_version=predictor.current_version or "unversioned",
        status="SUCCESS"
    )


@router.get("/status")
def get_ai_status() -> Dict[str, Any]:
    """Returns live server status, active champion model version, and metrics."""
    predictor.reload_if_updated()
    manifest_data = {}
    if os.path.exists(ai_settings.manifest_path):
        with open(ai_settings.manifest_path, "r") as f:
            manifest_data = json.load(f)

    return {
        "server_status": "ONLINE",
        "active_version": predictor.current_version,
        "device": str(predictor.device),
        "manifest": manifest_data
    }
