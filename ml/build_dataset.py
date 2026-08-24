from __future__ import annotations

import argparse
import json
import os
import sys
import time

import numpy as np
import pandas as pd

import config
import features

HAND_TYPES = ("left_hand", "right_hand")
POSE_TYPE = "pose"
SOURCE_TYPES = HAND_TYPES + (POSE_TYPE,)

_HAND_OFFSET = {
    "left_hand": config.LEFT_HAND_OFFSET,
    "right_hand": config.RIGHT_HAND_OFFSET,
}

def load_sequence_raw(parquet_path: str) -> np.ndarray:

    df = pd.read_parquet(parquet_path, columns=["frame", "type", "landmark_index", "x", "y", "z"])

    df = df[df["type"].isin(SOURCE_TYPES)]
    if len(df) == 0:
        return np.zeros((0, config.F), dtype=np.float64)

    frame_ids = np.sort(df["frame"].unique())
    frame_pos = {int(f): i for i, f in enumerate(frame_ids)}

    raw = np.full((len(frame_ids), config.F), np.nan, dtype=np.float64)

    def _place(block: pd.DataFrame, col: np.ndarray) -> None:
        if len(block) == 0:
            return
        row_pos = np.array(
            [frame_pos[int(f)] for f in block["frame"].to_numpy()], dtype=np.int64
        )
        raw[row_pos, col] = block["x"].to_numpy(dtype=np.float64)
        raw[row_pos, col + 1] = block["y"].to_numpy(dtype=np.float64)
        raw[row_pos, col + 2] = block["z"].to_numpy(dtype=np.float64)

    hands = df[df["type"].isin(HAND_TYPES)]
    _place(
        hands,
        hands["type"].map(_HAND_OFFSET).to_numpy().astype(np.int64)
        + hands["landmark_index"].to_numpy().astype(np.int64) * config.NUM_COORDS,
    )

    pose = df[df["type"] == POSE_TYPE].copy()
    pose["slot"] = pose["landmark_index"].map(config.POSE_INDEX_TO_SLOT)
    pose = pose.dropna(subset=["slot"])
    _place(
        pose,
        config.POSE_OFFSET + pose["slot"].to_numpy().astype(np.int64) * config.NUM_COORDS,
    )

    return raw

def sequence_to_window(parquet_path: str) -> tuple[np.ndarray, dict]:

    raw = load_sequence_raw(parquet_path)
    normalized = features.normalize_sequence(raw)
    window = features.resample_to_length(normalized, config.T)

    nonzero_frames = int(np.sum(np.any(normalized != 0.0, axis=1))) if len(normalized) else 0
    return window, {
        "raw_frames": int(raw.shape[0]),
        "frames_with_a_hand": nonzero_frames,
    }

def load_manifest(limit: int | None) -> pd.DataFrame:
    if os.path.exists(config.SUBSET_CSV):
        source = config.SUBSET_CSV
        df = pd.read_csv(source)
    elif os.path.exists(config.TRAIN_CSV):
        source = config.TRAIN_CSV
        df = pd.read_csv(source)
        df = df[df["sign"].isin(config.VOCABULARY)].copy()
    else:
        sys.exit(
            f"Neither {config.SUBSET_CSV} nor {config.TRAIN_CSV} exists.\n"
            "Run: python ml/fetch_subset.py"
        )

    print(f"manifest: {source}  ({len(df)} rows)")

    cap = limit if limit is not None else config.MAX_SAMPLES_PER_CLASS

    parts = [
        g.sample(n=min(cap, len(g)), random_state=config.SEED)
        for _, g in df.groupby("sign", sort=True)
    ]
    df = pd.concat(parts, ignore_index=True)
    assert "sign" in df.columns, "sign column lost during per-class sampling"

    df["local_path"] = df["path"].map(lambda p: os.path.join(config.DATA_DIR, p))
    on_disk = df["local_path"].map(os.path.exists)

    if not on_disk.any():
        sys.exit(
            "None of the selected parquet files are on disk.\n"
            "Run: python ml/fetch_subset.py"
        )

    if not on_disk.all():
        print(f"  WARNING: {int((~on_disk).sum())} of {len(df)} parquet files are missing "
              "and will be skipped. Re-run fetch_subset.py to complete the download.")

    return df[on_disk].reset_index(drop=True)

