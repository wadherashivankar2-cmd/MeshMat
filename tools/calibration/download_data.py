"""Download StatsBomb open-data match and event JSONs for a fixed set of competitions.

Attribution: Data provided by StatsBomb (https://github.com/statsbomb/open-data).
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
import json
from pathlib import Path
import requests

BASE_URL = "https://raw.githubusercontent.com/statsbomb/open-data/master/data"

# Fixed list of (competition_id, season_id, label)
COMPETITIONS = [
    (43, 106, "FIFA World Cup 2022"),
    (43, 3, "FIFA World Cup 2018"),
    (55, 282, "UEFA Euro 2024"),
    (55, 43, "UEFA Euro 2020"),
    (9, 281, "1. Bundesliga 2023/2024"),
]

RAW_DIR = Path(__file__).resolve().parent / "raw"
MATCHES_DIR = RAW_DIR / "matches"
EVENTS_DIR = RAW_DIR / "events"


def download_file(url: str, dest: Path) -> bool:
    if dest.exists() and dest.stat().st_size > 0:
        return False
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(resp.content)
    return True


def main() -> None:
    MATCHES_DIR.mkdir(parents=True, exist_ok=True)
    EVENTS_DIR.mkdir(parents=True, exist_ok=True)

    match_ids: list[int] = []
    for comp_id, season_id, label in COMPETITIONS:
        dest = MATCHES_DIR / f"{comp_id}_{season_id}.json"
        url = f"{BASE_URL}/matches/{comp_id}/{season_id}.json"
        download_file(url, dest)
        matches = json.loads(dest.read_text(encoding="utf-8"))
        print(f"{label} ({comp_id}/{season_id}): {len(matches)} matches")
        for m in matches:
            match_ids.append(int(m["match_id"]))

    unique_ids = sorted(set(match_ids))
    print(f"Total unique matches to ensure: {len(unique_ids)}")

    downloaded = 0
    skipped = 0
    with ThreadPoolExecutor(max_workers=12) as pool:
        futures = {
            pool.submit(
                download_file,
                f"{BASE_URL}/events/{mid}.json",
                EVENTS_DIR / f"{mid}.json",
            ): mid
            for mid in unique_ids
        }
        for fut in as_completed(futures):
            if fut.result():
                downloaded += 1
            else:
                skipped += 1

    print(f"Done. Downloaded {downloaded}, already cached {skipped}.")


if __name__ == "__main__":
    main()
