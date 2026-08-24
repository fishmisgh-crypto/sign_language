from __future__ import annotations

import json
import os
import sys
import glob
import time

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config
import build_dataset as B

OUT = os.path.join(config.ML_DIR, "artifacts_interim")
MIN_PER_CLASS = 50

def main() -> int:
    os.makedirs(OUT, exist_ok=True)
    tr = pd.read_csv(os.path.join(config.DATA_DIR, "train.csv"))
    on_disk = {
        int(os.path.basename(f)[:-len(".parquet")])
        for f in glob.glob(os.path.join(config.DATA_DIR, "train_landmark_files", "*", "*.parquet"))
    }
    df = tr[tr["sequence_id"].isin(on_disk) & tr["sign"].isin(config.VOCABULARY)].copy()
    counts = df["sign"].value_counts()
    usable = sorted(counts[counts >= MIN_PER_CLASS].index)
    if len(usable) < 2:
        print(f"Only {len(usable)} class(es) have >= {MIN_PER_CLASS} samples. Nothing to train.")
        return 1

    df = df[df["sign"].isin(usable)].reset_index(drop=True)
    labels = usable
    idx = {s: i for i, s in enumerate(labels)}
    print(f"INTERIM RUN — {len(labels)} classes with >= {MIN_PER_CLASS} samples on disk")
    for s in labels:
        print(f"  {s:10s} {int(counts[s]):4d}")
    print(f"  total {len(df)} sequences, {df['participant_id'].nunique()} participants\n")

    df["local_path"] = df["path"].map(lambda p: os.path.join(config.DATA_DIR, p))
    X = np.zeros((len(df), config.T, config.F), dtype=np.float32)
    y = np.zeros(len(df), dtype=np.int64)
    parts = np.empty(len(df), dtype=object)
    t0 = time.time()
    for i, row in enumerate(df.itertuples(index=False)):
        X[i], _ = B.sequence_to_window(row.local_path)
        y[i] = idx[row.sign]
        parts[i] = row.participant_id
        if (i + 1) % 150 == 0:
            print(f"  built {i+1}/{len(df)}  {(i+1)/(time.time()-t0):.0f} seq/s")
    assert np.all(np.isfinite(X)), "non-finite values in X"

    tr_i, va_i, tr_p, va_p = B.participant_disjoint_split(parts, y)
    print(f"\nsplit: train {len(tr_i)} ({len(tr_p)} participants) | "
          f"val {len(va_i)} ({len(va_p)} participants)")
    assert not (set(parts[tr_i]) & set(parts[va_i])), "participant leaked across split"

    import model as M
    from tensorflow import keras

    net = M.build_model(num_classes=len(labels))
    Ytr = keras.utils.to_categorical(y[tr_i], len(labels))
    Yva = keras.utils.to_categorical(y[va_i], len(labels))

    hist = net.fit(
        X[tr_i], Ytr,
        validation_data=(X[va_i], Yva),
        epochs=int(os.environ.get("EPOCHS", 60)),
        batch_size=config.BATCH_SIZE,
        verbose=2,
        callbacks=[keras.callbacks.EarlyStopping(
            monitor="val_accuracy", patience=config.EARLY_STOPPING_PATIENCE,
            restore_best_weights=True, mode="max")],
    )
    best = float(np.max(hist.history["val_accuracy"]))
    chance = 1.0 / len(labels)

    pred = np.argmax(net.predict(X[va_i], verbose=0), axis=1)
    true = y[va_i]
    cm = np.zeros((len(labels), len(labels)), dtype=int)
    for t, p in zip(true, pred):
        cm[t, p] += 1

    print(f"\n{'':10s} " + " ".join(f"{s[:6]:>6s}" for s in labels) + "   recall")
    for i, s in enumerate(labels):
        rec = cm[i, i] / max(cm[i].sum(), 1)
        print(f"  {s:8s} " + " ".join(f"{v:6d}" for v in cm[i]) + f"   {rec:.2f}")

    print(f"\nBEST VAL ACCURACY {best:.2%}   (chance {chance:.2%}, {len(labels)} classes)")
    print(f"GATE {'MET' if best >= config.TARGET_VAL_ACCURACY else 'NOT MET'} "
          f"(target {config.TARGET_VAL_ACCURACY:.0%})")

    net.save(os.path.join(OUT, "model_interim.keras"))
    json.dump({"labels": labels, "val_accuracy": best, "n_train": int(len(tr_i)),
               "n_val": int(len(va_i)), "train_participants": [int(p) for p in tr_p],
               "val_participants": [int(p) for p in va_p],
               "confusion_matrix": cm.tolist()},
              open(os.path.join(OUT, "interim_report.json"), "w"), indent=2)
    print(f"\nwrote {OUT}/model_interim.keras and interim_report.json")
    print("NOTE: app/assets/models/ untouched — still locked to the 40-word vocabulary.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
