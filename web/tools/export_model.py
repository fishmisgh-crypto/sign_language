from __future__ import annotations

import argparse
import json
import os
import sys

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.dirname(HERE)
PROJECT_ROOT = os.path.dirname(WEB_DIR)
OUT_DIR = os.path.join(WEB_DIR, "model")

DEFAULT_MODEL = os.path.join(PROJECT_ROOT, "ml", "artifacts_interim", "model_interim.keras")
DEFAULT_REPORT = os.path.join(PROJECT_ROOT, "ml", "artifacts_interim", "interim_report.json")

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))

def gru_forward(x, mask, kernel, recurrent_kernel, bias, units, reverse=False,
                return_sequences=True, zero_output_for_mask=False):

    T = x.shape[0]
    h = np.zeros(units, dtype=np.float64)
    input_bias, recurrent_bias = bias[0], bias[1]
    out = np.zeros((T, units), dtype=np.float64)

    order = range(T - 1, -1, -1) if reverse else range(T)
    for t in order:
        matrix_x = x[t] @ kernel + input_bias
        x_z, x_r, x_h = np.split(matrix_x, 3)

        matrix_inner = h @ recurrent_kernel + recurrent_bias
        r_z, r_r, r_h = np.split(matrix_inner, 3)

        z = sigmoid(x_z + r_z)
        r = sigmoid(x_r + r_r)
        hh = np.tanh(x_h + r * r_h)
        h_new = z * h + (1.0 - z) * hh

        h = h_new if mask[t] else h

        if zero_output_for_mask and not mask[t]:
            out[t] = 0.0
        else:
            out[t] = h

    return out if return_sequences else h

