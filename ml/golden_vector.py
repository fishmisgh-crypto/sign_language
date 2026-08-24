from __future__ import annotations

import json
import os
import sys

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import numpy as np
import tensorflow as tf

import config

def main() -> int:
    if not os.path.exists(config.TFLITE_MODEL):
        print(f"ERROR: {config.TFLITE_MODEL} not found -- run export_tflite.py first.")
        return 1
    if not os.path.exists(config.LABELS_JSON):
        print(f"ERROR: {config.LABELS_JSON} not found -- run lock_vocabulary.py first.")
        return 1

    labels = json.load(open(config.LABELS_JSON, encoding="utf-8"))

    rng = np.random.default_rng(config.SEED)
    x = rng.standard_normal((1, config.T, config.F)).astype(np.float32)

    interpreter = tf.lite.Interpreter(model_path=config.TFLITE_MODEL)
    interpreter.allocate_tensors()
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]
    interpreter.set_tensor(inp["index"], x)
    interpreter.invoke()
    y = interpreter.get_tensor(out["index"])[0].astype(np.float32)

    if len(labels) != y.shape[0]:
        print(f"ERROR: labels.json has {len(labels)} entries but model outputs {y.shape[0]}.")
        return 1

    fixture = {
        "_comment": (
            "Cross-language parity fixture, model_io_contract.md section 5. "
            "app/test/parity_test.dart must reproduce expected_output from input "
            "within tolerance using the bundled model.tflite."
        ),
        "seed": config.SEED,
        "input_shape": [1, config.T, config.F],
        "output_shape": [1, len(labels)],
        "tolerance": config.GOLDEN_VECTOR_TOLERANCE,
        "labels": labels,
        "input": x.reshape(-1).tolist(),
        "expected_output": y.tolist(),
    }

    os.makedirs(os.path.dirname(config.GOLDEN_VECTOR_JSON), exist_ok=True)
    with open(config.GOLDEN_VECTOR_JSON, "w", encoding="utf-8") as fh:
        json.dump(fixture, fh)

    print(f"wrote {config.GOLDEN_VECTOR_JSON}")
    print(f"  input      {x.shape}  {x.size} values")
    print(f"  output     {y.shape}  argmax={labels[int(np.argmax(y))]!r}  p={float(np.max(y)):.4f}")
    print(f"  tolerance  {config.GOLDEN_VECTOR_TOLERANCE}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
