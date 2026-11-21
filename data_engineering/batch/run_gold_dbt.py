import os
import sys
import shutil
import logging
import subprocess
from pathlib import Path
from datetime import datetime

# Setup paths
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DBT_DIR = PROJECT_ROOT / "crypto_lakehouse_dbt_gold"
WEB_APP_DB_DIR = PROJECT_ROOT.parent / "web_app" / "backend" / "app"

sys.path.insert(0, str(PROJECT_ROOT))

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("batch.run_gold_dbt")

try:
    from monitoring.db_logger import start_pipeline_run, finish_pipeline_run, log_pipeline_error
    HAS_DB_LOGGER = True
except ImportError:
    HAS_DB_LOGGER = False


def run_gold_pipeline():
    run_id = f"gold_dbt_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
    logger.info(f"Starting Gold Layer dbt pipeline [Run ID: {run_id}]...")

    if HAS_DB_LOGGER:
        start_pipeline_run(
            pipeline_type="GOLD_DBT",
            symbol="ALL",
            target_partition="all",
            run_id=run_id
        )

    try:
        # 1. Run dbt models
        logger.info(f"Executing 'dbt run' in {DBT_DIR}...")
        res_run = subprocess.run(
            ["dbt", "run", "--profiles-dir", "."],
            cwd=str(DBT_DIR),
            capture_output=True,
            text=True
        )
        if res_run.returncode != 0:
            logger.error(f"dbt run failed:\n{res_run.stderr}\n{res_run.stdout}")
            raise RuntimeError(f"dbt run exited with code {res_run.returncode}")
        logger.info(f"dbt run succeeded:\n{res_run.stdout}")

        # 2. Run dbt tests
        logger.info("Executing 'dbt test'...")
        res_test = subprocess.run(
            ["dbt", "test", "--profiles-dir", "."],
            cwd=str(DBT_DIR),
            capture_output=True,
            text=True
        )
        if res_test.returncode != 0:
            logger.error(f"dbt test failed:\n{res_test.stderr}\n{res_test.stdout}")
            raise RuntimeError(f"dbt test exited with code {res_test.returncode}")
        logger.info(f"dbt test succeeded:\n{res_test.stdout}")

        # 3. Connect to DuckDB to inspect output counts
        import duckdb
        db_path = DBT_DIR / "dev.duckdb"
        total_records = 0
        if db_path.exists():
            con = duckdb.connect(str(db_path), read_only=True)
            tables = [r[0] for r in con.execute("SHOW TABLES;").fetchall() if r[0].startswith("fct_")]
            counts = {}
            for t in tables:
                cnt = con.execute(f"SELECT COUNT(*) FROM {t};").fetchone()[0]
                counts[t] = cnt
                total_records += cnt
            logger.info(f"Gold Marts Row Counts: {counts} (Total: {total_records:,})")
            con.close()

            # 4. Sync DuckDB to web_app for live sub-millisecond reporting
            if WEB_APP_DB_DIR.exists():
                target_duckdb = WEB_APP_DB_DIR / "gold.duckdb"
                shutil.copy2(str(db_path), str(target_duckdb))
                logger.info(f"Synced Gold database to web_app: {target_duckdb}")

        if HAS_DB_LOGGER:
            finish_pipeline_run(
                run_id=run_id,
                status="SUCCESS",
                records_ingested=total_records,
                bytes_processed=0
            )

        logger.info(f"Gold Layer dbt execution completed successfully [Total records: {total_records:,}].")

    except Exception as e:
        logger.error(f"Gold pipeline execution failed: {e}", exc_info=True)
        if HAS_DB_LOGGER:
            log_pipeline_error(
                component="gold_dbt",
                error_type=type(e).__name__,
                error_message=str(e),
                symbol="ALL",
                run_id=run_id,
                severity="FATAL"
            )
            finish_pipeline_run(
                run_id=run_id,
                status="FAILED",
                error_summary=str(e)
            )
        raise


if __name__ == "__main__":
    run_gold_pipeline()
