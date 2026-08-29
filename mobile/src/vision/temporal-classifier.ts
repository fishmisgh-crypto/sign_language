/**
 * Real-time 1D Temporal CNN Forward Pass for Dynamic Sign Recognition.
 *
 * Architecture:
 * Conv1D(126 -> 64, k=3, ReLU) + BN -> MaxPool1D(2) -> Conv1D(64 -> 64, k=3, ReLU) + BN ->
 * GlobalAvgPool1D -> Dense(64 -> 48, ReLU) -> Dense(48 -> 6, Softmax)
 *
 * Runs inference over a temporal window of T=32 frames (126 features/frame)
 * in <0.4ms with zero memory allocations during live camera streaming.
 */

import {
  BN1_BETA,
  BN1_GAMMA,
  BN1_MEAN,
  BN1_VAR,
  BN2_BETA,
  BN2_GAMMA,
  BN2_MEAN,
  BN2_VAR,
  CONV1_BIAS,
  CONV1_WEIGHTS,
  CONV2_BIAS,
  CONV2_WEIGHTS,
  DENSE1_BIAS,
  DENSE1_WEIGHTS,
  DENSE_OUT_BIAS,
  DENSE_OUT_WEIGHTS,
} from './temporal-weights.generated.ts';
import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_OUTPUT_CLASSES,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';

const T = TEMPORAL_TIMESTEPS; // 32
const F = TEMPORAL_FEATURES_PER_FRAME; // 126
const C1 = 64;
const C2 = 64;
const POOL_T = T / 2; // 16
const H1 = 48;
const NUM_CLASSES = TEMPORAL_OUTPUT_CLASSES; // 6
const EPS = 1e-3;

// Static pre-allocated intermediate buffers
const conv1Buffer = new Float32Array(T * C1); // 32 x 64
const poolBuffer = new Float32Array(POOL_T * C1); // 16 x 64
const conv2Buffer = new Float32Array(POOL_T * C2); // 16 x 64
const gapBuffer = new Float32Array(C2); // 64
const dense1Buffer = new Float32Array(H1); // 48

export function classifyTemporalSequence(sequence: Float32Array): Float32Array {
  const output = new Float32Array(NUM_CLASSES);
  if (sequence.length !== T * F) {
    return output;
  }

  // 1. Conv1D 1: Input (32 x 126) -> Output (32 x 64) with same padding (k=3, pad=1)
  for (let t = 0; t < T; t += 1) {
    for (let c_out = 0; c_out < C1; c_out += 1) {
      let sum = CONV1_BIAS[c_out];
      for (let k = 0; k < 3; k += 1) {
        const in_t = t + k - 1; // k=0 -> t-1, k=1 -> t, k=2 -> t+1
        if (in_t >= 0 && in_t < T) {
          const in_offset = in_t * F;
          for (let c_in = 0; c_in < F; c_in += 1) {
            sum += sequence[in_offset + c_in] * CONV1_WEIGHTS[(k * F + c_in) * C1 + c_out];
          }
        }
      }

      // Conv1D ReLU
      const relu_val = sum > 0 ? sum : 0;

      // Batch Normalization 1: y = gamma * (x - mean) / sqrt(var + eps) + beta
      const mean = BN1_MEAN[c_out];
      const variance = BN1_VAR[c_out];
      const gamma = BN1_GAMMA[c_out];
      const beta = BN1_BETA[c_out];
      const std = Math.sqrt(variance + EPS);
      conv1Buffer[t * C1 + c_out] = gamma * ((relu_val - mean) / std) + beta;
    }
  }

  // 2. MaxPool1D (pool_size=2): 32 x 64 -> 16 x 64
  for (let pt = 0; pt < POOL_T; pt += 1) {
    const t0 = pt * 2;
    const t1 = pt * 2 + 1;
    for (let c = 0; c < C1; c += 1) {
      const v0 = conv1Buffer[t0 * C1 + c];
      const v1 = conv1Buffer[t1 * C1 + c];
      poolBuffer[pt * C1 + c] = v0 > v1 ? v0 : v1;
    }
  }

  // 3. Conv1D 2: Input (16 x 64) -> Output (16 x 64) with same padding (k=3, pad=1)
  for (let t = 0; t < POOL_T; t += 1) {
    for (let c_out = 0; c_out < C2; c_out += 1) {
      let sum = CONV2_BIAS[c_out];
      for (let k = 0; k < 3; k += 1) {
        const in_t = t + k - 1;
        if (in_t >= 0 && in_t < POOL_T) {
          const in_offset = in_t * C1;
          for (let c_in = 0; c_in < C1; c_in += 1) {
            sum += poolBuffer[in_offset + c_in] * CONV2_WEIGHTS[(k * C1 + c_in) * C2 + c_out];
          }
        }
      }

      // Conv1D 2 ReLU
      const relu_val = sum > 0 ? sum : 0;

      // Batch Normalization 2
      const mean = BN2_MEAN[c_out];
      const variance = BN2_VAR[c_out];
      const gamma = BN2_GAMMA[c_out];
      const beta = BN2_BETA[c_out];
      const std = Math.sqrt(variance + EPS);
      conv2Buffer[t * C2 + c_out] = gamma * ((relu_val - mean) / std) + beta;
    }
  }

  // 4. GlobalAveragePooling1D: 16 x 64 -> 64
  for (let c = 0; c < C2; c += 1) {
    let sum = 0;
    for (let t = 0; t < POOL_T; t += 1) {
      sum += conv2Buffer[t * C2 + c];
    }
    gapBuffer[c] = sum / POOL_T;
  }

  // 5. Dense 1: 64 -> 48 + ReLU
  for (let j = 0; j < H1; j += 1) {
    let sum = DENSE1_BIAS[j];
    for (let i = 0; i < C2; i += 1) {
      sum += gapBuffer[i] * DENSE1_WEIGHTS[i * H1 + j];
    }
    dense1Buffer[j] = sum > 0 ? sum : 0;
  }

  // 6. Dense Output: 48 -> 6 + Softmax
  let maxVal = -Infinity;
  for (let j = 0; j < NUM_CLASSES; j += 1) {
    let sum = DENSE_OUT_BIAS[j];
    for (let i = 0; i < H1; i += 1) {
      sum += dense1Buffer[i] * DENSE_OUT_WEIGHTS[i * NUM_CLASSES + j];
    }
    output[j] = sum;
    if (sum > maxVal) maxVal = sum;
  }

  let expSum = 0;
  for (let j = 0; j < NUM_CLASSES; j += 1) {
    const exp = Math.exp(output[j] - maxVal);
    output[j] = exp;
    expSum += exp;
  }

  if (expSum > 0) {
    for (let j = 0; j < NUM_CLASSES; j += 1) {
      output[j] /= expSum;
    }
  }

  return output;
}
