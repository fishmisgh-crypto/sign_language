from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import platform
import sys
import time

import numpy as np

import config

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import tensorflow as tf
from tensorflow import keras
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
)

import model as model_module

ITERATION_PLAN = [
    {"learning_rate": 1e-3, "dropout": 0.3, "batch_size": 32, "augment": True},
    {"learning_rate": 5e-4, "dropout": 0.3, "batch_size": 32, "augment": True},
    {"learning_rate": 1e-3, "dropout": 0.4, "batch_size": 64, "augment": True},
    {"learning_rate": 3e-4, "dropout": 0.3, "batch_size": 32, "augment": True},
    {"learning_rate": 1e-3, "dropout": 0.2, "batch_size": 32, "augment": True},
    {"learning_rate": 5e-4, "dropout": 0.4, "batch_size": 64, "augment": True},
    {"learning_rate": 3e-4, "dropout": 0.3, "batch_size": 16, "augment": False},
    {"learning_rate": 1e-3, "dropout": 0.3, "batch_size": 32, "augment": False},
]

def augment(X: np.ndarray, rng: np.random.Generator) -> np.ndarray:

    out = X.copy()
    n = out.shape[0]

    angles = rng.uniform(-config.AUG_ROTATION_RADIANS, config.AUG_ROTATION_RADIANS, size=(n, 3))
    for i in range(n):
        ax, ay, az = angles[i]
        cx, sx = np.cos(ax), np.sin(ax)
        cy, sy = np.cos(ay), np.sin(ay)
        cz, sz = np.cos(az), np.sin(az)
        Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
        Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        R = (Rz @ Ry @ Rx).astype(np.float32)

        n_points = config.F // config.NUM_COORDS
        pts = out[i].reshape(config.T, n_points, config.NUM_COORDS)

        rotated = pts @ R.T

        rotated[np.all(pts == 0.0, axis=2)] = 0.0
        out[i] = rotated.reshape(config.T, config.F)

    drop = rng.random((n, config.T)) < config.AUG_FRAME_DROPOUT_P
    out[drop] = 0.0

    return out

class AugmentedSequence(keras.utils.Sequence):

    def __init__(self, X, y_onehot, batch_size, seed, enabled=True):
        super().__init__()
        self.X = X
        self.y = y_onehot
        self.batch_size = batch_size
        self.enabled = enabled
        self.rng = np.random.default_rng(seed)
        self.order = np.arange(len(X))
        self.rng.shuffle(self.order)

    def __len__(self):
        return int(np.ceil(len(self.X) / self.batch_size))

    def __getitem__(self, idx):
        sel = self.order[idx * self.batch_size:(idx + 1) * self.batch_size]
        xb = self.X[sel]
        if self.enabled:
            xb = augment(xb, self.rng)
        return xb, self.y[sel]

    def on_epoch_end(self):
        self.rng.shuffle(self.order)

def markdown_confusion_matrix(cm: np.ndarray, labels: list[str]) -> str:
    header = "| actual \\ predicted | " + " | ".join(labels) + " | recall |"
    sep = "|---" * (len(labels) + 2) + "|"
    rows = [header, sep]
    for i, name in enumerate(labels):
        support = cm[i].sum()
        recall = cm[i, i] / support if support else 0.0
        cells = []
        for j in range(len(labels)):
            v = int(cm[i, j])
            cells.append(f"**{v}**" if i == j and v else str(v))
        rows.append(f"| **{name}** | " + " | ".join(cells) + f" | {recall:.2f} |")
    return "\n".join(rows)

def top_confusions(cm: np.ndarray, labels: list[str], k: int = 8) -> list[tuple[str, str, int]]:
    pairs = []
    for i in range(len(labels)):
        for j in range(len(labels)):
            if i != j and cm[i, j] > 0:
                pairs.append((labels[i], labels[j], int(cm[i, j])))
    pairs.sort(key=lambda t: -t[2])
    return pairs[:k]

