import os
import sys
import shutil
import logging
import subprocess
from pathlib import Path
from datetime import datetime
from typing import Optional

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


def run_gold_pipeline(trade_date: Optional[str] = None):
    run_id = f"gold_dbt_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
    logger.info(f"Starting Gold Layer dbt pipeline [Run ID: {run_id}]...")

    target_date = trade_date or os.environ.get("DBT_TRADE_DATE")

    if HAS_DB_LOGGER:
        start_pipeline_run(
            pipeline_type="GOLD_DBT",
            symbol="ALL",
            target_partition=target_date or "all_silver_partitions",
            run_id=run_id
        )

    try:
        # 1. Run dbt models
        cmd_run = ["dbt", "run", "--profiles-dir", "."]
        cmd_test = ["dbt", "test", "--profiles-dir", "."]
        if target_date:
            logger.info(f"Filtering Gold dbt build to trade_date: {target_date}")
            vars_json = f'{{"trade_date": "{target_date}"}}'
            cmd_run.extend(["--vars", vars_json])
            cmd_test.extend(["--vars", vars_json])
        else:
            logger.info("Building Gold marts for ENTIRE Silver layer across all partitions...")

        logger.info(f"Executing '{' '.join(cmd_run)}' in {DBT_DIR}...")
        res_run = subprocess.run(
            cmd_run,
            cwd=str(DBT_DIR),
            capture_output=True,
            text=True
        )
        if res_run.returncode != 0:
            logger.error(f"dbt run failed:\n{res_run.stderr}\n{res_run.stdout}")
            raise RuntimeError(f"dbt run exited with code {res_run.returncode}")
        logger.info(f"dbt run succeeded:\n{res_run.stdout}")

        # 2. Run dbt tests
        logger.info("Executing dbt test...")
        res_test = subprocess.run(
            cmd_test,
            cwd=str(DBT_DIR),
            capture_output=True,
            text=True
        )

        # Parse test results from target/run_results.json
        run_results_file = DBT_DIR / "target" / "run_results.json"
        total_tests = 0
        passed_tests = 0
        failed_tests = 0
        failed_details = []

        if run_results_file.exists():
            try:
                import json
                with open(run_results_file, "r") as f:
                    results_data = json.load(f)
                    for test_res in results_data.get("results", []):
                        total_tests += 1
                        status = test_res.get("status")
                        if status == "pass":
                            passed_tests += 1
                        else:
                            failed_tests += 1
                            test_id = test_res.get("unique_id", "unknown_test")
                            failed_details.append(f"{test_id} ({status})")
            except Exception as e_parse:
                logger.warning(f"Could not parse run_results.json: {e_parse}")

        if res_test.returncode != 0 or failed_tests > 0:
            err_msg = f"dbt test failed: {failed_tests}/{total_tests} failed. Failures: {', '.join(failed_details)}"
            logger.error(f"{err_msg}\n{res_test.stderr}\n{res_test.stdout}")
            if HAS_DB_LOGGER:
                for f_detail in failed_details:
                    log_pipeline_error(
                        component="gold_dbt_test",
                        error_type="DataQualityAssertionFailure",
                        error_message=f"Test failed: {f_detail}",
                        symbol="ALL",
                        run_id=run_id,
                        severity="ERROR"
                    )
            raise RuntimeError(err_msg)

        logger.info(f"dbt test succeeded: {passed_tests}/{total_tests} data quality tests passed (0 failures).")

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
