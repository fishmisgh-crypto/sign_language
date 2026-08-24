from __future__ import annotations

import argparse
import os
import shutil
import sys
import tempfile

import numpy as np

import config

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import tensorflow as tf
from tensorflow import keras

def convert(model: keras.Model) -> bytes:

    errors = []

    try:
        converter = tf.lite.TFLiteConverter.from_keras_model(model)
        converter.optimizations = []

        converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS]
        blob = converter.convert()
        print("  converted via from_keras_model")
        return blob
    except Exception as err:
        errors.append(f"from_keras_model: {type(err).__name__}: {err}")

    tmpdir = tempfile.mkdtemp(prefix="asl_savedmodel_")
    try:
        export_dir = os.path.join(tmpdir, "sm")
        model.export(export_dir)
        converter = tf.lite.TFLiteConverter.from_saved_model(export_dir)
        converter.optimizations = []
        converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS]
        blob = converter.convert()
        print("  converted via SavedModel export")
        return blob
    except Exception as err:
        errors.append(f"from_saved_model: {type(err).__name__}: {err}")
        raise RuntimeError("TFLite conversion failed on both paths:\n  " + "\n  ".join(errors))
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)

def tflite_predict(blob: bytes, X: np.ndarray) -> np.ndarray:

    interpreter = tf.lite.Interpreter(model_content=blob)
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]

    interpreter.resize_tensor_input(inp["index"], [1, config.T, config.F])
    interpreter.allocate_tensors()
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]

    results = []
    for i in range(X.shape[0]):
        interpreter.set_tensor(inp["index"], X[i:i + 1].astype(np.float32))
        interpreter.invoke()
        results.append(interpreter.get_tensor(out["index"])[0].copy())
    return np.stack(results)

def verify(model: keras.Model, blob: bytes, n_samples: int = 16) -> float:

    import features

    rng = np.random.default_rng(config.SEED)
    X = np.zeros((n_samples, config.T, config.F), dtype=np.float32)

    for s in range(n_samples):
        frames = []
        n_frames = int(rng.integers(8, 60))
        for _ in range(n_frames):
            dets = []
            if s % 4 != 1:
                dets.append({"handedness": "Left",
                             "landmarks": rng.standard_normal((21, 3)) * 0.25})
            if s % 4 != 2:
                dets.append({"handedness": "Right",
                             "landmarks": rng.standard_normal((21, 3)) * 0.25})
            frames.append(features.assign_hands(dets))
        X[s] = features.build_input_window(frames)[0]
    X[-1] = 0.0

    keras_out = model.predict(X, verbose=0)
    tfl_out = tflite_predict(blob, X)

    if keras_out.shape != tfl_out.shape:
        raise RuntimeError(f"shape mismatch: keras {keras_out.shape} vs tflite {tfl_out.shape}")

    diff = float(np.max(np.abs(keras_out - tfl_out)))
    print(f"  max |keras - tflite| over {n_samples} samples: {diff:.3e} "
          f"(tolerance {config.KERAS_TFLITE_TOLERANCE:.0e})")
    return diff

def describe(blob: bytes) -> None:
    interpreter = tf.lite.Interpreter(model_content=blob)
    interpreter.allocate_tensors()
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]
    print(f"  input  {inp['name']}: shape {list(inp['shape'])} dtype {inp['dtype'].__name__}")
    print(f"  output {out['name']}: shape {list(out['shape'])} dtype {out['dtype'].__name__}")

def check_contract_shapes(blob: bytes, num_classes: int) -> None:

    interpreter = tf.lite.Interpreter(model_content=blob)
    interpreter.allocate_tensors()
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]

    problems = []
    if list(inp["shape"])[1:] != [config.T, config.F]:
        problems.append(f"input shape {list(inp['shape'])} != [1, {config.T}, {config.F}]")
    if inp["dtype"] != np.float32:
        problems.append(f"input dtype {inp['dtype']} != float32")
    if list(out["shape"])[1:] != [num_classes]:
        problems.append(f"output shape {list(out['shape'])} != [1, {num_classes}]")
    if out["dtype"] != np.float32:
        problems.append(f"output dtype {out['dtype']} != float32")

    if problems:
        raise RuntimeError("model violates contract section 2:\n  " + "\n  ".join(problems))
    print("  contract section 2 shapes: OK")

def main() -> int:
    parser = argparse.ArgumentParser(description='Keras -> float32 TFLite, builtins only')
    parser.add_argument("--smoke", action="store_true",
                        help="convert a random-weight model to a temp file; no dataset needed")
    parser.add_argument("--out", default=None, help="override the output path")
    args = parser.parse_args()

    import model as model_module

    if args.smoke:
        print("SMOKE: random-weight model, verifying the conversion path only.")
        net = model_module.build_model(num_classes=config.NUM_CLASSES)
        num_classes = config.NUM_CLASSES
        out_path = args.out or os.path.join(tempfile.gettempdir(), "asl_smoke_model.tflite")
    else:
        if not os.path.exists(config.KERAS_MODEL):
            sys.exit(f"{config.KERAS_MODEL} not found. Run: python ml/train.py")
        net = keras.models.load_model(config.KERAS_MODEL)
        num_classes = int(net.output_shape[-1])
        out_path = args.out or config.TFLITE_MODEL
        config.ensure_dirs(config.APP_MODELS_DIR)

        import json
        if os.path.exists(config.LABELS_JSON):
            with open(config.LABELS_JSON, "r", encoding="utf-8") as fh:
                labels = json.load(fh)
            if len(labels) != num_classes:
                sys.exit(
                    f"labels.json has {len(labels)} entries but the model outputs "
                    f"{num_classes}.\nThe output vector is positional (contract section 2); "
                    "shipping these together would\nmisname every prediction."
                )

    print("converting ...")
    blob = convert(net)

    describe(blob)
    check_contract_shapes(blob, num_classes)

    diff = verify(net, blob)
    if diff > config.KERAS_TFLITE_TOLERANCE:
        sys.exit(
            f"FAIL: TFLite disagrees with Keras by {diff:.3e}, above the "
            f"{config.KERAS_TFLITE_TOLERANCE:.0e} tolerance.\n"
            "Not writing the model. An export that does not reproduce the trained network "
            "will look\nlike a bad model on-device and waste days being debugged as one."
        )

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "wb") as fh:
        fh.write(blob)

    size_mb = len(blob) / 1e6
    print(f"\nwrote {out_path}  ({size_mb:.2f} MB)")
    if size_mb >= 5.0:
        print("  WARNING: over the 5 MB target in ML_PRD section 2.")

    if not args.smoke:
        print("\nNext: python ml/golden_vector.py")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
