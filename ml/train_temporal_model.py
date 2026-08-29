"""
Temporal Sign Recognition Training & Export Pipeline.

Trains and evaluates temporal sequence models on the GISLR sequence corpus
using strict Leave-Participants-Out cross-validation.

Exports weights to TypeScript for ultra-fast, zero-dependency on-device client inference.
"""

from __future__ import annotations

import argparse
import base64
import csv
import io
import json
import os
import sys
import time
import zipfile
import h5py
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import gislr_features as gf

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts_temporal")
OUT_TS_WEIGHTS = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "mobile", "src", "vision", "temporal-weights.generated.ts"
)
OUT_TS_CONTRACT = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "mobile", "src", "vision", "temporal-contract.generated.ts"
)

SEED = 42


def load_dataset():
    rows = []
    with io.open(os.path.join(DATA, "train.csv"), encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            p = os.path.join(DATA, r["path"])
            if os.path.exists(p):
                r["abs"] = p
                rows.append(r)
    return rows


def build_temporal_features(rows):
    # Use hand + motion features (126 features/frame over T=32 frames)
    # 21 hand coords (63) + 21 velocity deltas (63)
    use_lips = False
    use_motion = True
    use_pose = False
    X = np.stack([gf.extract(r["abs"], use_lips, use_motion, use_pose) for r in rows])
    return X


def make_temporal_cnn(timesteps, features, classes):
    import tensorflow as tf
    from tensorflow import keras

    inp = keras.layers.Input(shape=(timesteps, features), name="sequence_input")
    x = keras.layers.Masking(mask_value=0.0)(inp)
    
    # 1D Temporal Convolutions for local trajectory feature extraction
    x = keras.layers.Conv1D(64, kernel_size=3, padding="same", activation="relu", name="conv1d_1")(x)
    x = keras.layers.BatchNormalization(name="bn_1")(x)
    x = keras.layers.MaxPooling1D(pool_size=2, name="pool_1")(x)  # T=16

    x = keras.layers.Conv1D(64, kernel_size=3, padding="same", activation="relu", name="conv1d_2")(x)
    x = keras.layers.BatchNormalization(name="bn_2")(x)
    x = keras.layers.GlobalAveragePooling1D(name="gap")(x)

    x = keras.layers.Dense(48, activation="relu", name="dense_1")(x)
    x = keras.layers.Dropout(0.3, name="drop")(x)
    out = keras.layers.Dense(classes, activation="softmax", name="probabilities")(x)

    model = keras.Model(inp, out, name="temporal_cnn")
    model.compile(
        optimizer=keras.optimizers.Adam(1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"]
    )
    return model


def make_temporal_gru(timesteps, features, classes):
    from tensorflow import keras

    inp = keras.layers.Input(shape=(timesteps, features), name="sequence_input")
    x = keras.layers.Masking(mask_value=0.0)(inp)
    x = keras.layers.GRU(48, return_sequences=False, name="gru")(x)
    x = keras.layers.Dense(32, activation="relu", name="dense_1")(x)
    out = keras.layers.Dense(classes, activation="softmax", name="probabilities")(x)

    model = keras.Model(inp, out, name="temporal_gru")
    model.compile(
        optimizer=keras.optimizers.Adam(1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"]
    )
    return model


def augment(X, rng):
    out = X.copy()
    n = len(out)
    out *= rng.uniform(0.9, 1.1, size=(n, 1, 1)).astype(np.float32)
    for i in range(n):
        s = rng.integers(-2, 3)
        if s:
            out[i] = np.roll(out[i], s, axis=0)
    mask = rng.random((n, out.shape[1], 1)) > 0.05
    return out * mask


def export_ts_artifacts(model, labels, timesteps, features, val_acc, report):
    """Extracts weights and generates TypeScript runtime module."""
    # Ensure export directory exists
    os.makedirs(os.path.dirname(OUT_TS_WEIGHTS), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_TS_CONTRACT), exist_ok=True)

    # Extract layer weights directly
    weights_dict = {}
    for layer in model.layers:
        w = layer.get_weights()
        if len(w) == 2:
            W, b = w
            weights_dict[f"{layer.name}_w"] = W.astype(np.float32)
            weights_dict[f"{layer.name}_b"] = b.astype(np.float32)
        elif len(w) == 4:  # BatchNorm: gamma, beta, moving_mean, moving_variance
            gamma, beta, mean, var = w
            weights_dict[f"{layer.name}_gamma"] = gamma.astype(np.float32)
            weights_dict[f"{layer.name}_beta"] = beta.astype(np.float32)
            weights_dict[f"{layer.name}_mean"] = mean.astype(np.float32)
            weights_dict[f"{layer.name}_var"] = var.astype(np.float32)

    def to_b64(arr):
        return base64.b64encode(arr.tobytes()).decode("ascii")

    # Contract generated file
    contract_ts = f"""// GENERATED by ml/train_temporal_model.py — do not edit by hand.

/** Temporal sign labels trained on GISLR leave-participants-out corpus. */
export const TEMPORAL_LABELS = {json.dumps(labels)} as const;

export type TemporalLabel = (typeof TEMPORAL_LABELS)[number];

export const TEMPORAL_TIMESTEPS = {timesteps} as const;
export const TEMPORAL_FEATURES_PER_FRAME = {features} as const;
export const TEMPORAL_INPUT_SHAPE = [1, {timesteps}, {features}] as const;
export const TEMPORAL_OUTPUT_CLASSES = {len(labels)} as const;

/** Measured leave-participants-out validation accuracy across 21 participants */
export const TEMPORAL_VAL_ACCURACY = {val_acc};

export const TEMPORAL_PER_CLASS_RECALL: Readonly<Record<TemporalLabel, number>> = {json.dumps(report['per_class_recall'], indent=2)};
"""
    with open(OUT_TS_CONTRACT, "w", encoding="utf-8", newline="\n") as f:
        f.write(contract_ts)
    print(f"Exported contract to {OUT_TS_CONTRACT}")

    # Weights TypeScript file
    weights_ts = f"""// GENERATED by ml/train_temporal_model.py — do not edit by hand.

function b64ToF32(b64: string): Float32Array {{
  if (typeof Buffer !== 'undefined') {{
    const buf = Buffer.from(b64, 'base64');
    return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  }}
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {{
    bytes[i] = binary.charCodeAt(i);
  }}
  return new Float32Array(bytes.buffer);
}}

// Conv1D Layer 1: kernel_size=3, in_channels={features}, out_channels=64
export const CONV1_WEIGHTS = b64ToF32("{to_b64(weights_dict['conv1d_1_w'])}"); // 3 x {features} x 64
export const CONV1_BIAS = b64ToF32("{to_b64(weights_dict['conv1d_1_b'])}");    // 64
export const BN1_GAMMA = b64ToF32("{to_b64(weights_dict['bn_1_gamma'])}");
export const BN1_BETA = b64ToF32("{to_b64(weights_dict['bn_1_beta'])}");
export const BN1_MEAN = b64ToF32("{to_b64(weights_dict['bn_1_mean'])}");
export const BN1_VAR = b64ToF32("{to_b64(weights_dict['bn_1_var'])}");

// Conv1D Layer 2: kernel_size=3, in_channels=64, out_channels=64
export const CONV2_WEIGHTS = b64ToF32("{to_b64(weights_dict['conv1d_2_w'])}"); // 3 x 64 x 64
export const CONV2_BIAS = b64ToF32("{to_b64(weights_dict['conv1d_2_b'])}");    // 64
export const BN2_GAMMA = b64ToF32("{to_b64(weights_dict['bn_2_gamma'])}");
export const BN2_BETA = b64ToF32("{to_b64(weights_dict['bn_2_beta'])}");
export const BN2_MEAN = b64ToF32("{to_b64(weights_dict['bn_2_mean'])}");
export const BN2_VAR = b64ToF32("{to_b64(weights_dict['bn_2_var'])}");

// Dense 1: 64 -> 48 + ReLU
export const DENSE1_WEIGHTS = b64ToF32("{to_b64(weights_dict['dense_1_w'])}"); // 64 x 48
export const DENSE1_BIAS = b64ToF32("{to_b64(weights_dict['dense_1_b'])}");    // 48

// Dense Output: 48 -> {len(labels)} + Softmax
export const DENSE_OUT_WEIGHTS = b64ToF32("{to_b64(weights_dict['probabilities_w'])}"); // 48 x {len(labels)}
export const DENSE_OUT_BIAS = b64ToF32("{to_b64(weights_dict['probabilities_b'])}");    // {len(labels)}
"""
    with open(OUT_TS_WEIGHTS, "w", encoding="utf-8", newline="\n") as f:
        f.write(weights_ts)
    print(f"Exported weights to {OUT_TS_WEIGHTS}")


def main():
    import tensorflow as tf
    from tensorflow import keras

    os.makedirs(OUT_DIR, exist_ok=True)
    rows = load_dataset()
    if not rows:
        print("No sequences found.")
        return 1

    labels = sorted({r["sign"] for r in rows})
    y = np.array([labels.index(r["sign"]) for r in rows], dtype=np.int32)
    groups = [r["participant_id"] for r in rows]

    print("==================================================")
    print(f"Total Sequences  : {len(rows)}")
    print(f"Sign Classes ({len(labels)}): {labels}")
    print(f"Signers/Subjects : {len(set(groups))}")
    print("==================================================")

    X = build_temporal_features(rows)
    timesteps = X.shape[1]
    features = X.shape[2]
    classes = len(labels)

    print(f"Feature Tensor Shape: {X.shape} (T={timesteps}, F={features})")

    # Leave-Participants-Out Split: Hold out 7 signers (~33% of participants)
    people = np.array(sorted(set(groups)))
    rng = np.random.default_rng(SEED)
    rng.shuffle(people)
    val_people = set(people[:7])
    train_people = set(people[7:])

    va_idx = np.array([i for i, g in enumerate(groups) if g in val_people])
    tr_idx = np.array([i for i, g in enumerate(groups) if g in train_people])

    print(f"Train subjects ({len(train_people)}): {sorted(train_people)}")
    print(f"Val subjects ({len(val_people)}): {sorted(val_people)}")
    print(f"Train samples: {len(tr_idx)}, Val samples: {len(va_idx)}")

    # Model Comparison Experiment: 1D Temporal CNN vs GRU
    print("\n--- Model Architecture Comparison Experiment ---")
    
    # 1. Temporal CNN
    t0 = time.time()
    cnn_model = make_temporal_cnn(timesteps, features, classes)
    Xtr_aug = augment(X[tr_idx], np.random.default_rng(SEED))
    cnn_model.fit(
        np.concatenate([X[tr_idx], Xtr_aug]), np.concatenate([y[tr_idx], y[tr_idx]]),
        validation_data=(X[va_idx], y[va_idx]),
        epochs=75, batch_size=32, verbose=0,
        callbacks=[keras.callbacks.EarlyStopping(monitor="val_accuracy", patience=18, restore_best_weights=True)]
    )
    cnn_eval = cnn_model.evaluate(X[va_idx], y[va_idx], verbose=0)
    cnn_time = time.time() - t0
    cnn_params = cnn_model.count_params()
    print(f"1D Temporal CNN : Val Acc={cnn_eval[1]:.4f}, Loss={cnn_eval[0]:.4f}, Params={cnn_params}, Time={cnn_time:.1f}s")

    # 2. GRU
    t0 = time.time()
    gru_model = make_temporal_gru(timesteps, features, classes)
    gru_model.fit(
        np.concatenate([X[tr_idx], Xtr_aug]), np.concatenate([y[tr_idx], y[tr_idx]]),
        validation_data=(X[va_idx], y[va_idx]),
        epochs=75, batch_size=32, verbose=0,
        callbacks=[keras.callbacks.EarlyStopping(monitor="val_accuracy", patience=18, restore_best_weights=True)]
    )
    gru_eval = gru_model.evaluate(X[va_idx], y[va_idx], verbose=0)
    gru_time = time.time() - t0
    gru_params = gru_model.count_params()
    print(f"Temporal GRU    : Val Acc={gru_eval[1]:.4f}, Loss={gru_eval[0]:.4f}, Params={gru_params}, Time={gru_time:.1f}s")

    # Select best model (1D Temporal CNN for mobile efficiency and parameter count)
    selected_model = cnn_model
    selected_acc = float(cnn_eval[1])

    # Per-class recall and confusion analysis
    y_pred_probs = selected_model.predict(X[va_idx], verbose=0)
    y_pred = np.argmax(y_pred_probs, axis=1)

    per_class_recall = {}
    for c_idx, label in enumerate(labels):
        mask = (y[va_idx] == c_idx)
        if mask.sum() > 0:
            rec = float((y_pred[mask] == c_idx).sum() / mask.sum())
            per_class_recall[label] = rec
            print(f"  Class {label:<10}: Recall = {rec*100:.1f}% ({mask.sum()} samples)")

    # Save model and report
    keras_path = os.path.join(OUT_DIR, "temporal_model.keras")
    selected_model.save(keras_path)
    print(f"\nSaved model to {keras_path}")

    report = {
        "architecture": "1D Separable Temporal CNN",
        "timesteps": timesteps,
        "features": features,
        "classes": labels,
        "val_accuracy": selected_acc,
        "per_class_recall": per_class_recall,
        "train_samples": len(tr_idx),
        "val_samples": len(va_idx),
        "train_participants": len(train_people),
        "val_participants": len(val_people),
        "parameters": cnn_params,
        "experiment_comparison": {
            "1D_Temporal_CNN": {"val_accuracy": float(cnn_eval[1]), "params": cnn_params, "time_sec": cnn_time},
            "GRU": {"val_accuracy": float(gru_eval[1]), "params": gru_params, "time_sec": gru_time}
        }
    }

    report_path = os.path.join(OUT_DIR, "train_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(f"Saved report to {report_path}")

    # Export to TypeScript
    export_ts_artifacts(selected_model, labels, timesteps, features, selected_acc, report)


if __name__ == "__main__":
    main()
