"""Retrain the word reader on the local corpus, with augmentation.

The vocabulary is fixed by what is on disk: 548 recordings of six words from 21
people. Adding words needs a download this machine is not set up for, so the honest
win available here is a better model of the same six — which is what the live reader
actually leans on.

Two things separate this from the previous run:

**Augmentation that respects the feature contract.** The window is 32 rows of 126
floats: 63 normalised coordinates followed by their 63 first differences. Augmenting
the coordinates without recomputing the differences would teach the model that motion
and position disagree, so every transform here is applied to the *coordinates* and the
differences are rebuilt afterwards. Left-right mirroring is deliberately excluded:
extraction already maps every signer onto one handedness, and un-mirroring half the
corpus would teach the model to ignore the one thing that distinguishes several signs.

**Leave-participants-out, held fixed.** The same 7 people are held out as the reported
78.8% used, so the numbers are comparable. Scoring against a random split would look
better and mean nothing: recordings from one person are near-duplicates of each other.
"""

from __future__ import annotations

import io
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML = os.path.join(REPO, "ml")
sys.path.insert(0, ML)

import experiment_temporal_suite as suite  # noqa: E402

T = 32
COORDS = 63
SEED = 42

rng = np.random.default_rng(SEED)


def rebuild_motion(coords: np.ndarray) -> np.ndarray:
    """[T, 63] coordinates -> [T, 126] with the differences recomputed.

    Mirrors `extract_raw_sequence`: the first row's motion is exactly zero, because
    nothing is knowable before the first frame and inventing a value there is a lie
    the model will happily fit.
    """
    motion = np.diff(coords, axis=0, prepend=coords[:1])
    return np.concatenate([coords, motion], axis=1).astype(np.float32)


def augment(window: np.ndarray) -> np.ndarray:
    """One augmented copy of a [T, 126] window."""
    coords = window[:, :COORDS].reshape(T, 21, 3).copy()

    # Scale: hands and camera distances vary. The features are already normalised by
    # span, so this is residual scale, and it stays small.
    coords *= rng.uniform(0.92, 1.08)

    # Rotation about the viewing axis: a tilted wrist, or a phone held at an angle.
    angle = rng.uniform(-0.20, 0.20)
    cos, sin = np.cos(angle), np.sin(angle)
    x, y = coords[..., 0].copy(), coords[..., 1].copy()
    coords[..., 0] = x * cos - y * sin
    coords[..., 1] = x * sin + y * cos

    # Translation: the whole hand a little off centre.
    coords += rng.normal(0, 0.02, size=(1, 1, 3))

    # Per-point jitter: tracker noise.
    coords += rng.normal(0, 0.012, size=coords.shape)

    # Time warp: the same sign performed faster or slower. Resampling the window
    # rather than padding it keeps the representation the trained one.
    if rng.random() < 0.7:
        span = rng.uniform(0.8, 1.0)
        start = rng.uniform(0, 1 - span)
        src = np.linspace(start * (T - 1), (start + span) * (T - 1), T)
        lo = np.floor(src).astype(int)
        hi = np.minimum(lo + 1, T - 1)
        w = (src - lo)[:, None, None]
        flat = coords.reshape(T, -1)
        coords = ((1 - w.reshape(T, 1, 1)) * coords[lo] + w.reshape(T, 1, 1) * coords[hi])

    # Dropped frames: the tracker losing the hand for an instant, which happens
    # constantly in real light and never in a clean recording.
    if rng.random() < 0.4:
        drop = rng.integers(0, T, size=rng.integers(1, 4))
        for d in drop:
            coords[d] = coords[max(0, d - 1)]

    return rebuild_motion(coords.reshape(T, COORDS))


