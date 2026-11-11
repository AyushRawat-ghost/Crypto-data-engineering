import os
import sys
import argparse
import requests
import zipfile
from datetime import datetime
from pathlib import Path
from typing import List

# Ensure data_engineering root is in sys.path
_DE_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_DE_ROOT) not in sys.path:
    sys.path.insert(0, str(_DE_ROOT))

from config.base_settings import settings

BASE_SPOT_URL = "https://data.binance.vision/data/spot"

def generate_month_range(start_ym: str, end_ym: str) -> List[str]:
    """Generates a list of YYYY-MM strings between start_ym and end_ym inclusive."""
    start = datetime.strptime(start_ym, "%Y-%m")
    end = datetime.strptime(end_ym, "%Y-%m")
    if start > end:
        raise ValueError(f"start_month ({start_ym}) cannot be after end_month ({end_ym})")
    
    months = []
    curr = start
    while curr <= end:
        months.append(curr.strftime("%Y-%m"))
        year = curr.year + (curr.month // 12)
        month = (curr.month % 12) + 1
        curr = curr.replace(year=year, month=month)
    return months

def download_monthly_trades(symbol: str, year_month: str) -> Path:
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

def download_monthly_trades_range(symbol: str, start_month: str, end_month: str) -> List[Path]:
    """Downloads monthly trade archives across a date range [start_month, end_month]."""
    months = generate_month_range(start_month, end_month)
    downloaded_files = []
    print(f"[INFO] Queueing download for {symbol.upper()} across {len(months)} months: {months}")
    for ym in months:
        try:
            csv_path = download_monthly_trades(symbol, ym)
            downloaded_files.append(csv_path)
        except FileNotFoundError as err:
            print(f"[WARN] Skipping {ym}: {err}")
    return downloaded_files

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
    parser = argparse.ArgumentParser(description="Download Binance historical trade data.")
    parser.add_argument("--symbol", type=str, default="BTCUSDT", help="Trading pair symbol (e.g. BTCUSDT, ETHUSDT)")
    parser.add_argument("--month", type=str, help="Single month to download (YYYY-MM, e.g. 2024-01)")
    parser.add_argument("--start", type=str, help="Start month for range (YYYY-MM, e.g. 2024-01)")
    parser.add_argument("--end", type=str, help="End month for range (YYYY-MM, e.g. 2024-03)")
    parser.add_argument("--date", type=str, help="Single daily file to download (YYYY-MM-DD)")

    args = parser.parse_args()

    if args.date:
        download_daily_trades(args.symbol, args.date)
    elif args.start and args.end:
        download_monthly_trades_range(args.symbol, args.start, args.end)
    elif args.month:
        download_monthly_trades(args.symbol, args.month)
    else:
        # Default fallback example
        download_monthly_trades(symbol=args.symbol, year_month="2024-01")