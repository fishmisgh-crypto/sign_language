"""Export the word reader into the weights the app runs.

Two jobs:

**Fold batch normalisation into the convolutions.** At inference a BatchNormalization
layer is a fixed per-channel affine transform, `gamma * (x - mean) / sqrt(var + eps) +
beta`. Because it sits immediately after a convolution with no non-linearity between
them, it folds exactly into that convolution's weights and bias:

    W' = W * s        b' = (b - mean) * s + beta,   s = gamma / sqrt(var + eps)

The phone therefore never implements batch norm. This is not an approximation — the
folded network is numerically the same function, which the parity fixtures then check
against Keras rather than trust.

**Emit a layer list rather than four named constants.** The previous export hard-coded
`CONV1`, `CONV2`, `DENSE1`, `DENSE_OUT`, which meant the architecture lived in two
places and a deeper model could not ship without hand-editing the reader.
"""

from __future__ import annotations

import base64
import io
import json
import os
import sys

import numpy as np

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML = os.path.join(REPO, "ml")
MOBILE_SRC = os.path.join(REPO, "mobile", "src", "vision")

EPS_FALLBACK = 1e-3


def fold(model):
    """Model -> an ordered list of plain layers the reader can execute."""
    from tensorflow import keras

    layers = list(model.layers)
    out: list[dict] = []
    i = 0

    while i < len(layers):
        layer = layers[i]

        if isinstance(layer, keras.layers.Conv1D):
            W, b = layer.get_weights()  # W: [k, in, out]

            nxt = layers[i + 1] if i + 1 < len(layers) else None
            if isinstance(nxt, keras.layers.BatchNormalization):
                gamma, beta, mean, var = nxt.get_weights()
                eps = float(getattr(nxt, "epsilon", EPS_FALLBACK))
                scale = gamma / np.sqrt(var + eps)
                W = W * scale[None, None, :]
                b = (b - mean) * scale + beta
                i += 1  # the batch-norm layer is now inside the convolution

            out.append(
                {
                    "type": "conv",
                    "kernel": int(W.shape[0]),
                    "in": int(W.shape[1]),
                    "out": int(W.shape[2]),
                    # Row-major [k][in][out], which is how the reader indexes it.
                    "weights": W.astype(np.float32).ravel().tolist(),
                    "bias": b.astype(np.float32).ravel().tolist(),
                }
            )

        elif isinstance(layer, keras.layers.MaxPooling1D):
            out.append({"type": "maxpool", "size": int(layer.pool_size[0])})

        elif isinstance(layer, keras.layers.GlobalAveragePooling1D):
            out.append({"type": "gap"})

        elif isinstance(layer, keras.layers.Dense):
            W, b = layer.get_weights()  # [in, out]
            activation = keras.activations.serialize(layer.activation)
            name = activation if isinstance(activation, str) else activation.get("class_name", "linear")
            out.append(
                {
                    "type": "dense",
                    "in": int(W.shape[0]),
                    "out": int(W.shape[1]),
                    "activation": "softmax" if "softmax" in str(name) else "relu",
                    "weights": W.astype(np.float32).ravel().tolist(),
                    "bias": b.astype(np.float32).ravel().tolist(),
                }
            )

        # Activation, Dropout and InputLayer carry nothing at inference. ReLU is
        # implicit after every conv and every non-final dense, which the reader
        # applies; a model that broke that assumption would fail the parity check.

        i += 1

    return out


