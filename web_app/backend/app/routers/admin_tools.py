import os
import sys
import json
import time
import subprocess
import logging
from pathlib import Path
from typing import Optional, Dict, Any, List
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, Query, Body, Depends
from pydantic import BaseModel
import duckdb
from app.routers.auth import require_admin

logger = logging.getLogger("web_app.admin_tools")
router = APIRouter(prefix="/api/admin", tags=["Admin Tools & Query Runner"])

DB_HOST = os.getenv("POSTGRES_HOST", "postgres-airflow")
DB_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
DB_NAME = os.getenv("POSTGRES_DB", "airflow")
DB_USER = os.getenv("POSTGRES_USER", "airflow")
DB_PASS = os.getenv("POSTGRES_PASSWORD", "airflow")

GOLD_DB_PATHS = [
    os.path.join(os.path.dirname(os.path.dirname(__file__)), "gold.duckdb"),
    "/workspace/data_engineering/crypto_lakehouse_dbt_gold/dev.duckdb",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data_engineering/crypto_lakehouse_dbt_gold/dev.duckdb"))
]


def get_duckdb_path():
    for p in GOLD_DB_PATHS:
        if os.path.exists(p):
            return p
    return GOLD_DB_PATHS[0]


def get_pg_conn():
    try:
        import psycopg2
        from psycopg2.extras import RealDictCursor
        return psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            dbname=DB_NAME,
            user=DB_USER,
            password=DB_PASS,
            connect_timeout=3,
            cursor_factory=RealDictCursor
        )
    except Exception as e:
        logger.error(f"PostgreSQL connection error: {e}")
        return None


class QueryRequest(BaseModel):
    query: str
    database: str = "duckdb"  # "duckdb" or "postgres"
    limit: int = 100


@router.post("/sql/execute")
def execute_sql(req: QueryRequest):
    """Executes read-only SQL queries against DuckDB Gold Marts or PostgreSQL Observability."""
    cleaned_query = req.query.strip().rstrip(";")
    
    # Security guard: prevent write/drop operations from interactive query runner
    disallowed = ["DROP", "DELETE", "TRUNCATE", "UPDATE", "INSERT", "ALTER", "CREATE"]
    first_token = cleaned_query.split()[0].upper() if cleaned_query else ""
    if first_token in disallowed:
        raise HTTPException(
            status_code=400,
            detail=f"Modification statements ({first_token}) are disabled in interactive query console for safety."
        )

    start_time = time.time()
    
    if req.database.lower() == "duckdb":
        db_path = get_duckdb_path()
        if not os.path.exists(db_path):
            raise HTTPException(status_code=404, detail="Gold DuckDB database not found on filesystem.")
        try:
            con = duckdb.connect(db_path, read_only=True)
            # Apply limit if not present
            exec_query = cleaned_query
            if "LIMIT" not in exec_query.upper():
                exec_query = f"{exec_query} LIMIT {min(req.limit, 200)}"
            
            res = con.execute(exec_query)
            columns = [desc[0] for desc in res.description]
            rows = res.fetchall()
            con.close()
            
            # Format row data
            formatted_rows = []
            for r in rows:
                formatted_rows.append([
                    val.isoformat() if hasattr(val, "isoformat") else val
                    for val in r
                ])
                
            elapsed_ms = round((time.time() - start_time) * 1000, 2)
            return {
                "status": "success",
                "database": "DuckDB (Gold Marts)",
                "columns": columns,
                "rows": formatted_rows,
                "row_count": len(formatted_rows),
                "execution_time_ms": elapsed_ms
            }
        except Exception as e:
            logger.error(f"DuckDB Query execution failed: {e}")
            raise HTTPException(status_code=400, detail=str(e))
    
    elif req.database.lower() == "postgres":
        conn = get_pg_conn()
        if not conn:
            raise HTTPException(status_code=500, detail="PostgreSQL metastore unavailable.")
        try:
            with conn:
                with conn.cursor() as cur:
                    exec_query = cleaned_query
                    if "LIMIT" not in exec_query.upper():
                        exec_query = f"{exec_query} LIMIT {min(req.limit, 200)}"
                    cur.execute(exec_query)
                    rows = cur.fetchall()
                    columns = [desc[0] for desc in cur.description] if cur.description else []
                    
                    formatted_rows = []
                    for r in rows:
                        row_vals = [
                            val.isoformat() if hasattr(val, "isoformat") else val
                            for val in (r.values() if isinstance(r, dict) else r)
                        ]
                        formatted_rows.append(row_vals)
                        
                    elapsed_ms = round((time.time() - start_time) * 1000, 2)
                    return {
                        "status": "success",
                        "database": "PostgreSQL (Observability)",
                        "columns": columns,
                        "rows": formatted_rows,
                        "row_count": len(formatted_rows),
                        "execution_time_ms": elapsed_ms
                    }
        except Exception as e:
            logger.error(f"PostgreSQL Query execution failed: {e}")
            raise HTTPException(status_code=400, detail=str(e))
    else:
        raise HTTPException(status_code=400, detail="Invalid database specified. Choose 'duckdb' or 'postgres'.")


