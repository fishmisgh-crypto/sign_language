"""Train the alphabet classifier on hand GEOMETRY rather than pixels.

Input : 63 features (21 landmarks x 3), normalised per contract section 3
Output: 28 classes (A-Z, del, space)

There is deliberately no `nothing` class. No hand means no landmarks, so the
absence of a detection IS the idle state -- measured, not assumed: extraction
finds a hand in 0% of the `nothing` images. Asking a classifier to name the
absence of its own input was a workaround for a pixel model that always had
224x224 of something to look at.

WHY THIS REPLACES THE IMAGE MODEL
---------------------------------
The bundled EfficientNet takes a 224x224 crop and reports val_accuracy 1.0.
That number is an artefact: the Kaggle corpus is near-duplicate frames of one
hand in one room, so a random split leaks and the network scores its own
training data. It learned a room, not a language.

Landmarks remove almost everything that model was memorising -- skin tone,
lighting, background, sleeve, sensor -- and keep the part that carries the
meaning. The `web/` pipeline already demonstrated this shape works.

HOW ACCURACY IS MEASURED HERE
-----------------------------
A CONTIGUOUS split, not a random one -- see `contiguous_split` for the full
reasoning and for the grouped split that was tried first and failed. Kaggle's
files are consecutive frames of one continuous recording, so a random split
puts frame 7 in train and frame 8 in validation and reports a fantasy.

Expect a LOWER number than the image model's 1.0, and read it with its
caveat: this corpus is one signer in one room, so the number measures
generalisation across TIME, not across PEOPLE. It is a real measurement of a
narrow thing.
"""

from __future__ import annotations

import argparse
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts_alphabet")
LANDMARKS = os.path.join(ART, "landmarks.npz")
SEED = 42