def main() -> None:
    from tensorflow import keras

    source = os.path.join(ML, "artifacts_temporal_v2")
    model = keras.models.load_model(os.path.join(source, "temporal_model.keras"))
    with io.open(os.path.join(source, "evaluation_report.json"), encoding="utf-8") as fh:
        report = json.load(fh)

    labels = report["classes"]
    layers = fold(model)

    shapes = " -> ".join(
        f"conv{l['out']}" if l["type"] == "conv"
        else "pool" if l["type"] == "maxpool"
        else "gap" if l["type"] == "gap"
        else f"dense{l['out']}"
        for l in layers
    )
    print("folded:", shapes)

    # Parity fixtures: real validation windows and what Keras answers for them, so the
    # TypeScript is checked against the trained model rather than against itself.
    import experiment_temporal_suite as suite  # noqa: E402

    sys.path.insert(0, ML)
    rows = suite.load_dataset()
    val_people = set(report["val_participants"])
    val_rows = [r for r in rows if r["participant_id"] in val_people]
    X = suite.extract_dataset(val_rows, target_T=report["timesteps"])
    picks = list(range(0, min(len(X), 160), 24))
    fixtures = [
        {
            "index": int(i),
            "input": X[i].astype(np.float32).ravel().tolist(),
            "expected": model.predict(X[i : i + 1], verbose=0)[0].astype(np.float32).tolist(),
        }
        for i in picks
    ]

    def packed(values: list[float]) -> str:
        """Float32 array as base64.

        Not a size trick — a startup one. A quarter of a million number literals is
        about 3 MB of source that the JavaScript engine parses one token at a time
        before the first frame renders. The same numbers as bytes are a third of the
        size and decode in one pass.
        """
        raw = np.asarray(values, dtype=np.float32).tobytes()
        return base64.b64encode(raw).decode("ascii")

    body = [
        "// GENERATED by ml/export_temporal_weights.py — do not edit by hand.",
        "//",
        "// Batch normalisation is already folded into the convolutions, so this is a plain",
        "// stack of convolutions, pools and dense layers. `temporal-classifier.ts` walks it",
        "// in order; adding a layer here needs no change there.",
        "",
        "import { unpack } from './unpack.ts';",
        "",
        "export type TemporalLayer =",
        "  | { type: 'conv'; kernel: number; in: number; out: number; weights: Float32Array; bias: Float32Array }",
        "  | { type: 'maxpool'; size: number }",
        "  | { type: 'gap' }",
        "  | { type: 'dense'; in: number; out: number; activation: 'relu' | 'softmax'; weights: Float32Array; bias: Float32Array };",
        "",
        "export const TEMPORAL_LAYERS: readonly TemporalLayer[] = [",
    ]

    for layer in layers:
        if layer["type"] == "conv":
            body.append(
                f"  {{ type: 'conv', kernel: {layer['kernel']}, in: {layer['in']}, out: {layer['out']},"
            )
            body.append(f"    weights: unpack('{packed(layer['weights'])}'),")
            body.append(f"    bias: unpack('{packed(layer['bias'])}') }},")
        elif layer["type"] == "maxpool":
            body.append(f"  {{ type: 'maxpool', size: {layer['size']} }},")
        elif layer["type"] == "gap":
            body.append("  { type: 'gap' },")
        else:
            body.append(
                f"  {{ type: 'dense', in: {layer['in']}, out: {layer['out']}, activation: '{layer['activation']}',"
            )
            body.append(f"    weights: unpack('{packed(layer['weights'])}'),")
            body.append(f"    bias: unpack('{packed(layer['bias'])}') }},")

    body.append("];")
    body.append("")

    out_path = os.path.join(MOBILE_SRC, "temporal-weights.generated.ts")
    io.open(out_path, "w", encoding="utf-8").write("\n".join(body))
    print("wrote", out_path)

    # Contract
    contract = [
        "// GENERATED by ml/export_temporal_weights.py — do not edit by hand.",
        "",
        "/** Words the reader knows. */",
        "export const TEMPORAL_LABELS = ["
        + ", ".join(f'"{l}"' for l in labels)
        + "] as const;",
        "",
        "export type TemporalLabel = (typeof TEMPORAL_LABELS)[number];",
        "",
        f"export const TEMPORAL_TIMESTEPS = {report['timesteps']} as const;",
        f"export const TEMPORAL_FEATURES_PER_FRAME = {report['features']} as const;",
        f"export const TEMPORAL_INPUT_SHAPE = [1, {report['timesteps']}, {report['features']}] as const;",
        f"export const TEMPORAL_OUTPUT_CLASSES = {len(labels)} as const;",
        "",
        "/** Measured with every recording from seven people held out of training. */",
        f"export const TEMPORAL_VAL_ACCURACY = {report['val_accuracy']:.10f};",
        f"export const TEMPORAL_MACRO_F1 = {report['macro_f1']:.10f};",
        "",
        "export const TEMPORAL_PER_CLASS_RECALL: Readonly<Record<TemporalLabel, number>> = {",
    ]
    for label in labels:
        contract.append(f'  "{label}": {report["per_class_recall"][label]:.10f},')
    contract.append("};")
    contract.append("")
    contract.append(
        "export const TEMPORAL_PER_CLASS_PRECISION: Readonly<Record<TemporalLabel, number>> = {"
    )
    for label in labels:
        contract.append(f'  "{label}": {report["per_class_precision"][label]:.10f},')
    contract.append("};")
    contract.append("")
    contract.append("export const TEMPORAL_PER_CLASS_F1: Readonly<Record<TemporalLabel, number>> = {")
    for label in labels:
        contract.append(f'  "{label}": {report["per_class_f1"][label]:.10f},')
    contract.append("};")
    contract.append("")

    contract_path = os.path.join(MOBILE_SRC, "temporal-contract.generated.ts")
    io.open(contract_path, "w", encoding="utf-8").write("\n".join(contract))
    print("wrote", contract_path)

    # Parity fixtures
    fixture_lines = [
        "// GENERATED by ml/export_temporal_weights.py — do not edit by hand.",
        "//",
        "// Real held-out windows and what Keras answers for them. The TypeScript reader is",
        "// checked against the trained model, not against its own arithmetic.",
        "",
        "import { unpack } from './unpack.ts';",
        "",
        "export type TemporalParityCase = {",
        "  index: number;",
        "  input: Float32Array;",
        "  expected: Float32Array;",
        "};",
        "",
        "export const TEMPORAL_PARITY_CASES: readonly TemporalParityCase[] = [",
    ]
    for f in fixtures:
        fixture_lines.append(f"  {{ index: {f['index']},")
        fixture_lines.append(f"    input: unpack('{packed(f['input'])}'),")
        fixture_lines.append(f"    expected: unpack('{packed(f['expected'])}') }},")
    fixture_lines.append("];")
    fixture_lines.append("")

    parity_path = os.path.join(MOBILE_SRC, "temporal-parity.generated.ts")
    io.open(parity_path, "w", encoding="utf-8").write("\n".join(fixture_lines))
    print("wrote", parity_path, f"({len(fixtures)} cases)")


if __name__ == "__main__":
    sys.path.insert(0, ML)
    main()