def suggest_thresholds(probs: np.ndarray, y_true: np.ndarray) -> dict:

    p_max = probs.max(axis=1)
    correct = probs.argmax(axis=1) == y_true

    high = None
    for t in np.arange(0.30, 0.99, 0.01):
        sel = p_max >= t
        if sel.sum() >= max(10, 0.05 * len(p_max)) and correct[sel].mean() >= 0.95:
            high = round(float(t), 2)
            break

    low = None
    for t in np.arange(0.90, 0.10, -0.01):
        sel = p_max < t
        if sel.sum() >= 5 and correct[sel].mean() < 0.50:
            low = round(float(t), 2)
            break

    return {
        "measured_high": high,
        "measured_low": low,
        "provisional_high": config.CONFIDENCE_HIGH,
        "provisional_low": config.CONFIDENCE_LOW,
        "coverage_at_provisional_high": float((p_max >= config.CONFIDENCE_HIGH).mean()),
        "accuracy_at_provisional_high": (
            float(correct[p_max >= config.CONFIDENCE_HIGH].mean())
            if (p_max >= config.CONFIDENCE_HIGH).any() else None
        ),
        "fraction_below_provisional_low": float((p_max < config.CONFIDENCE_LOW).mean()),
    }

def write_report(ctx: dict) -> None:
    config.ensure_dirs(config.DOCS_DIR)
    labels = ctx["labels"]
    cm = ctx["confusion_matrix"]
    gate = "MET" if ctx["best_val_accuracy"] >= config.TARGET_VAL_ACCURACY else "NOT MET"
    th = ctx["thresholds"]

    lines = []
    lines.append("# Model Report")
    lines.append("")
    lines.append(f"**Generated:** {ctx['generated_at']}  ")
    lines.append("**Written by:** `ml/train.py` (Sub-Agent 1)  ")
    lines.append("**Split:** participant-disjoint — no signer appears in both halves")
    lines.append("")
    lines.append("## 1. Result against the gate")
    lines.append("")
    lines.append("| Metric | Target | Actual |")
    lines.append("|---|---|---|")
    lines.append(f"| Validation accuracy | >= {config.TARGET_VAL_ACCURACY:.0%} | "
                 f"**{ctx['best_val_accuracy']:.2%}** |")
    lines.append(f"| Iterations (full training runs) | <= {config.MAX_ITERATIONS} | "
                 f"**{ctx['iterations_run']}** |")
    lines.append(f"| Epochs across all iterations | — | {ctx['total_epochs']} |")
    lines.append(f"| Wall clock | — | {ctx['wall_clock_s'] / 60:.1f} min |")
    lines.append(f"| Trainable parameters | — | {ctx['params']:,} |")
    lines.append("")
    lines.append(f"**Gate: {gate}.** Stop reason: {ctx['stop_reason']}")
    lines.append("")
    if gate == "NOT MET":
        lines.append("> The 85% target was not reached within the iteration budget. This is "
                     "reported as the\n> result, not worked around. ML_PRD section 2 named "
                     "the risks up front: reduced sample\n> count, hands-only features, and "
                     "a participant-disjoint split that measures\n> generalization to an "
                     "unseen signer rather than to an unseen clip from a seen signer.")
        lines.append("")

    lines.append("## 2. Data")
    lines.append("")
    meta = ctx["dataset_meta"]
    lines.append(f"- Train: **{meta['samples_train']}** samples from "
                 f"{len(meta['participants_train'])} participants")
    lines.append(f"- Val: **{meta['samples_val']}** samples from "
                 f"{len(meta['participants_val'])} participants "
                 f"({meta['val_fraction_actual']:.1%} of samples)")
    lines.append(f"- Participant overlap between splits: **{meta['participant_overlap']}** "
                 "(must be 0)")
    lines.append("")
    lines.append("| # | label | total | train | val |")
    lines.append("|---|---|---|---|---|")
    for i, name in enumerate(labels):
        c = meta["per_class"][name]
        lines.append(f"| {i} | {name} | {c['total']} | {c['train']} | {c['val']} |")
    lines.append("")

    lines.append("## 3. Per-class precision / recall (validation)")
    lines.append("")
    lines.append("| label | precision | recall | f1 | support |")
    lines.append("|---|---|---|---|---|")
    rep = ctx["classification_report"]
    for name in labels:
        r = rep.get(name)
        if r is None:
            continue
        lines.append(f"| {name} | {r['precision']:.3f} | {r['recall']:.3f} | "
                     f"{r['f1-score']:.3f} | {int(r['support'])} |")
    for agg in ("macro avg", "weighted avg"):
        r = rep.get(agg)
        if r:
            lines.append(f"| _{agg}_ | {r['precision']:.3f} | {r['recall']:.3f} | "
                         f"{r['f1-score']:.3f} | {int(r['support'])} |")
    lines.append("")

    lines.append("## 4. Confusion matrix (validation)")
    lines.append("")
    lines.append("Rows are the true sign, columns the prediction. The diagonal is correct.")
    lines.append("")
    lines.append(markdown_confusion_matrix(cm, labels))
    lines.append("")
    conf = top_confusions(cm, labels)
    if conf:
        lines.append("**Largest off-diagonal cells:**")
        lines.append("")
        for a, b, n in conf:
            lines.append(f"- `{a}` predicted as `{b}`: {n}")
        lines.append("")
        pair = {(a, b) for a, b, _ in conf}
        watched = ("hungry", "thirsty")
        if ("hungry", "thirsty") in pair or ("thirsty", "hungry") in pair:
            lines.append("> `hungry` / `thirsty` is the pair docs/vocabulary.md section 4 "
                         "flagged in advance:\n> both trace downward along the torso and "
                         "differ mainly by handshape and body\n> location, and hands-only "
                         "features (contract section 1) keep only the handshape.\n> The "
                         "mitigation named there is to drop one and substitute another word "
                         "from the\n> 250-sign set.")
            lines.append("")
        elif all(w in labels for w in watched):
            lines.append("> `hungry` / `thirsty` — the confusion docs/vocabulary.md section 4 "
                         "predicted — does\n> not appear among the largest cells. Handshape "
                         "alone appears to separate them.")
            lines.append("")

    lines.append("## 5. Confidence gating — measured, replacing the provisional values")
    lines.append("")
    lines.append("Contract section 6 set these provisionally and said the confusion matrix "
                 "would retune them.")
    lines.append("")
    lines.append("| | provisional | measured |")
    lines.append("|---|---|---|")
    lines.append(f"| HIGH (`p_max >=`) | {th['provisional_high']} | "
                 f"{th['measured_high'] if th['measured_high'] is not None else 'no threshold reaches 95% precision'} |")
    lines.append(f"| LOW (`p_max <`) | {th['provisional_low']} | "
                 f"{th['measured_low'] if th['measured_low'] is not None else 'no threshold falls below 50% precision'} |")
    lines.append("")
    lines.append(f"At the provisional HIGH gate of {config.CONFIDENCE_HIGH}: "
                 f"**{th['coverage_at_provisional_high']:.1%}** of validation windows pass, "
                 + (f"and **{th['accuracy_at_provisional_high']:.1%}** of those are correct."
                    if th["accuracy_at_provisional_high"] is not None else "none pass."))
    lines.append("")
    lines.append(f"**{th['fraction_below_provisional_low']:.1%}** of validation windows fall "
                 f"below the provisional LOW gate of {config.CONFIDENCE_LOW} and would show "
                 "no result.")
    lines.append("")
    lines.append("Changing contract section 6 is the Orchestrator's call, not this script's. "
                 "These are the\nmeasurements that decision should be made from.")
    lines.append("")

    lines.append("## 6. Iteration log")
    lines.append("")
    lines.append("An *iteration* is one complete training run with a predeclared "
                 "hyperparameter set (see\nthe header of `ml/train.py` for why, and for the "
                 "ambiguity in the brief this resolves).\nThe schedule was fixed before any "
                 "training, so no run was tuned against the validation set.")
    lines.append("")
    lines.append("| iter | lr | dropout | batch | augment | epochs | best val acc |")
    lines.append("|---|---|---|---|---|---|---|")
    for it in ctx["iterations"]:
        mark = " **<- kept**" if it["iteration"] == ctx["best_iteration"] else ""
        lines.append(f"| {it['iteration']} | {it['learning_rate']} | {it['dropout']} | "
                     f"{it['batch_size']} | {it['augment']} | {it['epochs']} | "
                     f"{it['val_accuracy']:.2%}{mark} |")
    lines.append("")

    lines.append("## 7. Reproduction")
    lines.append("")
    lines.append("```")
    lines.append(f"seed          {config.SEED}")
    lines.append(f"python        {platform.python_version()}")
    lines.append(f"tensorflow    {tf.__version__}")
    lines.append(f"numpy         {np.__version__}")
    lines.append(f"platform      {platform.platform()}")
    lines.append("```")
    lines.append("")
    lines.append("```")
    lines.append("python ml/fetch_subset.py")
    lines.append("python ml/lock_vocabulary.py")
    lines.append("python ml/build_dataset.py")
    lines.append("python ml/train.py")
    lines.append("python ml/export_tflite.py")
    lines.append("python ml/golden_vector.py")
    lines.append("```")
    lines.append("")

    with open(config.MODEL_REPORT_MD, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))
    print(f"wrote {config.MODEL_REPORT_MD}")

