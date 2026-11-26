"""
tests/unit/test_ai_checkpoint_gating.py
Unit tests for the Champion vs. Challenger model gating, promotion criteria, and manifest persistence.
"""
import pytest
import json
import torch
from ai_engine.training.checkpoint_manager import CheckpointManager
from ai_engine.models.lstm_volatility import BiLSTMAttentionVolatility


class TestCheckpointManagerGating:
    @pytest.fixture
    def test_dirs(self, tmp_path):
        checkpoint_dir = tmp_path / "checkpoints"
        manifest_path = tmp_path / "model_manifest.json"
        return checkpoint_dir, manifest_path

    def test_first_candidate_promoted_as_baseline(self, test_dirs):
        checkpoint_dir, manifest_path = test_dirs
        manager = CheckpointManager(checkpoint_dir=checkpoint_dir, manifest_path=manifest_path)
        
        dummy_model = BiLSTMAttentionVolatility(input_dim=16)
        candidate_metrics = {"sharpe_ratio": 0.85, "rmse": 0.045}
        
        promoted = manager.evaluate_and_swap_champion(
            candidate_model=dummy_model,
            candidate_metrics=candidate_metrics,
            model_name_prefix="test_bilstm"
        )
        
        assert promoted is True
        assert manifest_path.exists()
        
        manifest = manager.load_manifest()
        assert manifest["active_champion_path"] is not None
        assert manifest["champion_metrics"]["sharpe_ratio"] == 0.85

    def test_challenger_rejected_when_sharpe_delta_too_low(self, test_dirs):
        checkpoint_dir, manifest_path = test_dirs
        manager = CheckpointManager(checkpoint_dir=checkpoint_dir, manifest_path=manifest_path)
        
        # Initialize Champion with Sharpe 1.50
        manifest_data = {
            "active_champion_path": str(checkpoint_dir / "champion.pt"),
            "version": "v1",
            "updated_at": "2026-01-01T00:00:00",
            "champion_metrics": {"sharpe_ratio": 1.50, "rmse": 0.040}
        }
        manager.save_manifest(manifest_data)
        
        dummy_model = BiLSTMAttentionVolatility(input_dim=16)
        # Challenger has Sharpe 1.52 (only +0.02 improvement, min delta is 0.05)
        challenger_metrics = {"sharpe_ratio": 1.52, "rmse": 0.039}
        
        promoted = manager.evaluate_and_swap_champion(
            candidate_model=dummy_model,
            candidate_metrics=challenger_metrics,
            model_name_prefix="test_bilstm"
        )
        
        assert promoted is False
        manifest_after = manager.load_manifest()
        assert manifest_after["version"] == "v1"

    def test_challenger_promoted_when_outperforming(self, test_dirs):
        checkpoint_dir, manifest_path = test_dirs
        manager = CheckpointManager(checkpoint_dir=checkpoint_dir, manifest_path=manifest_path)
        
        # Initialize Champion with Sharpe 1.25
        manifest_data = {
            "active_champion_path": str(checkpoint_dir / "champion.pt"),
            "version": "v1",
            "updated_at": "2026-01-01T00:00:00",
            "champion_metrics": {"sharpe_ratio": 1.25, "rmse": 0.040}
        }
        manager.save_manifest(manifest_data)
        
        dummy_model = BiLSTMAttentionVolatility(input_dim=16)
        # Challenger has Sharpe 1.60 (> 1.25 + 0.05 and > 1.20)
        challenger_metrics = {"sharpe_ratio": 1.60, "rmse": 0.035}
        
        promoted = manager.evaluate_and_swap_champion(
            candidate_model=dummy_model,
            candidate_metrics=challenger_metrics,
            model_name_prefix="test_bilstm"
        )
        
        assert promoted is True
        manifest_after = manager.load_manifest()
        assert manifest_after["champion_metrics"]["sharpe_ratio"] == 1.60
        assert manifest_after["version"] != "v1"
