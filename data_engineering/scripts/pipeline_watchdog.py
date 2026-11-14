import os
import sys
import json
import shutil
import subprocess
import boto3
from datetime import datetime
from pathlib import Path

_DE_ROOT = Path(__file__).resolve().parent.parent
if str(_DE_ROOT) not in sys.path:
    sys.path.insert(0, str(_DE_ROOT))

CHECKPOINT_PATH = Path("/workspace/data/cold_ingestion_checkpoint.json")
LOG_PATH = Path("/workspace/data/watchdog.log")

def get_synced_completed_batches():
    """Reads checkpoint and also syncs from MinIO daily partitions."""
    completed = set()
    if CHECKPOINT_PATH.exists():
        try:
            with open(CHECKPOINT_PATH, "r") as f:
                completed = set(json.load(f).get("completed", []))
        except Exception:
            pass

    try:
        s3 = boto3.client('s3',
            endpoint_url='http://minio:9000',
            aws_access_key_id='minioadmin',
            aws_secret_access_key='minioadminpassword')
        res = s3.list_objects_v2(Bucket='crypto-lakehouse', Prefix='bronze/crypto_trades/', Delimiter='/')
        prefixes = [p['Prefix'].split('/')[-2] for p in res.get('CommonPrefixes', [])]
        dates = [p.replace('trade_date=', '') for p in prefixes if 'trade_date=' in p and p != 'trade_date=1970-01-21']
        
        # Determine completed YYYY-MM
        # If the 28th of a month exists, the month was fully processed
        for d in dates:
            if d.endswith("-28") or d.endswith("-29") or d.endswith("-30") or d.endswith("-31"):
                ym = d[:7]
                # Default symbol is currently SOLUSDT in sequence
                completed.add(f"SOLUSDT_{ym}")

        # Save back to checkpoint file
        with open(CHECKPOINT_PATH, "w") as f:
            json.dump({"completed": sorted(list(completed))}, f, indent=2)
    except Exception as e:
        print(f"[WARN] Error syncing with MinIO partitions: {e}")

    return sorted(list(completed))

def check_and_heal():
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    log_lines = [f"\n=== WATCHDOG RUN: {timestamp} ==="]
    
    # 1. Check Completed Batches (synced with MinIO)
    completed = get_synced_completed_batches()
            
    log_lines.append(f"Completed batches so far: {len(completed)} / 108")
    if completed:
        log_lines.append(f"Latest completed: {completed[-1]}")

    # 2. Check Disk Space
    try:
        usage = shutil.disk_usage("/workspace/data")
        free_gb = usage.free / (1024**3)
        log_lines.append(f"Available disk space: {free_gb:.2f} GB")
    except Exception as e:
        free_gb = 0
        log_lines.append(f"[WARN] Disk check error: {e}")

    # 3. Check if pipeline process is running
    res = subprocess.run(["ps", "aux"], capture_output=True, text=True)
    is_running = "run_cold_pipeline.py" in res.stdout

    if is_running:
        log_lines.append("Pipeline Status: [HEALTHY & RUNNING]")
    else:
        log_lines.append("Pipeline Status: [STOPPED / DISCONNECTED]")
        if len(completed) >= 108:
            log_lines.append("[SUCCESS] All 108 historical batches have completed successfully!")
        else:
            log_lines.append("[AUTO-HEAL] Restarting pipeline from checkpoint...")
            # Clean any dangling raw files
            raw_dir = Path("/workspace/data/raw/historical")
            if raw_dir.exists():
                for f in raw_dir.rglob("*"):
                    if f.is_file():
                        try:
                            f.unlink()
                        except Exception:
                            pass
            
            # Restart detached pipeline
            cmd = [
                "python",
                "/workspace/data_engineering/ingestion/cold_path/run_cold_pipeline.py",
                "--symbols", "SOLUSDT", "ETHUSDT", "BTCUSDT",
                "--start", "2023-11",
                "--end", "2026-10"
            ]
            subprocess.Popen(
                cmd,
                env=dict(os.environ, PYTHONPATH="/workspace/data_engineering"),
                stdout=open("/tmp/pipeline_stdout.log", "a"),
                stderr=open("/tmp/pipeline_stderr.log", "a"),
                start_new_session=True
            )
            log_lines.append("[AUTO-HEAL] Successfully resumed cold pipeline.")

    # Write log
    output = "\n".join(log_lines)
    print(output)
    try:
        with open(LOG_PATH, "a") as f:
            f.write(output + "\n")
    except Exception:
        pass

if __name__ == "__main__":
    check_and_heal()

