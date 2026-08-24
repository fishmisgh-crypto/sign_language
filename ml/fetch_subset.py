from __future__ import annotations

import os
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config

WORKERS = 3
BACKOFF_BASE = 8.0
MAX_ATTEMPTS = 6
_local = threading.local()

def _unzip_if_needed(final_path: str) -> None:

    z = final_path + ".zip"
    if os.path.exists(z) and not os.path.exists(final_path):
        import zipfile

        with zipfile.ZipFile(z) as zf:
            zf.extractall(os.path.dirname(final_path))
        os.remove(z)

def _api():

    if not hasattr(_local, "api"):
        from kaggle.api.kaggle_api_extended import KaggleApi

        a = KaggleApi()
        a.authenticate()
        _local.api = a
    return _local.api

def select(df: pd.DataFrame, per_class: int) -> pd.DataFrame:

    keep = []
    for sign, g in df[df["sign"].isin(config.VOCABULARY)].groupby("sign"):
        by_p = {p: list(idx) for p, idx in g.groupby("participant_id").groups.items()}
        order, taken = sorted(by_p), []
        while len(taken) < per_class and any(by_p.values()):
            for p in order:
                if by_p[p] and len(taken) < per_class:
                    taken.append(by_p[p].pop())
        keep.extend(taken)
    return df.loc[keep].reset_index(drop=True)

def wait_for_clearance(probe_path: str, max_wait_s: float, interval_s: float) -> bool:

    waited = 0.0
    attempt = 0
    while waited <= max_wait_s:
        attempt += 1
        dest = os.path.join(config.DATA_DIR, os.path.dirname(probe_path))
        os.makedirs(dest, exist_ok=True)
        try:
            _api().competition_download_file(
                config.KAGGLE_COMPETITION, probe_path, path=dest, force=False, quiet=True
            )
            _unzip_if_needed(os.path.join(config.DATA_DIR, probe_path))
            print(f"  probe {attempt}: CLEAR after {waited/60:.1f} min — starting download",
                  flush=True)
            return True
        except Exception as err:
            blocked = "429" in str(err) or "Too Many Requests" in str(err)
            print(f"  probe {attempt}: {'still throttled' if blocked else type(err).__name__}"
                  f" ({waited/60:.1f} min waited)", flush=True)
            if not blocked:
                return True
        time.sleep(interval_s)
        waited += interval_s
    print(f"  gave up waiting after {max_wait_s/60:.0f} min", flush=True)
    return False

def main() -> int:
    per_class = int(os.environ.get("PER_CLASS", config.MAX_SAMPLES_PER_CLASS))
    train_csv = os.path.join(config.DATA_DIR, "train.csv")
    if not os.path.exists(train_csv):
        print(f"ERROR: {train_csv} missing.")
        return 1

    df = pd.read_csv(train_csv)
    missing = [w for w in config.VOCABULARY if w not in set(df["sign"])]
    if missing:
        print(f"ERROR: vocabulary words absent from train.csv: {missing}")
        return 1

    sub = select(df, per_class)
    sub.to_csv(config.SUBSET_CSV, index=False)
    counts = sub["sign"].value_counts()
    print(f"selected {len(sub)} sequences over {sub['sign'].nunique()} signs "
          f"({counts.min()}-{counts.max()} per sign), "
          f"{sub['participant_id'].nunique()} participants")

    for p in sub["path"]:
        _unzip_if_needed(os.path.join(config.DATA_DIR, p))

    missing = sub[~sub["path"].map(lambda p: os.path.exists(os.path.join(config.DATA_DIR, p)))]
    by_sign = {sign: list(g["path"]) for sign, g in missing.groupby("sign")}
    todo = []
    while any(by_sign.values()):
        for sign in sorted(by_sign):
            if by_sign[sign]:
                todo.append(by_sign[sign].pop())
    have = len(sub) - len(todo)
    print(f"already on disk: {have}   to download: {len(todo)}   workers: {WORKERS}", flush=True)
    if not todo:
        print("nothing to do")
        return 0

    if os.environ.get("WAIT_FOR_CLEARANCE", "1") == "1":
        interval = float(os.environ.get("PROBE_INTERVAL", 300))
        max_wait = float(os.environ.get("MAX_WAIT", 10800))
        print(f"waiting for rate limit to clear (probe every {interval/60:.0f} min, "
              f"give up after {max_wait/3600:.1f} h)", flush=True)
        if not wait_for_clearance(todo[0], max_wait, interval):
            print("STILL THROTTLED — nothing downloaded. Re-run later.")
            return 1

    done = [0]
    lock = threading.Lock()
    t0 = time.time()

    def fetch(path: str):
        dest = os.path.join(config.DATA_DIR, os.path.dirname(path))
        os.makedirs(dest, exist_ok=True)
        final = os.path.join(config.DATA_DIR, path)
        for attempt in range(MAX_ATTEMPTS):
            try:
                _api().competition_download_file(
                    config.KAGGLE_COMPETITION, path, path=dest, force=False, quiet=True
                )
                _unzip_if_needed(final)
                if not os.path.exists(final):
                    raise RuntimeError("call returned but no file appeared")
                return None
            except Exception as err:
                is_429 = "429" in str(err) or "Too Many Requests" in str(err)
                if attempt == MAX_ATTEMPTS - 1:
                    return f"{path}: {type(err).__name__}: {str(err)[:120]}"

                time.sleep(BACKOFF_BASE * (2 ** attempt) if is_429 else 2.0 * (attempt + 1))
        return None

    errors = []
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(fetch, p): p for p in todo}
        for fut in as_completed(futs):
            err = fut.result()
            if err:
                errors.append(err)
            with lock:
                done[0] += 1
                n = done[0]
                if n % 100 == 0 or n == len(todo):
                    el = time.time() - t0
                    rate = el / n
                    print(f"  {n}/{len(todo)}  {el/60:.1f} min elapsed  "
                          f"{rate:.2f} s/file  ~{(len(todo)-n)*rate/60:.1f} min left",
                          flush=True)

    print(f"\ndownloaded {len(todo)-len(errors)}/{len(todo)} in {(time.time()-t0)/60:.1f} min")
    if errors:
        print(f"{len(errors)} FAILED (rerun to retry — this script is resumable):")
        for e in errors[:10]:
            print("  ", e)
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(main())