def participant_disjoint_split(
    participants: np.ndarray,
    labels: np.ndarray,
    val_fraction: float = config.VAL_FRACTION,
) -> tuple[np.ndarray, np.ndarray, list, list]:

    rng = np.random.default_rng(config.SEED)
    unique = np.array(sorted(set(participants.tolist())))
    order = rng.permutation(len(unique))
    shuffled = unique[order]

    if len(unique) < 2:
        sys.exit(
            f"Only {len(unique)} participant(s) in the data. A participant-disjoint split is "
            "impossible.\nDownload more of the subset before building the dataset."
        )

    target = int(round(len(participants) * val_fraction))
    val_participants: list = []
    n_val = 0
    for p in shuffled:
        if n_val >= target:
            break
        val_participants.append(p)
        n_val += int(np.sum(participants == p))

    if not val_participants:
        val_participants = [shuffled[0]]
    if len(val_participants) >= len(unique):
        val_participants = list(shuffled[: max(1, len(unique) // 5)])

    val_set = set(val_participants)
    is_val = np.array([p in val_set for p in participants])

    train_idx = np.where(~is_val)[0]
    val_idx = np.where(is_val)[0]

    train_participants = [p for p in unique if p not in val_set]

    assert not (set(participants[train_idx].tolist()) & set(participants[val_idx].tolist())), \
        "participant leaked across the split"

    return train_idx, val_idx, train_participants, sorted(val_set)

def main() -> int:
    parser = argparse.ArgumentParser(description='parquet -> X/y arrays with a participant-disjoint split')
    parser.add_argument("--limit", type=int, default=None,
                        help=f"samples per class (default {config.MAX_SAMPLES_PER_CLASS})")
    args = parser.parse_args()

    config.ensure_dirs(config.ARTIFACT_DIR)

    if not os.path.exists(config.LABELS_JSON):
        sys.exit(
            f"{config.LABELS_JSON} not found. Run: python ml/lock_vocabulary.py\n"
            "The label order has to be frozen before any data is built against it."
        )
    with open(config.LABELS_JSON, "r", encoding="utf-8") as fh:
        labels = json.load(fh)
    if labels != list(config.VOCABULARY):
        sys.exit(
            "labels.json disagrees with config.VOCABULARY. Resolve before building:\n"
            f"  labels.json: {labels}\n  config     : {list(config.VOCABULARY)}"
        )
    label_to_index = {w: i for i, w in enumerate(labels)}

    manifest = load_manifest(args.limit)

    print(f"\nbuilding {len(manifest)} sequences ...")
    X = np.zeros((len(manifest), config.T, config.F), dtype=np.float32)
    y = np.zeros(len(manifest), dtype=np.int64)
    participants = np.empty(len(manifest), dtype=object)

    frame_counts: list[int] = []
    empty_sequences: list[str] = []
    started = time.time()

    for i, row in enumerate(manifest.itertuples(index=False)):
        window, info = sequence_to_window(row.local_path)
        X[i] = window
        y[i] = label_to_index[row.sign]
        participants[i] = row.participant_id
        frame_counts.append(info["raw_frames"])

        if info["frames_with_a_hand"] == 0:
            empty_sequences.append(row.path)

        if (i + 1) % 100 == 0 or (i + 1) == len(manifest):
            elapsed = time.time() - started
            print(f"  {i + 1}/{len(manifest)}  {(i + 1) / max(elapsed, 1e-9):.1f} seq/s")

    if not np.all(np.isfinite(X)):
        sys.exit("BUG: non-finite values in X. features.normalize_hand should make that "
                 "impossible -- do not train on this.")

    if empty_sequences:
        print(f"\n  {len(empty_sequences)} sequence(s) contain no detected hand in any frame "
              "(all-zero windows).")
        print("  Kept, because an all-zero window is a legitimate masked input, but if this "
              "count is\n  large the downloaded subset is suspect.")

    frame_counts_arr = np.array(frame_counts)
    print(f"\nframes per sequence before resampling: "
          f"min {frame_counts_arr.min()}, median {int(np.median(frame_counts_arr))}, "
          f"max {frame_counts_arr.max()}  (all resampled to {config.T})")
    print(f"  {int(np.sum(frame_counts_arr < config.T))} sequence(s) were shorter than "
          f"{config.T} and got zero-padded")

    train_idx, val_idx, train_p, val_p = participant_disjoint_split(participants, y)

    X_train, y_train = X[train_idx], y[train_idx]
    X_val, y_val = X[val_idx], y[val_idx]

    print("\nPARTICIPANT-DISJOINT SPLIT")
    print(f"  train: {len(train_idx):>5} samples from {len(train_p)} participants")
    print(f"  val  : {len(val_idx):>5} samples from {len(val_p)} participants "
          f"({len(val_idx) / len(y):.1%} of samples, target {config.VAL_FRACTION:.0%})")
    print(f"  overlap: {len(set(train_p) & set(val_p))} participants  (must be 0)")

    print("\nPER-CLASS COUNTS")
    print(f"  {'#':>2}  {'label':<10} {'total':>7} {'train':>7} {'val':>7}")
    per_class = {}
    starved = []
    for i, word in enumerate(labels):
        total = int(np.sum(y == i))
        tr = int(np.sum(y_train == i))
        va = int(np.sum(y_val == i))
        per_class[word] = {"total": total, "train": tr, "val": va}
        print(f"  {i:>2}  {word:<10} {total:>7} {tr:>7} {va:>7}")
        if va == 0 or tr == 0:
            starved.append(word)

    if starved:
        print(f"\n  WARNING: {starved} have no samples on one side of the split. "
              "Validation accuracy\n  for those classes is meaningless. More participants "
              "in the subset would fix it.")

    np.save(config.X_TRAIN_NPY, X_train)
    np.save(config.Y_TRAIN_NPY, y_train)
    np.save(config.X_VAL_NPY, X_val)
    np.save(config.Y_VAL_NPY, y_val)

    meta = {
        "labels": labels,
        "num_classes": len(labels),
        "timesteps": config.T,
        "features": config.F,
        "seed": config.SEED,
        "samples_total": int(len(y)),
        "samples_train": int(len(y_train)),
        "samples_val": int(len(y_val)),
        "val_fraction_target": config.VAL_FRACTION,
        "val_fraction_actual": float(len(y_val) / len(y)),
        "split": "participant-disjoint",
        "participants_train": [str(p) for p in train_p],
        "participants_val": [str(p) for p in val_p],
        "participant_overlap": len(set(train_p) & set(val_p)),
        "per_class": per_class,
        "frames_per_sequence": {
            "min": int(frame_counts_arr.min()),
            "median": int(np.median(frame_counts_arr)),
            "max": int(frame_counts_arr.max()),
            "shorter_than_T": int(np.sum(frame_counts_arr < config.T)),
        },
        "sequences_with_no_detected_hand": len(empty_sequences),
    }
    with open(config.DATASET_META_JSON, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, indent=2)

    print(f"\nwrote {config.ARTIFACT_DIR}\\{{X_train,y_train,X_val,y_val}}.npy")
    print(f"wrote {config.DATASET_META_JSON}")
    print(f"  X_train {X_train.shape}  X_val {X_val.shape}")
    print("\nNext: python ml/train.py")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
