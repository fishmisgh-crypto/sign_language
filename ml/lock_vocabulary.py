from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys

import config

def load_train_csv_signs() -> set[str]:
    import pandas as pd

    if not os.path.exists(config.TRAIN_CSV):
        return set()
    df = pd.read_csv(config.TRAIN_CSV, usecols=["sign"])
    return set(df["sign"].unique())

def verify_against_train_csv() -> dict:

    import pandas as pd

    df = pd.read_csv(config.TRAIN_CSV, usecols=["sign", "participant_id"])
    available = set(df["sign"].unique())

    missing = [w for w in config.VOCABULARY if w not in available]
    if missing:
        print("FAIL: these vocabulary words are not in train.csv:", file=sys.stderr)
        for w in missing:
            print(f"  - {w}", file=sys.stderr)
        near = sorted(s for s in available if any(w[:4] in s for w in missing))[:20]
        if near:
            print("\nSimilar labels that DO exist (check spelling / spacing):", file=sys.stderr)
            print("  " + ", ".join(near), file=sys.stderr)
        print(
            f"\ntrain.csv has {len(available)} distinct signs. Fix docs/vocabulary.md and "
            "config.VOCABULARY, then re-run.",
            file=sys.stderr,
        )
        sys.exit(1)

    counts = {}
    for word in config.VOCABULARY:
        rows = df[df["sign"] == word]
        counts[word] = {
            "sequences": int(len(rows)),
            "participants": int(rows["participant_id"].nunique()),
        }

    print(f"All {len(config.VOCABULARY)} words found in train.csv "
          f"({len(available)} distinct signs in the dataset).\n")
    print(f"  {'#':>2}  {'label':<10} {'sequences':>10} {'participants':>13}")
    for i, word in enumerate(config.VOCABULARY):
        c = counts[word]
        print(f"  {i:>2}  {word:<10} {c['sequences']:>10} {c['participants']:>13}")

    smallest = min(counts, key=lambda w: counts[w]["sequences"])
    print(f"\n  smallest class: {smallest} at {counts[smallest]['sequences']} sequences "
          f"(caps the balanced per-class count)")
    return counts

def read_existing_labels() -> list[str] | None:
    if not os.path.exists(config.LABELS_JSON):
        return None
    with open(config.LABELS_JSON, "r", encoding="utf-8") as fh:
        return json.load(fh)

def write_labels(counts: dict | None, verified: bool) -> None:
    config.ensure_dirs(config.APP_MODELS_DIR)

    with open(config.LABELS_JSON, "w", encoding="utf-8") as fh:
        json.dump(config.VOCABULARY, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    lock = {
        "locked_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "source": "ml/config.py VOCABULARY",
        "competition": config.KAGGLE_COMPETITION,
        "num_classes": len(config.VOCABULARY),
        "labels": list(config.VOCABULARY),
        "verified_against_train_csv": bool(verified),
        "train_csv_counts": counts or {},
        "warning": (
            "Order is positional and frozen. Never re-sort labels.json after a model has "
            "been trained -- doing so remaps every prediction to the wrong word."
        ),
    }
    with open(config.LABELS_LOCK_JSON, "w", encoding="utf-8") as fh:
        json.dump(lock, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    print(f"\nwrote {config.LABELS_JSON}")
    print(f"wrote {config.LABELS_LOCK_JSON}")
    if not verified:
        print("\n  NOTE: verified_against_train_csv = false. This order has NOT been checked "
              "against\n        the dataset. Re-run without --unverified once "
              "ml/data/train.csv exists,\n        before training.")

def main() -> int:
    parser = argparse.ArgumentParser(description='freeze the label order and write labels.json')
    parser.add_argument("--unverified", action="store_true",
                        help="write labels.json without train.csv (unblocks the Flutter side)")
    parser.add_argument("--force", action="store_true",
                        help="overwrite an existing labels.json whose order differs")
    parser.add_argument("--check", action="store_true",
                        help="verify only; write nothing; non-zero exit on any problem")
    args = parser.parse_args()

    have_csv = os.path.exists(config.TRAIN_CSV)

    counts: dict | None = None
    verified = False

    if have_csv:
        counts = verify_against_train_csv()
        verified = True
    elif args.unverified or args.check:
        print(f"{config.TRAIN_CSV} not found -- skipping dataset verification.")
    else:
        print(
            f"FAIL: {config.TRAIN_CSV} not found.\n\n"
            "Locking the vocabulary is supposed to prove every word exists in the dataset.\n"
            "Get train.csv first:\n"
            "    python ml/fetch_subset.py --csv-only\n\n"
            "Or, to unblock the Flutter side before Kaggle access is sorted out:\n"
            "    python ml/lock_vocabulary.py --unverified\n"
            "which writes the same order but records verified=false and must be re-run later.",
            file=sys.stderr,
        )
        return 1

    existing = read_existing_labels()
    if existing is not None and existing != list(config.VOCABULARY):
        print("\nExisting labels.json differs from config.VOCABULARY:", file=sys.stderr)
        print(f"  on disk: {existing}", file=sys.stderr)
        print(f"  config : {list(config.VOCABULARY)}", file=sys.stderr)
        if not args.force:
            print(
                "\nRefusing to overwrite. If no model has been trained against the on-disk "
                "order,\nre-run with --force. If one has, changing the order invalidates it "
                "and the model\nmust be retrained.",
                file=sys.stderr,
            )
            return 1
        print("  --force given, overwriting.", file=sys.stderr)

    if args.check:
        print("\n--check: no files written.")
        return 0

    write_labels(counts, verified)

    print("\nNext: python ml/build_dataset.py")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
