import os
import sys
import argparse
import shutil
import json
from datetime import datetime
from pathlib import Path
from typing import List

# Ensure data_engineering root is in sys.path
_DE_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_DE_ROOT) not in sys.path:
    sys.path.insert(0, str(_DE_ROOT))

from config.base_settings import settings
from ingestion.cold_path.binance_downloader import download_monthly_trades, generate_month_range
from ingestion.cold_path.raw_to_bronze import run_cold_to_bronze
from monitoring.db_logger import (
    start_pipeline_run,
    finish_pipeline_run,
    log_pipeline_error,
    upsert_partition_metrics
)

DEFAULT_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT"]

def run_cold_pipeline(
    symbols: List[str],
    start_month: str,
    end_month: str,
    cleanup_raw: bool = True
):
    """
    End-to-end Cold Path Pipeline:
    1. Iterates over specified crypto symbols.
    2. Downloads monthly trade archive from Binance Vision for each month.
    3. Transforms and ingests records into MinIO Delta Lake (Bronze).
    4. Automatically purges raw CSV/ZIP files to conserve host disk space.
    """
    months = generate_month_range(start_month, end_month)
    total_tasks = len(symbols) * len(months)
    print("=" * 65)
    print(f"Starting Cold Path Lakehouse Ingestion Pipeline")
    print(f"Symbols      : {symbols}")
    print(f"Date Range   : {start_month} -> {end_month} ({len(months)} months)")
    print(f"Total Batches: {total_tasks}")
    print(f"Auto-cleanup : {cleanup_raw} (Saves disk space after Delta write)")
    print("=" * 65)

    completed = 0
    failed = 0
    settings.raw_data_dir.mkdir(parents=True, exist_ok=True)
    checkpoint_file = settings.raw_data_dir.parent.parent / "cold_ingestion_checkpoint.json"
    completed_set = set()
    if checkpoint_file.exists():
        try:
            with open(checkpoint_file, "r") as f:
                completed_set = set(json.load(f).get("completed", []))
        except Exception as e:
            print(f"[WARN] Failed to load checkpoint file: {e}")

    for sym in symbols:
        sym = sym.upper()
        print(f"\n[PIPELINE] Processing Symbol: {sym}")
        for ym in months:
            completed += 1
            batch_id = f"{sym}_{ym}"
            if batch_id in completed_set:
                print(f"[CHECKPOINT] {sym} {ym} already completed. Skipping to resume safely.")
                continue

            print(f"\n--- [{completed}/{total_tasks}] {sym} {ym} ---")
            run_id = start_pipeline_run("COLD_BATCH", sym, ym)

            csv_path = None
            try:
                # Pre-flight disk space check (symbol-aware)
                min_required_gb = 14.0 if sym == "BTCUSDT" else (7.0 if sym == "ETHUSDT" else 4.5)
                free_gb = shutil.disk_usage(settings.raw_data_dir).free / (1024**3)
                print(f"[DISK] Available storage: {free_gb:.2f} GB (Required: {min_required_gb} GB)")
                if free_gb < min_required_gb:
                    err_msg = f"Insufficient disk space ({free_gb:.2f} GB < {min_required_gb} GB). Pausing cold ingestion."
                    print(f"[ERROR] {err_msg}")
                    log_pipeline_error(
                        component="run_cold_pipeline",
                        error_type="DISK_THRESHOLD_EXCEEDED",
                        error_message=err_msg,
                        symbol=sym,
                        run_id=run_id,
                        severity="ERROR",
                        context_data={"free_gb": free_gb, "required_gb": min_required_gb}
                    )
                    finish_pipeline_run(run_id, "FAILED", error_summary=err_msg)
                    failed += 1
                    break

                # 1. Download & Unzip
                csv_path = download_monthly_trades(sym, ym)
                file_size = csv_path.stat().st_size
                print(f"[DOWNLOADED] CSV ready at {csv_path} ({file_size / (1024*1024):.1f} MB)")

                # 2. Ingest to Delta Bronze
                print(f"[INGEST] Transforming & writing to Delta Lake Bronze...")
                run_cold_to_bronze(sym, ym)
                
                # 3. Mark batch as completed in persistent checkpoint
                completed_set.add(batch_id)
                try:
                    with open(checkpoint_file, "w") as f:
                        json.dump({"completed": sorted(list(completed_set))}, f, indent=2)
                    print(f"[CHECKPOINT] Committed {batch_id} to checkpoint file.")
                except Exception as ce:
                    print(f"[WARN] Failed to write checkpoint: {ce}")

                finish_pipeline_run(run_id, "SUCCESS", bytes_processed=file_size)

            except FileNotFoundError as e:
                print(f"[WARN] Binance Vision archive not found for {sym} {ym}: {e}")
                log_pipeline_error(
                    component="binance_downloader",
                    error_type="ARCHIVE_NOT_FOUND",
                    error_message=str(e),
                    symbol=sym,
                    run_id=run_id,
                    severity="WARN"
                )
                finish_pipeline_run(run_id, "FAILED", error_summary=str(e))
                failed += 1
            except Exception as e:
                print(f"[ERROR] Failed processing {sym} {ym}: {e}")
                log_pipeline_error(
                    component="run_cold_pipeline",
                    error_type=type(e).__name__,
                    error_message=str(e),
                    symbol=sym,
                    run_id=run_id,
                    severity="ERROR"
                )
                finish_pipeline_run(run_id, "FAILED", error_summary=str(e))
                failed += 1
            finally:
                # 3. Clean up raw CSV and any stale zips to protect disk space
                if cleanup_raw:
                    target_dir = settings.raw_data_dir / sym
                    if target_dir.exists():
                        for f in target_dir.glob("*"):
                            try:
                                f.unlink()
                                print(f"[CLEANUP] Deleted raw file {f.name} to free disk space.")
                            except Exception as ce:
                                print(f"[WARN] Cleanup failed for {f.name}: {ce}")
                    # Also clear temporary Spark shuffle blockmgr cache
                    for tmp_p in Path("/tmp").glob("blockmgr*"):
                        shutil.rmtree(tmp_p, ignore_errors=True)

    print("\n" + "=" * 65)
    print("Cold Path Pipeline Finished!")
    print(f"Batches processed: {completed - failed}/{total_tasks} successful.")
    if failed:
        print(f"Skipped / Failed : {failed} batches.")
    print("=" * 65)
    if failed > 0:
        sys.exit(1)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="End-to-End Cold Path Ingestion Pipeline to Delta Lake")
    parser.add_argument("--symbols", nargs="+", default=DEFAULT_SYMBOLS, help="Crypto symbols (e.g. BTCUSDT ETHUSDT SOLUSDT)")
    parser.add_argument("--start", type=str, required=True, help="Start month (YYYY-MM, e.g. 2024-11)")
    parser.add_argument("--end", type=str, required=True, help="End month (YYYY-MM, e.g. 2026-10)")
    parser.add_argument("--keep-raw", action="store_true", help="Do not delete raw CSVs after Delta ingestion")

    args = parser.parse_args()

    run_cold_pipeline(
        symbols=args.symbols,
        start_month=args.start,
        end_month=args.end,
        cleanup_raw=not args.keep_raw
    )

