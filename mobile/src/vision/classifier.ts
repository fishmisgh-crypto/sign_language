/**
 * Fast client-side forward pass for the trained landmark alphabet classifier.
 *
 * Implements:
 * Dense(63 -> 256, ReLU) -> Dense(256 -> 128, ReLU) -> Dense(128 -> 64, ReLU) -> Dense(64 -> 28, Softmax)
 *
 * Takes 63 normalized coordinates and returns 28 softmax probabilities in <0.2ms.
 */
import {
  LAYER_0_BIAS,
  LAYER_0_WEIGHTS,
  LAYER_1_BIAS,
  LAYER_1_WEIGHTS,
  LAYER_2_BIAS,
  LAYER_2_WEIGHTS,
  LAYER_3_BIAS,
  LAYER_3_WEIGHTS,
} from './model-weights.generated.ts';

const IN_DIM = 63;
const H1_DIM = 256;
const H2_DIM = 128;
const H3_DIM = 64;
const OUT_DIM = 28;

// Pre-allocated buffers to prevent GC pressure during real-time 30-60 FPS camera loop
const h1Buffer = new Float32Array(H1_DIM);
const h2Buffer = new Float32Array(H2_DIM);
const h3Buffer = new Float32Array(H3_DIM);

export function classifyLandmarks(features: Float32Array): Float32Array {
  const output = new Float32Array(OUT_DIM);
  if (features.length !== IN_DIM) {
    return output;
  }

  // Layer 0: 63 -> 256 + ReLU
  for (let j = 0; j < H1_DIM; j += 1) {
    let sum = LAYER_0_BIAS[j];
    for (let i = 0; i < IN_DIM; i += 1) {
      sum += features[i] * LAYER_0_WEIGHTS[i * H1_DIM + j];
    }
    h1Buffer[j] = sum > 0 ? sum : 0;
  }

  // Layer 1: 256 -> 128 + ReLU
  for (let j = 0; j < H2_DIM; j += 1) {
    let sum = LAYER_1_BIAS[j];
    for (let i = 0; i < H1_DIM; i += 1) {
      sum += h1Buffer[i] * LAYER_1_WEIGHTS[i * H2_DIM + j];
    }
    h2Buffer[j] = sum > 0 ? sum : 0;
  }

  // Layer 2: 128 -> 64 + ReLU
  for (let j = 0; j < H3_DIM; j += 1) {
    let sum = LAYER_2_BIAS[j];
    for (let i = 0; i < H2_DIM; i += 1) {
      sum += h2Buffer[i] * LAYER_2_WEIGHTS[i * H3_DIM + j];
    }
    h3Buffer[j] = sum > 0 ? sum : 0;
  }

  // Layer 3: 64 -> 28 + Softmax
  let maxVal = -Infinity;
  for (let j = 0; j < OUT_DIM; j += 1) {
    let sum = LAYER_3_BIAS[j];
    for (let i = 0; i < H3_DIM; i += 1) {
      sum += h3Buffer[i] * LAYER_3_WEIGHTS[i * OUT_DIM + j];
    }
    output[j] = sum;
    if (sum > maxVal) maxVal = sum;
  }

  let expSum = 0;
  for (let j = 0; j < OUT_DIM; j += 1) {
    const exp = Math.exp(output[j] - maxVal);
    output[j] = exp;
    expSum += exp;
  }

  if (expSum > 0) {
    for (let j = 0; j < OUT_DIM; j += 1) {
      output[j] /= expSum;
    }
  }

  return output;
}
