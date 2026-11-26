"""
ai_engine/training/checkpoint_manager.py
Champion vs. Challenger registry manager and checkpoint serialization.
"""
import os
import json
import torch
from datetime import datetime
from typing import Dict, Any, Optional
from ai_engine.config.ai_settings import ai_settings

class CheckpointManager:
    def __init__(self, checkpoint_dir: Optional[Any] = None, manifest_path: Optional[Any] = None):
        from pathlib import Path
        self.checkpoint_dir = Path(checkpoint_dir) if checkpoint_dir else ai_settings.checkpoint_dir
        self.manifest_path = Path(manifest_path) if manifest_path else ai_settings.manifest_path
        os.makedirs(self.checkpoint_dir, exist_ok=True)
        os.makedirs(self.manifest_path.parent, exist_ok=True)

    def load_manifest(self) -> Dict[str, Any]:
        if not os.path.exists(self.manifest_path):
            return {
                "active_champion_path": None,
                "version": None,
                "updated_at": None,
                "champion_metrics": {}
            }
        with open(self.manifest_path, "r") as f:
            return json.load(f)

    def save_manifest(self, data: Dict[str, Any]):
        with open(self.manifest_path, "w") as f:
            json.dump(data, f, indent=2)

    def evaluate_and_swap_champion(
        self,
        candidate_model: torch.nn.Module,
        candidate_metrics: Dict[str, float],
        model_name_prefix: str = "bilstm_volatility"
    ) -> bool:
        """
        Evaluates candidate against active Champion.
        Promotes to Champion and hot-updates manifest if gating rules pass.
        """
        manifest = self.load_manifest()
        current_champion_metrics = manifest.get("champion_metrics", {}) or {}
        current_sharpe = current_champion_metrics.get("sharpe_ratio")
        if current_sharpe is None:
            current_sharpe = -999.0

        challenger_sharpe = candidate_metrics.get("sharpe_ratio")
        if challenger_sharpe is None:
            challenger_sharpe = -999.0

        sharpe_delta_min = ai_settings.champion_sharpe_improvement_min

        # Gate invariant: if no active champion, promote immediately as baseline.
        # Otherwise, must beat current champion by at least delta and have Sharpe > 1.20
        has_champion = manifest.get("active_champion_path") is not None
        if not has_champion:
            is_promoted = True
        else:
            is_promoted = (challenger_sharpe > (current_sharpe + sharpe_delta_min)) and (challenger_sharpe > 1.20)

        if is_promoted or manifest.get("active_champion_path") is None:
            version = datetime.utcnow().strftime("v%Y%m%d_%H%M%S")
            filename = f"{model_name_prefix}_{version}.pt"
            save_path = str(self.checkpoint_dir / filename)

            torch.save(candidate_model.state_dict(), save_path)

            manifest = {
                "active_champion_path": save_path,
                "version": version,
                "updated_at": datetime.utcnow().isoformat(),
                "champion_metrics": candidate_metrics
            }
            self.save_manifest(manifest)
            print(f"[CHECKPOINT] Promoted Challenger to Champion ({filename}) with Sharpe {challenger_sharpe:.3f}")
            return True
        else:
            print(f"[CHECKPOINT] Challenger rejected (Sharpe {challenger_sharpe:.3f} <= Champion {current_sharpe:.3f} + {sharpe_delta_min})")
            return False