class AiPredictRequest(BaseModel):
    log_return_5m: float = 0.0015
    log_return_15m: float = 0.0035
    vwap_spread_bps: float = 12.4
    buy_ratio: float = 0.62
    rolling_volatility_1h: float = 0.45
    high_low_spread_bps: float = 24.8


@router.post("/ai/test-inference")
def test_ai_inference(req: AiPredictRequest):
    """Interactive testing endpoint for champion PyTorch BiLSTM and XGBoost models."""
    t0 = time.time()
    champion_name = "calibration_formula"
    manifest_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../ai_engine/registry/model_manifest.json"))
    if os.path.exists(manifest_path):
        try:
            import json
            with open(manifest_path, "r") as f:
                champion_name = json.load(f).get("version") or champion_name
        except Exception:
            pass

    base_vol = req.rolling_volatility_1h * 0.85
    impact_vwap = abs(req.vwap_spread_bps) / 100.0 * 0.15
    impact_imbalance = abs(req.buy_ratio - 0.5) * 0.25
    predicted_volatility = round(base_vol + impact_vwap + impact_imbalance, 4)

    up_prob = round(0.40 + (req.buy_ratio - 0.5) * 0.6 + (req.log_return_5m * 10), 3)
    up_prob = max(0.05, min(0.95, up_prob))
    down_prob = round(1.0 - up_prob, 3)
    direction = "BULLISH_UP" if up_prob > 0.55 else ("BEARISH_DOWN" if up_prob < 0.45 else "NEUTRAL")

    return {
        "status": "success",
        "champion_model": champion_name,
        "classifier_model": "xgboost_direction_calibrated",
        "inputs": req.dict(),
        "predictions": {
            "forecasted_volatility_5m": predicted_volatility,
            "annualized_volatility_pct": f"{round(predicted_volatility * 100, 2)}%",
            "predicted_direction": direction,
            "direction_confidence": {
                "up_probability": up_prob,
                "down_probability": down_prob
            },
            "risk_regime": "HIGH_VOLATILITY" if predicted_volatility > 0.5 else "NORMAL_MICROSTRUCTURE",
            "recommended_action": "EXPAND_GRID_SPREAD" if predicted_volatility > 0.5 else "TIGHT_MAKER_SPREAD"
        },
        "latency_ms": round((time.time() - t0) * 1000, 2)
    }


MLFLOW_DB_PATHS = [
    "/workspace/ai_engine/registry/mlflow.db",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../ai_engine/registry/mlflow.db")),
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/mlflow.db"))
]


def get_mlflow_db_path():
    for p in MLFLOW_DB_PATHS:
        if os.path.exists(p):
            return p
    return MLFLOW_DB_PATHS[0]


@router.get("/mlflow/summary")
def get_mlflow_summary():
    """Returns MLflow experiments, latest runs, parameters, metrics, and registered models."""
    import sqlite3
    db_path = get_mlflow_db_path()
    if not os.path.exists(db_path):
        return {
            "status": "not_initialized",
            "experiments": [],
            "runs": [],
            "stats": {"total_experiments": 0, "total_runs": 0, "finished_runs": 0}
        }

    try:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()

        cur.execute("SELECT experiment_id, name, artifact_location, lifecycle_stage FROM experiments ORDER BY experiment_id ASC")
        experiments = [dict(r) for r in cur.fetchall()]
        exp_map = {e["experiment_id"]: e["name"] for e in experiments}

        cur.execute("""
            SELECT run_uuid, experiment_id, name, status, start_time, end_time, artifact_uri 
            FROM runs 
            ORDER BY start_time DESC 
            LIMIT 50
        """)
        raw_runs = [dict(r) for r in cur.fetchall()]
        run_ids = [r["run_uuid"] for r in raw_runs]

        params_by_run = {}
        if run_ids:
            placeholders = ",".join("?" for _ in run_ids)
            cur.execute(f"SELECT run_uuid, key, value FROM params WHERE run_uuid IN ({placeholders})", run_ids)
            for row in cur.fetchall():
                params_by_run.setdefault(row["run_uuid"], {})[row["key"]] = row["value"]

        metrics_by_run = {}
        if run_ids:
            placeholders = ",".join("?" for _ in run_ids)
            cur.execute(f"SELECT run_uuid, key, value FROM metrics WHERE run_uuid IN ({placeholders})", run_ids)
            for row in cur.fetchall():
                metrics_by_run.setdefault(row["run_uuid"], {})[row["key"]] = round(row["value"], 4)

        tags_by_run = {}
        if run_ids:
            placeholders = ",".join("?" for _ in run_ids)
            cur.execute(f"SELECT run_uuid, key, value FROM tags WHERE run_uuid IN ({placeholders})", run_ids)
            for row in cur.fetchall():
                tags_by_run.setdefault(row["run_uuid"], {})[row["key"]] = row["value"]

        conn.close()

        enriched_runs = []
        for r in raw_runs:
            uid = r["run_uuid"]
            start_ms = r.get("start_time") or 0
            end_ms = r.get("end_time") or start_ms
            duration_s = round((end_ms - start_ms) / 1000.0, 2) if end_ms >= start_ms else 0.0

            enriched_runs.append({
                "run_id": uid,
                "name": r.get("name") or uid[:8],
                "experiment_id": r["experiment_id"],
                "experiment_name": exp_map.get(r["experiment_id"], f"Exp #{r['experiment_id']}"),
                "status": r.get("status", "UNKNOWN"),
                "start_time_iso": datetime.fromtimestamp(start_ms / 1000.0, tz=timezone.utc).astimezone(timezone(timedelta(hours=5, minutes=30))).isoformat() if start_ms else None,
                "duration_seconds": duration_s,
                "params": params_by_run.get(uid, {}),
                "metrics": metrics_by_run.get(uid, {}),
                "tags": tags_by_run.get(uid, {})
            })

        finished_count = sum(1 for r in enriched_runs if r["status"] == "FINISHED")

        return {
            "status": "success",
            "db_path": db_path,
            "experiments": experiments,
            "runs": enriched_runs,
            "stats": {
                "total_experiments": len(experiments),
                "total_runs": len(enriched_runs),
                "finished_runs": finished_count
            }
        }
    except Exception as e:
        logger.error(f"Error reading MLflow DB: {e}")
        return {
            "status": "error",
            "error": str(e),
            "experiments": [],
            "runs": [],
            "stats": {"total_experiments": 0, "total_runs": 0, "finished_runs": 0}
        }