def forward(weights, x):

    mask = ~np.all(x == 0.0, axis=1)

    fwd = gru_forward(x, mask, weights["fw_kernel"], weights["fw_recurrent"],
                      weights["fw_bias"], 128, reverse=False, return_sequences=True,
                      zero_output_for_mask=True)
    bwd = gru_forward(x, mask, weights["bw_kernel"], weights["bw_recurrent"],
                      weights["bw_bias"], 128, reverse=True, return_sequences=True,
                      zero_output_for_mask=True)

    seq = np.concatenate([fwd, bwd], axis=-1)

    h = gru_forward(seq, mask, weights["g2_kernel"], weights["g2_recurrent"],
                    weights["g2_bias"], 64, reverse=False, return_sequences=False)

    d = np.maximum(0.0, h @ weights["d1_kernel"] + weights["d1_bias"])
    logits = d @ weights["d2_kernel"] + weights["d2_bias"]

    e = np.exp(logits - np.max(logits))
    return e / np.sum(e)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--report", default=DEFAULT_REPORT)
    ap.add_argument("--labels", default=None,
                    help="JSON array of label strings; defaults to the report's labels")
    args = ap.parse_args()

    if not os.path.exists(args.model):
        sys.exit("model not found: %s" % args.model)

    import keras

    model = keras.models.load_model(args.model, compile=False)
    T, F = model.input_shape[1], model.input_shape[2]
    num_classes = model.output_shape[1]
    print("loaded %s  input=(%s, %s)  classes=%s" % (args.model, T, F, num_classes))

    if args.labels:
        with open(args.labels, encoding="utf-8") as fh:
            labels = json.load(fh)
    elif os.path.exists(args.report):
        with open(args.report, encoding="utf-8") as fh:
            labels = json.load(fh)["labels"]
    else:
        sys.exit("no labels: pass --labels or provide %s" % args.report)

    if len(labels) != num_classes:
        sys.exit("label count %d != model output %d — the output vector is positional, so "
                 "a mismatch silently remaps every prediction." % (len(labels), num_classes))
    print("labels:", labels)

    by_path = {w.path: np.asarray(w.numpy(), dtype=np.float64) for w in model.weights}

    def grab(substr, kind):

        hits = [k for k in by_path if substr in k and k.rsplit("/", 1)[-1] == kind]
        if len(hits) != 1:
            sys.exit("expected exactly one weight matching %r/%r, got %r"
                     % (substr, kind, hits))
        return by_path[hits[0]]

    weights = {
        "fw_kernel":    grab("forward_gru", "kernel"),
        "fw_recurrent": grab("forward_gru", "recurrent_kernel"),
        "fw_bias":      grab("forward_gru", "bias"),
        "bw_kernel":    grab("backward_gru", "kernel"),
        "bw_recurrent": grab("backward_gru", "recurrent_kernel"),
        "bw_bias":      grab("backward_gru", "bias"),
        "g2_kernel":    grab("gru_64", "kernel"),
        "g2_recurrent": grab("gru_64", "recurrent_kernel"),
        "g2_bias":      grab("gru_64", "bias"),
        "d1_kernel":    grab("dense_64", "kernel"),
        "d1_bias":      grab("dense_64", "bias"),
        "d2_kernel":    grab("probabilities", "kernel"),
        "d2_bias":      grab("probabilities", "bias"),
    }

    assert weights["fw_kernel"].shape == (F, 384), weights["fw_kernel"].shape
    assert weights["fw_recurrent"].shape == (128, 384)
    assert weights["g2_kernel"].shape == (256, 192)

    rng = np.random.default_rng(1234)
    cases = []
    max_err = 0.0
    for i in range(6):

        x = rng.standard_normal((T, F)).astype(np.float32)
        keras_out = model.predict(x[None, ...], verbose=0)[0].astype(np.float64)
        mine = forward(weights, x.astype(np.float64))
        err = float(np.max(np.abs(keras_out - mine)))
        max_err = max(max_err, err)
        cases.append({"input": x.reshape(-1).tolist(),
                      "expected": keras_out.tolist()})
        print("  parity case %d  max abs err = %.3e" % (i, err))

    TOL = 1e-5
    if max_err > TOL:
        sys.exit("FORWARD PASS MISMATCH: max err %.3e > %.1e. Not writing anything — the "
                 "JS port would inherit this bug." % (max_err, TOL))
    print("numpy forward matches Keras (max err %.3e)" % max_err)

    os.makedirs(OUT_DIR, exist_ok=True)

    order = ["fw_kernel", "fw_recurrent", "fw_bias",
             "bw_kernel", "bw_recurrent", "bw_bias",
             "g2_kernel", "g2_recurrent", "g2_bias",
             "d1_kernel", "d1_bias", "d2_kernel", "d2_bias"]

    blobs, spec, offset = [], {}, 0
    for name in order:
        a = np.ascontiguousarray(weights[name], dtype=np.float32)
        spec[name] = {"shape": list(a.shape), "offset": offset, "length": int(a.size)}
        offset += int(a.size)
        blobs.append(a.reshape(-1))

    flat = np.concatenate(blobs)
    bin_path = os.path.join(OUT_DIR, "weights.bin")
    flat.tofile(bin_path)

    manifest = {
        "_comment": "Written by web/tools/export_model.py. weights.bin is a flat float32 "
                    "array; slice it with the offsets below. Gate order inside every GRU "
                    "kernel is z, r, h and bias row 0 is the input bias (reset_after=True).",
        "source_model": os.path.relpath(args.model, PROJECT_ROOT).replace("\\", "/"),
        "timesteps": int(T),
        "features": int(F),
        "labels": labels,
        "num_classes": int(num_classes),
        "float_count": int(flat.size),
        "weights": spec,
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=1)

    with open(os.path.join(OUT_DIR, "parity.json"), "w", encoding="utf-8") as fh:
        json.dump({"_comment": "web/tools/verify_infer.mjs checks the JS forward pass "
                               "against these Keras outputs.",
                   "timesteps": int(T), "features": int(F),
                   "tolerance": 1e-4, "cases": cases[:2]}, fh)

    print("\nwrote %s (%.2f MB)" % (bin_path, os.path.getsize(bin_path) / 1e6))
    print("wrote %s" % os.path.join(OUT_DIR, "manifest.json"))
    print("wrote %s" % os.path.join(OUT_DIR, "parity.json"))

if __name__ == "__main__":
    main()
