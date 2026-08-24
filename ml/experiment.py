from __future__ import annotations

import os, sys, glob, json, time
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config
import build_dataset as B

OUT = os.path.join(config.ML_DIR, "artifacts_interim")
MIN_PER_CLASS = 50
N_FOLDS = 3
EPOCHS = int(os.environ.get("EPOCHS", 45))

def add_velocity(X: np.ndarray) -> np.ndarray:

    d = np.diff(X, axis=1, prepend=X[:, :1, :])

    missing = (X == 0.0)
    d[missing] = 0.0
    d[np.roll(missing, 1, axis=1)] = 0.0
    return np.concatenate([X, d], axis=2).astype(np.float32)

def time_warp(x: np.ndarray, rng) -> np.ndarray:

    T = x.shape[0]
    factor = rng.uniform(0.75, 1.35)
    src = np.clip(np.linspace(0, T - 1, T) * factor, 0, T - 1)
    lo = np.floor(src).astype(int); hi = np.ceil(src).astype(int)
    w = (src - lo)[:, None]
    return ((1 - w) * x[lo] + w * x[hi]).astype(np.float32)

def augment(X, rng, warp: bool):
    out = X.copy()
    n_pts = out.shape[2] // config.NUM_COORDS
    for i in range(len(out)):
        a = rng.uniform(-config.AUG_ROTATION_RADIANS, config.AUG_ROTATION_RADIANS, 3)
        cx, sx = np.cos(a[0]), np.sin(a[0]); cy, sy = np.cos(a[1]), np.sin(a[1])
        cz, sz = np.cos(a[2]), np.sin(a[2])
        R = (np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]) @
             np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]) @
             np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])).astype(np.float32)
        pts = out[i].reshape(out.shape[1], n_pts, config.NUM_COORDS)
        rot = pts @ R.T
        rot[np.all(pts == 0.0, axis=2)] = 0.0
        out[i] = rot.reshape(out.shape[1], out.shape[2])
        if warp:
            out[i] = time_warp(out[i], rng)
    out[rng.random((len(out), out.shape[1])) < config.AUG_FRAME_DROPOUT_P] = 0.0
    return out

def build(n_classes, T, F, big=True, l2=0.0):
    from tensorflow import keras
    from tensorflow.keras import layers, regularizers
    reg = regularizers.l2(l2) if l2 else None
    u1, u2 = (128, 64) if big else (64, 32)
    m = keras.Sequential([
        keras.Input(shape=(T, F), dtype="float32"),
        layers.Masking(mask_value=0.0),
        layers.Bidirectional(layers.GRU(u1, return_sequences=True, unroll=True,
                                        kernel_regularizer=reg)),
        layers.Dropout(0.3),
        layers.GRU(u2, unroll=True, kernel_regularizer=reg),
        layers.Dropout(0.3),
        layers.Dense(64, activation="relu", kernel_regularizer=reg),
        layers.Dense(n_classes, activation="softmax"),
    ])
    m.compile(optimizer=keras.optimizers.Adam(config.LEARNING_RATE),
              loss="categorical_crossentropy", metrics=["accuracy"])
    return m

def main() -> int:
    from tensorflow import keras
    os.makedirs(OUT, exist_ok=True)
    tr = pd.read_csv(os.path.join(config.DATA_DIR, "train.csv"))
    ids = {int(os.path.basename(f)[:-8])
           for f in glob.glob(os.path.join(config.DATA_DIR, "train_landmark_files", "*", "*.parquet"))}
    df = tr[tr["sequence_id"].isin(ids) & tr["sign"].isin(config.VOCABULARY)]
    counts = df["sign"].value_counts()
    labels = sorted(counts[counts >= MIN_PER_CLASS].index)
    df = df[df["sign"].isin(labels)].reset_index(drop=True)
    idx = {s: i for i, s in enumerate(labels)}
    print(f"{len(labels)} classes, {len(df)} sequences, {df['participant_id'].nunique()} participants")

    X = np.zeros((len(df), config.T, config.F), dtype=np.float32)
    y = np.zeros(len(df), dtype=np.int64)
    parts = np.empty(len(df), dtype=object)
    for i, r in enumerate(df.itertuples(index=False)):
        X[i], _ = B.sequence_to_window(os.path.join(config.DATA_DIR, r.path))
        y[i] = idx[r.sign]; parts[i] = r.participant_id
    print("features built\n")

    uniq = sorted(set(parts))
    rng0 = np.random.default_rng(config.SEED)
    order = list(uniq); rng0.shuffle(order)
    folds = [order[i::N_FOLDS] for i in range(N_FOLDS)]

    configs = [
        ("A baseline",            False, False, True,  0.0),
        ("B +velocity",           True,  False, True,  0.0),
        ("C +vel +warp +small",   True,  True,  False, 1e-4),
    ]
    results = {}
    for name, vel, warp, big, l2 in configs:
        Xf = add_velocity(X) if vel else X
        accs = []
        for k, va_p in enumerate(folds):
            va = np.array([p in set(va_p) for p in parts])
            Xtr, ytr, Xva, yva = Xf[~va], y[~va], Xf[va], y[va]
            rng = np.random.default_rng(config.SEED + k)
            net = build(len(labels), Xf.shape[1], Xf.shape[2], big, l2)
            best = 0.0
            for ep in range(EPOCHS):
                Xa = augment(Xtr, rng, warp)
                net.fit(Xa, keras.utils.to_categorical(ytr, len(labels)),
                        batch_size=config.BATCH_SIZE, epochs=1, verbose=0)
                acc = net.evaluate(Xva, keras.utils.to_categorical(yva, len(labels)),
                                   verbose=0)[1]
                best = max(best, acc)
            accs.append(best)
            print(f"  {name:22s} fold {k+1}/{N_FOLDS}  val {best:.3f}  "
                  f"(train {len(Xtr)}, val {len(Xva)}, {len(va_p)} held-out participants)",
                  flush=True)
        results[name] = accs
        print(f"  {name:22s} MEAN {np.mean(accs):.3f} +/- {np.std(accs):.3f}\n", flush=True)

    print("=" * 62)
    base = np.mean(results["A baseline"])
    for name, accs in results.items():
        m = np.mean(accs)
        delta = "" if name.startswith("A") else f"   {m-base:+.3f} vs baseline"
        print(f"  {name:22s} {m:.1%} +/- {np.std(accs):.1%}{delta}")
    json.dump({k: [float(a) for a in v] for k, v in results.items()},
              open(os.path.join(OUT, "experiment_results.json"), "w"), indent=2)
    print(f"\nwrote {OUT}/experiment_results.json")
    return 0

if __name__ == "__main__":
    sys.exit(main())