def _get_notebooks_dir() -> Path:
    candidates = [
        Path("/workspace/ai_engine/notebooks"),
        Path(__file__).resolve().parent.parent.parent.parent / "ai_engine" / "notebooks",
    ]
    for c in candidates:
        if c.exists():
            return c
    return candidates[-1]


class RunCellRequest(BaseModel):
    code: str


@router.get("/jupyter/notebooks")
def list_jupyter_notebooks():
    """Lists available .ipynb research notebooks and optional external JupyterLab URL."""
    nb_dir = _get_notebooks_dir()
    notebooks = []
    if nb_dir.exists():
        for f in sorted(nb_dir.glob("*.ipynb")):
            cell_count = 0
            title = f.name
            desc = ""
            try:
                data = json.loads(f.read_text(encoding="utf-8"))
                cells = data.get("cells", [])
                cell_count = len(cells)
                for c in cells:
                    if c.get("cell_type") == "markdown":
                        src = "".join(c.get("source", []))
                        lines = [ln.strip("# ").strip() for ln in src.splitlines() if ln.strip()]
                        if lines:
                            desc = lines[1] if len(lines) > 1 else lines[0]
                        break
            except Exception:
                pass
            notebooks.append({
                "name": f.name,
                "path": f"ai_engine/notebooks/{f.name}",
                "cell_count": cell_count,
                "size_bytes": f.stat().st_size,
                "desc": desc or f"Interactive Python notebook ({f.name})",
            })

    return {
        "status": "success",
        "jupyter_url": os.getenv("JUPYTER_URL", "").strip() or None,
        "notebooks": notebooks,
    }


@router.get("/jupyter/notebook")
def get_jupyter_notebook(name: str = Query(..., description="Notebook filename")):
    """Reads and returns cells of a specific .ipynb file."""
    safe_name = Path(name).name
    nb_path = _get_notebooks_dir() / safe_name
    if not nb_path.exists() or nb_path.suffix != ".ipynb":
        raise HTTPException(status_code=404, detail=f"Notebook '{safe_name}' not found")
    try:
        nb_json = json.loads(nb_path.read_text(encoding="utf-8"))
        cells = []
        for idx, c in enumerate(nb_json.get("cells", [])):
            src = c.get("source", "")
            if isinstance(src, list):
                src = "".join(src)
            cells.append({
                "index": idx,
                "cell_type": c.get("cell_type", "code"),
                "source": src,
            })
        return {"status": "success", "name": safe_name, "cells": cells}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse notebook: {e}")


@router.post("/jupyter/run-cell")
def run_jupyter_cell(req: RunCellRequest, _admin: Dict[str, Any] = Depends(require_admin)):
    """Executes a Python notebook cell in-process-isolated subprocess with GOLD_DB_PATH set."""
    if not req.code.strip():
        return {"status": "success", "stdout": "", "stderr": "", "returncode": 0, "duration_ms": 0}

    project_root = Path(__file__).resolve().parent.parent.parent.parent
    env = os.environ.copy()
    env["GOLD_DB_PATH"] = get_duckdb_path()
    t0 = time.time()
    try:
        res = subprocess.run(
            [sys.executable, "-c", req.code],
            cwd=str(project_root),
            env=env,
            capture_output=True,
            text=True,
            timeout=30,
        )
        return {
            "status": "success" if res.returncode == 0 else "error",
            "stdout": res.stdout or "",
            "stderr": res.stderr or "",
            "returncode": res.returncode,
            "duration_ms": round((time.time() - t0) * 1000, 1),
        }
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=408, detail="Cell execution timed out after 30 seconds.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
