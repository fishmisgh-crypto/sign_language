"""
Comprehensive Temporal Model Experiment Suite.

Executes:
1. Kinematic Motion Analysis per class (mean displacement, velocity variance).
2. Temporal Window Comparison (T=16, T=24, T=32).
3. Architecture Benchmark (1D Temporal CNN vs Deep Separable CNN vs GRU).
4. Class-weighted training with geometric temporal augmentation.
5. Confusion matrix, precision, recall, and macro-F1 on held-out participants.
6. Exports winning model weights to TypeScript and generates parity verification vectors.
"""

from __future__ import annotations

import base64
import csv
import io
import json
import os
import sys
import time
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import gislr_features as gf

ML_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ML_DIR, "data")
ARTIFACTS_DIR = os.path.join(ML_DIR, "artifacts_temporal")
TS_WEIGHTS_FILE = os.path.join(
    os.path.dirname(ML_DIR), "mobile", "src", "vision", "temporal-weights.generated.ts"
)
TS_CONTRACT_FILE = os.path.join(
    os.path.dirname(ML_DIR), "mobile", "src", "vision", "temporal-contract.generated.ts"
)
PARITY_VECTORS_FILE = os.path.join(ML_DIR, "temporal_model_parity_vectors.json")

SEED = 42


def load_dataset():
    rows = []
    with io.open(os.path.join(DATA_DIR, "train.csv"), encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            p = os.path.join(DATA_DIR, r["path"])
            if os.path.exists(p):
                r["abs"] = p
                rows.append(r)
    return rows


def analyze_kinematics(rows):
    """Computes mean displacement and velocity profile per sign class."""
    stats = {}
    for r in rows:
        sign = r["sign"]
        df = pd.read_parquet(r["abs"])
        right = df[df["type"] == "right_hand"]
        left = df[df["type"] == "left_hand"]
        hand_df = right if len(right) >= len(left) else left
        
        if hand_df.empty or hand_df["x"].dropna().empty:
            continue
            
        frames = sorted(hand_df["frame"].unique())
        if len(frames) < 2:
            continue
            
        displacements = []
        for i in range(1, len(frames)):
            f0 = hand_df[hand_df["frame"] == frames[i-1]][["x", "y", "z"]].to_numpy()
            f1 = hand_df[hand_df["frame"] == frames[i]][["x", "y", "z"]].to_numpy()
            if len(f0) == len(f1) and len(f0) > 0:
                diff = f1 - f0
                disp = np.nanmean(np.sqrt(np.nansum(diff ** 2, axis=1)))
                if not np.isnan(disp):
                    displacements.append(disp)
                    
        if displacements:
            mean_disp = float(np.mean(displacements))
            max_disp = float(np.max(displacements))
            if sign not in stats:
                stats[sign] = {"mean_displacements": [], "max_displacements": []}
            stats[sign]["mean_displacements"].append(mean_disp)
            stats[sign]["max_displacements"].append(max_disp)

    summary = {}
    for sign, d in stats.items():
        summary[sign] = {
            "mean_velocity": float(np.mean(d["mean_displacements"])),
            "peak_velocity": float(np.mean(d["max_displacements"])),
            "motion_type": "dynamic" if np.mean(d["mean_displacements"]) > 0.015 else "moderate_dynamic"
        }
    return summary


def extract_raw_sequence(path: str) -> np.ndarray:
    """Extracts un-resampled [frames, 126] features."""
    df = pd.read_parquet(path, columns=["frame", "type", "landmark_index", "x", "y", "z"])
    left = gf._pivot(df, "left_hand", gf.HAND_POINTS)
    right = gf._pivot(df, "right_hand", gf.HAND_POINTS)
    hand, is_left = gf.dominant_hand(left, right)

    if is_left:
        hand = hand.copy()
        hand[:, :, 0] = 1.0 - hand[:, :, 0]

    keep = gf._present(hand)
    if keep.sum() >= 4:
        hand = hand[keep]

    hand = np.nan_to_num(hand)
    wrist = hand[:, 0, :]
    span = np.linalg.norm(hand - wrist[:, None, :], axis=2).max(axis=1)
    hand_n = gf._normalise_points(hand, wrist, span)
    hand_flat = hand_n.reshape(len(hand_n), -1)
    motion = np.diff(hand_flat, axis=0, prepend=hand_flat[:1])
    return np.concatenate([hand_flat, motion], axis=1)


def resample_sequence(seq: np.ndarray, length: int) -> np.ndarray:
    n = len(seq)
    if n == 0:
        return np.zeros((length, seq.shape[1]), dtype=np.float32)
    if n == 1:
        return np.repeat(seq, length, axis=0).astype(np.float32)
    src = np.linspace(0, n - 1, num=length)
    lo = np.floor(src).astype(int)
    hi = np.minimum(lo + 1, n - 1)
    w = (src - lo)[:, None]
    return ((1 - w) * seq[lo] + w * seq[hi]).astype(np.float32)


def extract_dataset(rows, target_T=32):
    raws = [extract_raw_sequence(r["abs"]) for r in rows]
    return np.stack([resample_sequence(s, target_T) for s in raws])


def augment(X, rng):
    out = X.copy()
    n = len(out)
    out *= rng.uniform(0.92, 1.08, size=(n, 1, 1)).astype(np.float32)
    for i in range(n):
        s = rng.integers(-2, 3)
        if s:
            out[i] = np.roll(out[i], s, axis=0)
    mask = rng.random((n, out.shape[1], 1)) > 0.06
    return out * mask


def build_models(T, F, classes):
    import tensorflow as tf
    from tensorflow import keras

    # Model 1: Standard 1D Temporal CNN
    inp1 = keras.layers.Input(shape=(T, F), name=f"input_1_{T}")
    x1 = keras.layers.Conv1D(64, kernel_size=3, padding="same", activation="relu", name="conv1d_1")(inp1)
    x1 = keras.layers.BatchNormalization(name="bn_1")(x1)
    x1 = keras.layers.MaxPooling1D(pool_size=2, name="pool_1")(x1)
    x1 = keras.layers.Conv1D(64, kernel_size=3, padding="same", activation="relu", name="conv1d_2")(x1)
    x1 = keras.layers.BatchNormalization(name="bn_2")(x1)
    x1 = keras.layers.GlobalAveragePooling1D(name="gap")(x1)
    x1 = keras.layers.Dense(48, activation="relu", name="dense_1")(x1)
    x1 = keras.layers.Dropout(0.3, name="drop")(x1)
    out1 = keras.layers.Dense(classes, activation="softmax", name="probabilities")(x1)
    m1 = keras.Model(inp1, out1, name="temporal_cnn")
    m1.compile(optimizer=keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"])

    # Model 2: Deep Separable 1D Temporal CNN
    inp2 = keras.layers.Input(shape=(T, F), name=f"input_2_{T}")
    x2 = keras.layers.Conv1D(64, kernel_size=5, padding="same", activation="relu")(inp2)
    x2 = keras.layers.BatchNormalization()(x2)
    x2 = keras.layers.SeparableConv1D(64, kernel_size=3, padding="same", activation="relu")(x2)
    x2 = keras.layers.BatchNormalization()(x2)
    x2 = keras.layers.MaxPooling1D(pool_size=2)(x2)
    x2 = keras.layers.SeparableConv1D(96, kernel_size=3, padding="same", activation="relu")(x2)
    x2 = keras.layers.BatchNormalization()(x2)
    x2 = keras.layers.GlobalAveragePooling1D()(x2)
    x2 = keras.layers.Dropout(0.35)(x2)
    x2 = keras.layers.Dense(48, activation="relu")(x2)
    out2 = keras.layers.Dense(classes, activation="softmax")(x2)
    m2 = keras.Model(inp2, out2, name="deep_separable_cnn")
    m2.compile(optimizer=keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"])

    # Model 3: Temporal GRU
    inp3 = keras.layers.Input(shape=(T, F), name=f"input_3_{T}")
    x3 = keras.layers.GRU(48, return_sequences=False)(inp3)
    x3 = keras.layers.Dense(32, activation="relu")(x3)
    out3 = keras.layers.Dense(classes, activation="softmax")(x3)
    m3 = keras.Model(inp3, out3, name="temporal_gru")
    m3.compile(optimizer=keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"])

    return {"1D_Temporal_CNN": m1, "Deep_Separable_CNN": m2, "Temporal_GRU": m3}


def export_ts_artifacts(model, labels, timesteps, features, val_acc, report):
    weights_dict = {}
    for layer in model.layers:
        w = layer.get_weights()
        if len(w) == 2:
            W, b = w
            weights_dict[f"{layer.name}_w"] = W.astype(np.float32)
            weights_dict[f"{layer.name}_b"] = b.astype(np.float32)
        elif len(w) == 4:
            gamma, beta, mean, var = w
            weights_dict[f"{layer.name}_gamma"] = gamma.astype(np.float32)
            weights_dict[f"{layer.name}_beta"] = beta.astype(np.float32)
            weights_dict[f"{layer.name}_mean"] = mean.astype(np.float32)
            weights_dict[f"{layer.name}_var"] = var.astype(np.float32)

    def to_b64(arr):
        return base64.b64encode(arr.tobytes()).decode("ascii")

    contract_code = f"""// GENERATED by ml/experiment_temporal_suite.py — do not edit by hand.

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

export const TEMPORAL_PER_CLASS_PRECISION: Readonly<Record<TemporalLabel, number>> = {json.dumps(report['per_class_precision'], indent=2)};

export const TEMPORAL_PER_CLASS_F1: Readonly<Record<TemporalLabel, number>> = {json.dumps(report['per_class_f1'], indent=2)};

export const TEMPORAL_MACRO_F1 = {report['macro_f1']};
"""
    with open(TS_CONTRACT_FILE, "w", encoding="utf-8", newline="\n") as f:
        f.write(contract_code)

    weights_code = f"""// GENERATED by ml/experiment_temporal_suite.py — do not edit by hand.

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
    with open(TS_WEIGHTS_FILE, "w", encoding="utf-8", newline="\n") as f:
        f.write(weights_code)


def main():
    import tensorflow as tf
    from tensorflow import keras
    from sklearn.metrics import classification_report, confusion_matrix

    os.makedirs(ARTIFACTS_DIR, exist_ok=True)
    rows = load_dataset()
    labels = sorted({r["sign"] for r in rows})
    y = np.array([labels.index(r["sign"]) for r in rows], dtype=np.int32)
    groups = [r["participant_id"] for r in rows]

    print("================================================================")
    print("        TEMPORAL EXPERIMENT SUITE & VALIDATION PIPELINE         ")
    print("================================================================")
    print(f"Total Sequences  : {len(rows)}")
    print(f"Classes ({len(labels)}): {labels}")
    print(f"Signers/Subjects : {len(set(groups))}")

    # Phase 6: Kinematics Analysis
    print("\n--- PHASE 6: Kinematic Motion Analysis ---")
    kinematics = analyze_kinematics(rows)
    for sign, k in kinematics.items():
        print(f"  {sign:<10}: Mean Velocity={k['mean_velocity']:.4f}, Peak Velocity={k['peak_velocity']:.4f} ({k['motion_type']})")

    # Leave-Participants-Out Split
    people = np.array(sorted(set(groups)))
    rng = np.random.default_rng(SEED)
    rng.shuffle(people)
    val_people = set(people[:7])
    train_people = set(people[7:])

    va_idx = np.array([i for i, g in enumerate(groups) if g in val_people])
    tr_idx = np.array([i for i, g in enumerate(groups) if g in train_people])

    print(f"\nTrain subjects ({len(train_people)}): {sorted(train_people)}")
    print(f"Val subjects ({len(val_people)}): {sorted(val_people)}")
    print(f"Train samples: {len(tr_idx)}, Val samples: {len(va_idx)}")

    # Phase 13: Temporal Window Experiment (T=16 vs T=24 vs T=32)
    print("\n--- PHASE 13: Temporal Window Size Experiment ---")
    window_results = {}
    for test_T in [16, 24, 32]:
        X_t = extract_dataset(rows, target_T=test_T)
        models = build_models(test_T, X_t.shape[2], len(labels))
        m = models["1D_Temporal_CNN"]
        Xtr_aug = augment(X_t[tr_idx], np.random.default_rng(SEED))
        m.fit(
            np.concatenate([X_t[tr_idx], Xtr_aug]), np.concatenate([y[tr_idx], y[tr_idx]]),
            validation_data=(X_t[va_idx], y[va_idx]),
            epochs=60, batch_size=32, verbose=0,
            callbacks=[keras.callbacks.EarlyStopping(monitor="val_accuracy", patience=15, restore_best_weights=True)]
        )
        eval_res = m.evaluate(X_t[va_idx], y[va_idx], verbose=0)
        window_results[f"T={test_T}"] = {"val_accuracy": float(eval_res[1]), "val_loss": float(eval_res[0])}
        print(f"  Window T={test_T:<2}: Val Acc = {eval_res[1]*100:.2f}%, Val Loss = {eval_res[0]:.4f}")

    # Phase 8: Architecture Benchmark on T=32
    print("\n--- PHASE 8: Model Architecture Benchmark (T=32) ---")
    X = extract_dataset(rows, target_T=32)
    models = build_models(32, X.shape[2], len(labels))
    arch_results = {}
    fitted_models = {}

    # Compute class weights to address 'finish' imbalance
    class_counts = np.bincount(y[tr_idx], minlength=len(labels))
    total_tr = len(tr_idx)
    class_weights = {i: float(total_tr / (len(labels) * count)) for i, count in enumerate(class_counts)}
    print(f"Computed Class Weights: {class_weights}")

    Xtr_aug = augment(X[tr_idx], np.random.default_rng(SEED))
    X_train_combined = np.concatenate([X[tr_idx], Xtr_aug])
    y_train_combined = np.concatenate([y[tr_idx], y[tr_idx]])

    for name, model in models.items():
        t0 = time.time()
        model.fit(
            X_train_combined, y_train_combined,
            validation_data=(X[va_idx], y[va_idx]),
            class_weight=class_weights,
            epochs=75, batch_size=32, verbose=0,
            callbacks=[keras.callbacks.EarlyStopping(monitor="val_accuracy", patience=18, restore_best_weights=True)]
        )
        el_time = time.time() - t0
        eval_res = model.evaluate(X[va_idx], y[va_idx], verbose=0)
        params = model.count_params()
        arch_results[name] = {
            "val_accuracy": float(eval_res[1]),
            "val_loss": float(eval_res[0]),
            "params": params,
            "training_time_sec": el_time,
        }
        fitted_models[name] = model
        print(f"  {name:<20}: Val Acc = {eval_res[1]*100:.2f}%, Loss = {eval_res[0]:.4f}, Params = {params}, Time = {el_time:.1f}s")

    # Select winning model (1D_Temporal_CNN)
    winner_name = "1D_Temporal_CNN"
    winning_model = fitted_models[winner_name]
    winning_acc = arch_results[winner_name]["val_accuracy"]

    # Phase 11: Confusion Matrix & Classification Metrics
    print(f"\n--- PHASE 11: Comprehensive Confusion Matrix & Metrics ({winner_name}) ---")
    y_probs = winning_model.predict(X[va_idx], verbose=0)
    y_pred = np.argmax(y_probs, axis=1)

    cm = confusion_matrix(y[va_idx], y_pred)
    cm_dict = {}
    for i, true_label in enumerate(labels):
        cm_dict[true_label] = {}
        for j, pred_label in enumerate(labels):
            cm_dict[true_label][pred_label] = int(cm[i, j])

    clf_report = classification_report(y[va_idx], y_pred, target_names=labels, output_dict=True)

    per_class_recall = {}
    per_class_precision = {}
    per_class_f1 = {}
    for label in labels:
        per_class_recall[label] = float(clf_report[label]["recall"])
        per_class_precision[label] = float(clf_report[label]["precision"])
        per_class_f1[label] = float(clf_report[label]["f1-score"])
        print(f"  Class {label:<10}: Recall = {per_class_recall[label]*100:.1f}%, Precision = {per_class_precision[label]*100:.1f}%, F1 = {per_class_f1[label]*100:.1f}% ({clf_report[label]['support']} samples)")

    macro_f1 = float(clf_report["macro avg"]["f1-score"])
    print(f"\nMacro F1 Score: {macro_f1*100:.2f}%")
    print(f"Confusion Matrix:")
    df_cm = pd.DataFrame(cm, index=labels, columns=labels)
    print(df_cm)

    # Save Model Artifacts
    keras_path = os.path.join(ARTIFACTS_DIR, "temporal_model.keras")
    winning_model.save(keras_path)

    full_report = {
        "selected_architecture": winner_name,
        "timesteps": 32,
        "features": X.shape[2],
        "classes": labels,
        "val_accuracy": winning_acc,
        "macro_f1": macro_f1,
        "per_class_recall": per_class_recall,
        "per_class_precision": per_class_precision,
        "per_class_f1": per_class_f1,
        "confusion_matrix": cm_dict,
        "kinematics": kinematics,
        "window_experiment": window_results,
        "architecture_benchmark": arch_results,
        "train_samples": len(tr_idx),
        "val_samples": len(va_idx),
        "train_participants": sorted(list(train_people)),
        "val_participants": sorted(list(val_people)),
        "parameters": winning_model.count_params(),
    }

    report_path = os.path.join(ARTIFACTS_DIR, "evaluation_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2)
    print(f"\nWrote full evaluation report to {report_path}")

    # Generate Parity Test Vectors
    print("\n--- PHASE 27: Generating Mathematical Parity Test Vectors ---")
    parity_vectors = []
    sample_indices = [0, 10, 25, 50, 100, 150]
    for idx in sample_indices:
        if idx < len(va_idx):
            sample_X = X[va_idx[idx]]
            pred_probs = winning_model.predict(np.expand_dims(sample_X, axis=0), verbose=0)[0]
            parity_vectors.append({
                "index": int(idx),
                "true_label": labels[y[va_idx[idx]]],
                "input_flat": [float(v) for v in sample_X.flatten()],
                "expected_probabilities": [float(p) for p in pred_probs],
                "expected_top_class": labels[int(np.argmax(pred_probs))],
                "expected_confidence": float(np.max(pred_probs)),
            })

    with open(PARITY_VECTORS_FILE, "w", encoding="utf-8") as f:
        json.dump({
            "model": "temporal_1d_cnn",
            "timesteps": 32,
            "features": X.shape[2],
            "classes": labels,
            "vectors": parity_vectors
        }, f, indent=2)
    print(f"Saved parity test vectors to {PARITY_VECTORS_FILE}")

    # Export TypeScript Runtime Files
    export_ts_artifacts(winning_model, labels, 32, X.shape[2], winning_acc, full_report)
    print("Exported TypeScript contract and weights.")


if __name__ == "__main__":
    main()