def build_model(num_features: int, num_classes: int):
    import tensorflow as tf
    from tensorflow import keras

    # Small on purpose. 63 inputs is a tiny problem; a large network here just
    # memorises the same frames the image model did. This is ~40k parameters
    # against the EfficientNet's millions, and exports to roughly 100 KB
    # instead of 17 MB.
    model = keras.Sequential([
        keras.layers.Input(shape=(num_features,), name="landmarks"),
        keras.layers.Dense(256, activation="relu"),
        keras.layers.Dropout(0.3),
        keras.layers.Dense(128, activation="relu"),
        keras.layers.Dropout(0.3),
        keras.layers.Dense(64, activation="relu"),
        keras.layers.Dense(num_classes, activation="softmax", name="probabilities"),
    ])
    model.compile(
        optimizer=keras.optimizers.Adam(1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def frame_index(source: str) -> int:
    """The frame number out of a name like `A1234.jpg`."""
    digits = "".join(ch for ch in source.split("/")[-1] if ch.isdigit())
    return int(digits) if digits else 0


def contiguous_split(sources: np.ndarray, y: np.ndarray, val_fraction: float):
    """Hold out the LAST contiguous block of each class's capture.

    WHY NOT A RANDOM SPLIT
    ----------------------
    Kaggle names files `A1.jpg, A2.jpg, ...` and consecutive numbers are
    consecutive frames of one continuous recording. A random split puts frame
    7 in train and frame 8 in validation -- two near-identical images -- and
    reports a fantasy. That is exactly how the image model got val_accuracy
    1.0.

    WHY NOT A GROUPED SPLIT EITHER
    ------------------------------
    A first attempt grouped by filename prefix and held whole groups out. But
    this corpus is ONE continuous capture per class, so every class collapsed
    to a single group and the split threw entire classes wholly into
    validation -- the model never saw 25 of the 28 letters and scored 2.5%,
    which is chance. There are no capture runs here to hold out.

    WHAT THIS DOES INSTEAD
    ----------------------
    Sorts each class by frame number and holds out the final [val_fraction] as
    one contiguous block. Training and validation frames are then temporally
    distant for all but the few frames at the seam, which is far better than
    random interleaving.

    HOW HONEST IS THE RESULTING NUMBER
    ----------------------------------
    Better than random, still optimistic. Every frame in this corpus is the
    same signer, same hand, same room, same lighting. A contiguous split
    measures generalisation across TIME, not across PEOPLE. Real-world
    accuracy on a different person in a different room will be lower, and
    nothing in this dataset can tell us how much. Reporting it without that
    caveat would repeat the original mistake in a quieter voice.
    """
    train_idx: list[int] = []
    val_idx: list[int] = []

    for cls in np.unique(y):
        cls_rows = np.flatnonzero(y == cls)
        order = np.argsort([frame_index(sources[r]) for r in cls_rows])
        ordered = cls_rows[order]

        n_val = max(1, int(round(len(ordered) * val_fraction)))
        val_idx.extend(ordered[-n_val:].tolist())
        train_idx.extend(ordered[:-n_val].tolist())

    return np.array(train_idx), np.array(val_idx)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--epochs", type=int, default=60)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--val-fraction", type=float, default=0.2)
    args = parser.parse_args()

    if not os.path.exists(LANDMARKS):
        print(f"missing {LANDMARKS}\nRun: python ml/alphabet_landmarks.py", file=sys.stderr)
        return 1

    import tensorflow as tf
    from tensorflow import keras

    keras.utils.set_random_seed(SEED)

    data = np.load(LANDMARKS, allow_pickle=True)
    X, y = data["X"], data["y"]
    labels = [str(s) for s in data["labels"]]
    sources = np.array([str(s) for s in data["sources"]])

    train_idx, val_idx = contiguous_split(sources, y, args.val_fraction)
    print(f"samples : {len(X)}  features: {X.shape[1]}  classes: {len(labels)}")
    print(f"split   : {len(train_idx)} train / {len(val_idx)} val (contiguous tail held out)\n")

    model = build_model(X.shape[1], len(labels))
    history = model.fit(
        X[train_idx], y[train_idx],
        validation_data=(X[val_idx], y[val_idx]),
        epochs=args.epochs,
        batch_size=args.batch_size,
        callbacks=[
            keras.callbacks.EarlyStopping(
                monitor="val_accuracy", patience=12, restore_best_weights=True,
            ),
        ],
        verbose=2,
    )

    val_acc = float(max(history.history["val_accuracy"]))
    train_acc = float(max(history.history["accuracy"]))
    print(f"\nbest val accuracy : {val_acc:.4f}")
    print(f"best train accuracy: {train_acc:.4f}")
    if train_acc - val_acc > 0.15:
        print("NOTE: a wide train/val gap means it is still memorising; more "
              "distinct capture runs would help more than more epochs.")

    # Per-class recall, so a class that is quietly useless is visible rather
    # than hidden inside an average.
    probs = model.predict(X[val_idx], verbose=0)
    pred = np.argmax(probs, axis=1)
    print("\nper-class validation recall:")
    per_class = {}
    for i, label in enumerate(labels):
        rows = y[val_idx] == i
        if not rows.any():
            print(f"  {label:>7}:  (no validation rows)")
            continue
        recall = float((pred[rows] == i).mean())
        per_class[label] = recall
        flag = "  <-- weak" if recall < 0.6 else ""
        print(f"  {label:>7}: {recall:.3f}{flag}")

    os.makedirs(ART, exist_ok=True)
    model.save(os.path.join(ART, "alphabet_landmarks.keras"))

    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    # Builtins only. The app runs tflite_flutter, which does not bundle the
    # Flex delegate on Android -- a model needing SELECT_TF_OPS converts
    # cleanly, passes every Python test, then fails to load on the phone.
    converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS]
    tflite = converter.convert()

    tflite_path = os.path.join(ART, "alphabet_landmarks.tflite")
    with open(tflite_path, "wb") as fh:
        fh.write(tflite)

    report = {
        "input": {"shape": [1, int(X.shape[1])], "dtype": "float32",
                  "normalization": "contract section 3: wrist-translate, max-norm scale"},
        "output": {"shape": [1, len(labels)], "dtype": "float32", "activation": "softmax"},
        "labels": labels,
        "val_accuracy": val_acc,
        "train_accuracy": train_acc,
        "split": "contiguous tail of each class held out, not random",
        "per_class_recall": per_class,
        "samples": int(len(X)),
        "size_bytes": len(tflite),
        "note": "Landmark model. Replaces the 17 MB image EfficientNet whose "
                "val_accuracy of 1.0 was a leaked random split.",
    }
    with open(os.path.join(ART, "train_report.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)

    print(f"\nwrote {tflite_path} ({len(tflite) / 1024:.0f} KB)")

    # Install into the app, together with a machine-checkable contract.
    #
    # Both the loader and a unit test read this file. The previous pipeline
    # drifted -- the asset was renamed and the input width changed -- precisely
    # because nothing outside a device ever asserted these facts.
    app_models = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "app", "assets", "models",
    )
    if os.path.isdir(app_models):
        import hashlib
        import shutil

        model_dest = os.path.join(app_models, "landmark_alphabet.tflite")
        shutil.copyfile(tflite_path, model_dest)

        with open(model_dest, "rb") as fh:
            digest = hashlib.sha256(fh.read()).hexdigest()

        contract = {
            "_comment": "Read by LandmarkClassifier at load AND by "
                        "test/landmark_contract_test.dart on CI.",
            "version": 4,
            "model_asset": "assets/models/landmark_alphabet.tflite",
            "model_sha256": digest,
            "input": {
                "shape": [1, int(X.shape[1])],
                "dtype": "float32",
                "features": "21 hand landmarks x (x, y, z)",
                "normalization": "contract section 3: translate by wrist, "
                                 "scale by farthest landmark, keep z. "
                                 "Implemented twice and required to agree: "
                                 "ml/features.py::normalize_hand and "
                                 "app/lib/services/hand_normalizer.dart.",
            },
            "output": {"shape": [1, len(labels)], "dtype": "float32",
                       "activation": "softmax"},
            "labels": labels,
            "motion_labels": ["J", "Z"],
            "motion_note": "Traced through the air. A single frame cannot "
                           "resolve them, so they are always reported unsure.",
            "no_nothing_class_note": "There is deliberately no 'nothing' class. "
                                     "No hand means no landmarks, so the absence "
                                     "of a detection IS the idle state.",
            "accuracy": {
                "val_accuracy": val_acc,
                "train_accuracy": train_acc,
                "split": "contiguous tail of each class held out, not random",
                "caveat": "Measured on held-out capture runs from the Kaggle "
                          "corpus, which is one signer in one room. Real-world "
                          "accuracy across different people and lighting is "
                          "still unmeasured and will be lower.",
                "per_class_recall": per_class,
            },
        }
        with open(os.path.join(app_models, "landmark_contract.json"), "w",
                  encoding="utf-8") as fh:
            json.dump(contract, fh, indent=2)
        print(f"installed into {app_models}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