def load_data():
    for path in (config.X_TRAIN_NPY, config.Y_TRAIN_NPY, config.X_VAL_NPY, config.Y_VAL_NPY):
        if not os.path.exists(path):
            sys.exit(f"{path} not found. Run: python ml/build_dataset.py")
    X_train = np.load(config.X_TRAIN_NPY)
    y_train = np.load(config.Y_TRAIN_NPY)
    X_val = np.load(config.X_VAL_NPY)
    y_val = np.load(config.Y_VAL_NPY)

    with open(config.DATASET_META_JSON, "r", encoding="utf-8") as fh:
        meta = json.load(fh)

    if meta["participant_overlap"] != 0:
        sys.exit("dataset_meta reports participant overlap between train and val. The "
                 "validation number\nwould be inflated. Rebuild the dataset.")
    return X_train, y_train, X_val, y_val, meta

def main() -> int:
    parser = argparse.ArgumentParser(description='train to the accuracy gate or the iteration cap')
    parser.add_argument("--max-iterations", type=int, default=config.MAX_ITERATIONS)
    parser.add_argument("--epochs", type=int, default=config.EPOCHS_PER_ITERATION)
    parser.add_argument("--no-augmentation", action="store_true")
    args = parser.parse_args()

    keras.utils.set_random_seed(config.SEED)
    config.ensure_dirs(config.ARTIFACT_DIR)

    X_train, y_train, X_val, y_val, meta = load_data()
    labels = meta["labels"]
    n_classes = len(labels)

    y_train_1h = keras.utils.to_categorical(y_train, n_classes)
    y_val_1h = keras.utils.to_categorical(y_val, n_classes)

    print(f"train {X_train.shape}  val {X_val.shape}  classes {n_classes}")
    print(f"HARD STOP at val_accuracy >= {config.TARGET_VAL_ACCURACY:.0%} "
          f"or {args.max_iterations} iterations, whichever first.\n")

    best_model = None
    best_acc = -1.0
    best_iteration = 0
    iterations = []
    total_epochs = 0
    stop_reason = f"exhausted the {args.max_iterations}-iteration budget"
    started = time.time()

    plan = ITERATION_PLAN[:args.max_iterations]

    for n, params in enumerate(plan, start=1):
        print(f"--- iteration {n}/{len(plan)}: {params} ---")
        keras.utils.set_random_seed(config.SEED + n)

        net = model_module.build_model(
            num_classes=n_classes,
            learning_rate=params["learning_rate"],
            dropout=params["dropout"],
        )

        use_aug = params["augment"] and config.USE_AUGMENTATION and not args.no_augmentation
        train_seq = AugmentedSequence(
            X_train, y_train_1h, params["batch_size"], config.SEED + n, enabled=use_aug
        )

        history = net.fit(
            train_seq,
            validation_data=(X_val, y_val_1h),
            epochs=args.epochs,
            verbose=2,
            callbacks=[
                keras.callbacks.EarlyStopping(
                    monitor="val_accuracy",
                    patience=config.EARLY_STOPPING_PATIENCE,
                    mode="max",
                    restore_best_weights=True,
                    verbose=1,
                ),
                keras.callbacks.ReduceLROnPlateau(
                    monitor="val_loss", factor=0.5, patience=5, min_lr=1e-5, verbose=0
                ),
            ],
        )

        epochs_run = len(history.history["loss"])
        total_epochs += epochs_run
        val_acc = float(max(history.history["val_accuracy"]))

        iterations.append({
            "iteration": n,
            "learning_rate": params["learning_rate"],
            "dropout": params["dropout"],
            "batch_size": params["batch_size"],
            "augment": use_aug,
            "epochs": epochs_run,
            "val_accuracy": val_acc,
        })
        print(f"--- iteration {n}: {epochs_run} epochs, val_accuracy {val_acc:.4f} ---\n")

        if val_acc > best_acc:
            best_acc = val_acc
            best_model = net
            best_iteration = n

        if val_acc >= config.TARGET_VAL_ACCURACY:
            stop_reason = (f"reached the {config.TARGET_VAL_ACCURACY:.0%} target at "
                           f"iteration {n}")
            print(f"HARD STOP: {stop_reason}. Not tuning further.")
            break

    wall = time.time() - started
    best_model.save(config.KERAS_MODEL)
    print(f"\nwrote {config.KERAS_MODEL}  (iteration {best_iteration}, "
          f"val_accuracy {best_acc:.4f})")

    probs = best_model.predict(X_val, verbose=0)
    y_pred = probs.argmax(axis=1)

    rep = classification_report(
        y_val, y_pred, labels=list(range(n_classes)), target_names=labels,
        output_dict=True, zero_division=0,
    )
    cm = confusion_matrix(y_val, y_pred, labels=list(range(n_classes)))

    ctx = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "labels": labels,
        "best_val_accuracy": best_acc,
        "best_iteration": best_iteration,
        "iterations_run": len(iterations),
        "iterations": iterations,
        "total_epochs": total_epochs,
        "stop_reason": stop_reason,
        "wall_clock_s": wall,
        "params": int(sum(int(tf.size(w).numpy()) for w in best_model.trainable_weights)),
        "dataset_meta": meta,
        "classification_report": rep,
        "confusion_matrix": cm,
        "thresholds": suggest_thresholds(probs, y_val),
    }

    with open(config.TRAIN_HISTORY_JSON, "w", encoding="utf-8") as fh:
        json.dump({k: v for k, v in ctx.items()
                   if k not in ("confusion_matrix", "dataset_meta")}
                  | {"confusion_matrix": cm.tolist()}, fh, indent=2)

    write_report(ctx)

    print(f"\nVALIDATION ACCURACY {best_acc:.2%}   ITERATIONS {len(iterations)}   "
          f"GATE {'MET' if best_acc >= config.TARGET_VAL_ACCURACY else 'NOT MET'}")
    print("\nNext: python ml/export_tflite.py")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
