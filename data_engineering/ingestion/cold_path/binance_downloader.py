import os
import sys
import requests
import zipfile
from pathlib import Path

# Ensure data_engineering root is in sys.path
_DE_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_DE_ROOT) not in sys.path:
    sys.path.insert(0, str(_DE_ROOT))

from config.base_settings import settings

BASE_SPOT_URL = "https://data.binance.vision/data/spot"

def download_monthly_trades(symbol:str,year_month : str)->Path :
    sym = symbol.upper()
    filename = f"{sym}-trades-{year_month}.zip"
    url = f"{BASE_SPOT_URL}/monthly/trades/{sym}/{filename}" 
    dest_dir = settings.raw_data_dir / sym
    dest_dir.mkdir(parents=True, exist_ok=True)

    csv_file = dest_dir / f"{sym}-trades-{year_month}.csv"
    zip_file = dest_dir / filename

    if csv_file.exists():
        print(f"[SKIP] Monthly CSV already present: {csv_file}")
        return csv_file

    _fetch_and_unzip(url, zip_file, dest_dir)
    return csv_file

def download_daily_trades(symbol: str, date_str: str) -> Path:
    """
    Downloads a single completed day (e.g. date_str='2026-11-10').
    Use for recent days of the current month.
    """
    sym = symbol.upper()
    filename = f"{sym}-trades-{date_str}.zip"
    url = f"{BASE_SPOT_URL}/daily/trades/{sym}/{filename}"

    dest_dir = settings.raw_data_dir / sym / "daily"
    dest_dir.mkdir(parents=True, exist_ok=True)

    csv_file = dest_dir / f"{sym}-trades-{date_str}.csv"
    zip_file = dest_dir / filename

    if csv_file.exists():
        print(f"[SKIP] Daily CSV already present: {csv_file}")
        return csv_file

    _fetch_and_unzip(url, zip_file, dest_dir)
    return csv_file

def _fetch_and_unzip(url: str, zip_path: Path, extract_dir: Path):
    print(f"[FETCH] Downloading: {url}")
    with requests.get(url, stream=True) as resp:
        if resp.status_code == 404:
            raise FileNotFoundError(f"Archive not found: {url} (verify date or month format)")
        resp.raise_for_status()

        with open(zip_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=1024 * 1024 * 8):
                if chunk:
                    f.write(chunk)

    print(f"[EXTRACT] Unpacking: {zip_path.name}")
    with zipfile.ZipFile(zip_path, "r") as z:
        z.extractall(extract_dir)

    if zip_path.exists():
        os.remove(zip_path)

if __name__ == "__main__":
    download_monthly_trades(symbol="BTCUSDT", year_month="2026-09")