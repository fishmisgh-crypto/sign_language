"""Ablation over the GISLR feature set, scored leave-participants-out.

THE BASELINE TO BEAT
    68.9% +/- 4.1%, six classes, 3-fold leave-participants-out over 21
    participants (docs/model_report.md). That is the only honestly measured
    number this project has, and it was produced by the v2 contract: both
    hands (126) plus a 9-point pose subset (27).

WHY LEAVE-PARTICIPANTS-OUT AND NOTHING ELSE
    A random split puts the same signer in train and validation. The model then
    scores its own training subjects and reports a number that collapses the
    moment a stranger uses the app. This project has already been burned twice
    by exactly that: a discredited 71.2% from one lucky split, and an image
    model reporting val_accuracy 1.0. Every number here holds out whole people.

WHAT IS BEING TESTED
    Each variant adds one signal. Reporting mean AND spread across folds
    matters as much as the mean: spread across held-out participants IS
    generalisation error, and `docs/model_report.md` already found a change
    that left the mean flat while cutting spread 2.7x. That was the better
    model.

Usage:  python ml/gislr_experiment.py [--folds 3] [--epochs 60]
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import gislr_features as gf  # noqa: E402

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts_gislr")
SEED = 42

VARIANTS = [
    # name                       lips   motion  pose
    ("hand only",                False, False,  False),
    ("hand + motion",            False, True,   False),
    ("hand + motion + arms",     False, True,   True),
    ("hand + motion + arms + lips", True, True, True),
]


def load_index():
    rows = []
    with io.open(os.path.join(DATA, "train.csv"), encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            p = os.path.join(DATA, r["path"])
            if os.path.exists(p):
                r["abs"] = p
                rows.append(r)
    return rows


def build(rows, use_lips, use_motion, use_pose, cache):
    key = (use_lips, use_motion, use_pose)
    if key in cache:
        return cache[key]
    X = np.stack([gf.extract(r["abs"], use_lips, use_motion, use_pose) for r in rows])
    cache[key] = X
    return X


def make_model(timesteps, features, classes):
    from tensorflow import keras

    # Deliberately small. 548 sequences over 6 classes cannot support a large
    # network, and the failure mode here is memorising 21 people rather than
    # learning 6 signs. Depthwise-separable 1D convolutions read local temporal
    # structure at a fraction of the parameters an equivalent GRU needs, and
    # unlike a recurrent layer they export to TFLite without the Flex delegate
    # that tflite_flutter cannot load on Android.
    inp = keras.layers.Input(shape=(timesteps, features))
    x = keras.layers.Masking(mask_value=0.0)(inp)
    x = keras.layers.Conv1D(128, 5, padding="same", activation="relu")(x)
    x = keras.layers.BatchNormalization()(x)
    x = keras.layers.SeparableConv1D(128, 5, padding="same", activation="relu")(x)
    x = keras.layers.BatchNormalization()(x)
    x = keras.layers.MaxPooling1D(2)(x)
    x = keras.layers.SeparableConv1D(192, 3, padding="same", activation="relu")(x)
    x = keras.layers.BatchNormalization()(x)
    x = keras.layers.GlobalAveragePooling1D()(x)
    x = keras.layers.Dropout(0.4)(x)
    x = keras.layers.Dense(96, activation="relu")(x)
    x = keras.layers.Dropout(0.3)(x)
    out = keras.layers.Dense(classes, activation="softmax")(x)

    m = keras.Model(inp, out)
    m.compile(optimizer=keras.optimizers.Adam(1e-3),
              loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    return m


def augment(X, rng):
    """Rotation, scale and time-shift in feature space.

    Small and geometric on purpose. The point is to make the model robust to
    how a person happens to be standing, not to invent signs that nobody made.
    """
    out = X.copy()
    n = len(out)
    # Global scale jitter, per sequence.
    out *= rng.uniform(0.9, 1.1, size=(n, 1, 1)).astype(np.float32)
    # Temporal roll: the same sign, started slightly earlier or later.
    for i in range(n):
        s = rng.integers(-3, 4)
        if s:
            out[i] = np.roll(out[i], s, axis=0)
    # Frame dropout: MediaPipe loses the hand constantly, so train for it.
    mask = rng.random((n, out.shape[1], 1)) > 0.08
    return out * mask


def run(rows, X, y, groups, folds, epochs, label):
    from tensorflow import keras

    keras.utils.set_random_seed(SEED)
    people = np.array(sorted(set(groups)))
    rng = np.random.default_rng(SEED)
    rng.shuffle(people)
    chunks = np.array_split(people, folds)

    scores = []
    for f, held in enumerate(chunks):
        held = set(held.tolist())
        va = np.array([i for i, g in enumerate(groups) if g in held])
        tr = np.array([i for i, g in enumerate(groups) if g not in held])

        Xtr = augment(X[tr], np.random.default_rng(SEED + f))
        model = make_model(X.shape[1], X.shape[2], len(set(y)))
        model.fit(
            np.concatenate([X[tr], Xtr]), np.concatenate([y[tr], y[tr]]),
            validation_data=(X[va], y[va]),
            epochs=epochs, batch_size=32, verbose=0,
            callbacks=[keras.callbacks.EarlyStopping(
                monitor="val_accuracy", patience=15, restore_best_weights=True)],
        )
        acc = float(model.evaluate(X[va], y[va], verbose=0)[1])
        scores.append(acc)
        print(f"    fold {f + 1}: {acc:.3f}  ({len(tr)} train / {len(va)} val, "
              f"{len(held)} held-out people)")

    mean, sd = float(np.mean(scores)), float(np.std(scores))
    print(f"  {label}: {mean:.3f} +/- {sd:.3f}")
    return mean, sd, scores


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--folds", type=int, default=3)
    ap.add_argument("--epochs", type=int, default=60)
    args = ap.parse_args()

    rows = load_index()
    if not rows:
        print("no sequences found on disk", file=sys.stderr)
        return 1

    labels = sorted({r["sign"] for r in rows})
    y = np.array([labels.index(r["sign"]) for r in rows], dtype=np.int32)
    groups = [r["participant_id"] for r in rows]

    print(f"sequences   : {len(rows)}")
    print(f"classes     : {len(labels)}  {labels}")
    print(f"participants: {len(set(groups))}")
    print(f"split       : {args.folds}-fold leave-participants-out")
    print(f"baseline    : 0.689 +/- 0.041  (v2 contract, docs/model_report.md)\n")

    cache, results = {}, []
    for name, lips, motion, pose in VARIANTS:
        width = gf.feature_width(lips, motion, pose)
        print(f"[{name}]  {width} features/frame")
        t0 = time.time()
        X = build(rows, lips, motion, pose, cache)
        mean, sd, scores = run(rows, X, y, groups, args.folds, args.epochs, name)
        results.append({
            "variant": name, "features": width,
            "mean": mean, "std": sd, "folds": scores,
            "seconds": round(time.time() - t0),
        })
        print()

    results.sort(key=lambda r: -r["mean"])
    best = results[0]
    print("=" * 66)
    print(f"{'variant':<30}{'feat':>6}{'mean':>9}{'spread':>9}")
    for r in results:
        print(f"{r['variant']:<30}{r['features']:>6}{r['mean']:>9.3f}{r['std']:>9.3f}")
    print("=" * 66)
    print(f"baseline (v2 contract, 153 feat)      0.689    0.041")
    delta = best["mean"] - 0.689
    print(f"best variant beats baseline by {delta:+.3f} "
          f"({'better' if delta > 0 else 'WORSE'})")

    os.makedirs(OUT, exist_ok=True)
    with io.open(os.path.join(OUT, "ablation.json"), "w", encoding="utf-8") as fh:
        json.dump({
            "sequences": len(rows), "classes": labels,
            "participants": len(set(groups)),
            "split": f"{args.folds}-fold leave-participants-out",
            "baseline": {"mean": 0.689, "std": 0.041, "source": "docs/model_report.md"},
            "results": results,
        }, fh, indent=2)
    print(f"\nwrote {os.path.join(OUT, 'ablation.json')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