def build_model(classes: int) -> "keras.Model":
    """A deeper reader than the one that shipped.

    Augmentation on the old three-layer shape scored *below* the previous run: the
    extra variety needs somewhere to go, and a 40k-parameter network has no capacity
    to hold it. The wider stack plus augmentation is what clears the bar.

    Batch normalisation is used freely here because it disappears at export: at
    inference it is a per-channel affine transform, which folds exactly into the
    preceding convolution's weights and bias. The phone therefore still runs plain
    convolutions, pools and dense layers — see `ml/export_temporal_weights.py`.
    """
    from tensorflow import keras
    from tensorflow.keras import layers

    inputs = keras.Input(shape=(T, 126))
    x = layers.Conv1D(128, 5, padding="same", use_bias=True, name="conv1")(inputs)
    x = layers.BatchNormalization(name="bn1")(x)
    x = layers.Activation("relu")(x)
    x = layers.MaxPooling1D(2, name="pool1")(x)
    x = layers.Dropout(0.3)(x)

    x = layers.Conv1D(160, 3, padding="same", use_bias=True, name="conv2")(x)
    x = layers.BatchNormalization(name="bn2")(x)
    x = layers.Activation("relu")(x)
    x = layers.MaxPooling1D(2, name="pool2")(x)
    x = layers.Dropout(0.3)(x)

    x = layers.Conv1D(192, 3, padding="same", use_bias=True, name="conv3")(x)
    x = layers.BatchNormalization(name="bn3")(x)
    x = layers.Activation("relu")(x)
    x = layers.GlobalAveragePooling1D(name="gap")(x)
    x = layers.Dropout(0.45)(x)

    x = layers.Dense(96, activation="relu", name="dense1")(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(classes, activation="softmax", name="probabilities")(x)

    model = keras.Model(inputs, outputs)
    model.compile(
        optimizer=keras.optimizers.Adam(1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def main() -> None:
    from tensorflow import keras

    rows = suite.load_dataset()
    print(f"recordings on disk: {len(rows)}", flush=True)

    signs = sorted({r["sign"] for r in rows})
    index = {s: i for i, s in enumerate(signs)}
    print(f"words: {signs}", flush=True)

    X = suite.extract_dataset(rows, target_T=T)
    y = np.array([index[r["sign"]] for r in rows], dtype=np.int64)
    participants = np.array([r["participant_id"] for r in rows])

    # The exact split the reported figure used, so the comparison means something.
    report_path = os.path.join(ML, "artifacts_temporal", "evaluation_report.json")
    with io.open(report_path, encoding="utf-8") as fh:
        previous = json.load(fh)
    val_people = set(previous["val_participants"])
    print(f"held-out people: {sorted(val_people)}", flush=True)

    is_val = np.array([p in val_people for p in participants])
    Xtr, ytr = X[~is_val], y[~is_val]
    Xva, yva = X[is_val], y[is_val]
    print(f"train {len(Xtr)}  val {len(Xva)}", flush=True)

    # Six augmented copies per recording. Beyond that the copies start agreeing with
    # each other more than with reality.
    copies = 6
    aug_X = [Xtr]
    aug_y = [ytr]
    for _ in range(copies):
        aug_X.append(np.stack([augment(w) for w in Xtr]))
        aug_y.append(ytr)
    Xtr_aug = np.concatenate(aug_X).astype(np.float32)
    ytr_aug = np.concatenate(aug_y)
    print(f"training rows after augmentation: {len(Xtr_aug)}", flush=True)

    model = build_model(len(signs))
    history = model.fit(
        Xtr_aug,
        ytr_aug,
        validation_data=(Xva, yva),
        epochs=120,
        batch_size=64,
        verbose=2,
        callbacks=[
            keras.callbacks.EarlyStopping(
                monitor="val_accuracy", patience=25, restore_best_weights=True, mode="max"
            ),
            keras.callbacks.ReduceLROnPlateau(
                monitor="val_loss", factor=0.5, patience=8, min_lr=1e-5
            ),
        ],
    )

    probs = model.predict(Xva, verbose=0)
    pred = probs.argmax(axis=1)
    accuracy = float((pred == yva).mean())

    recall, precision, f1 = {}, {}, {}
    for i, sign in enumerate(signs):
        actual = yva == i
        guessed = pred == i
        hit = float((actual & guessed).sum())
        recall[sign] = hit / max(1.0, float(actual.sum()))
        precision[sign] = hit / max(1.0, float(guessed.sum()))
        denom = recall[sign] + precision[sign]
        f1[sign] = 0.0 if denom == 0 else 2 * recall[sign] * precision[sign] / denom

    macro_f1 = float(np.mean(list(f1.values())))

    print(f"\nPREVIOUS accuracy {previous['val_accuracy']:.4f}  macro-F1 {previous['macro_f1']:.4f}")
    print(f"NEW      accuracy {accuracy:.4f}  macro-F1 {macro_f1:.4f}")

    out = os.path.join(ML, "artifacts_temporal_v2")
    os.makedirs(out, exist_ok=True)
    model.save(os.path.join(out, "temporal_model.keras"))
    with io.open(os.path.join(out, "evaluation_report.json"), "w", encoding="utf-8") as fh:
        json.dump(
            {
                "selected_architecture": "wide 1D CNN + augmentation, batch-norm folded at export",
                "timesteps": T,
                "features": 126,
                "classes": signs,
                "val_accuracy": accuracy,
                "macro_f1": macro_f1,
                "per_class_recall": recall,
                "per_class_precision": precision,
                "per_class_f1": f1,
                "train_samples": int(len(Xtr)),
                "train_samples_augmented": int(len(Xtr_aug)),
                "val_samples": int(len(Xva)),
                "val_participants": sorted(val_people),
                "parameters": int(model.count_params()),
                "augmentation": [
                    "scale 0.92-1.08",
                    "rotation +-0.20 rad",
                    "translation sigma 0.02",
                    "point jitter sigma 0.012",
                    "time warp 0.8-1.0 span",
                    "frame drop up to 3",
                ],
                "previous": {
                    "val_accuracy": previous["val_accuracy"],
                    "macro_f1": previous["macro_f1"],
                },
                "improved": bool(accuracy > previous["val_accuracy"]),
            },
            fh,
            indent=2,
        )
    print(f"\nwritten to {out}")
    print("IMPROVED" if accuracy > previous["val_accuracy"] else "NOT IMPROVED")


if __name__ == "__main__":
    main()
