/**
 * The word reader's forward pass, on the phone.
 *
 * Walks the exported layer list in order rather than hard-coding a shape. The
 * previous version implemented one specific network — two convolutions, a pool, two
 * dense layers — which meant the architecture lived in two places, and improving the
 * model meant hand-editing this file to match. Now a deeper model ships by
 * re-exporting.
 *
 * Batch normalisation never appears here: it is folded into the preceding convolution
 * at export, which is exact rather than approximate. `temporal-parity.test.ts` checks
 * this against Keras's own answers on real held-out windows, so a mistake in either
 * the fold or this loop fails a test rather than a user.
 *
 * ReLU is implicit after every convolution and every dense layer but the last, which
 * is softmax. That is the shape every exported model has had; a model that broke the
 * assumption would fail parity immediately.
 */
import {
  TEMPORAL_LAYERS,
  type TemporalLayer,
} from './temporal-weights.generated.ts';
import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_OUTPUT_CLASSES,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';

const T = TEMPORAL_TIMESTEPS;
const F = TEMPORAL_FEATURES_PER_FRAME;

/** [steps, channels] — the shape flowing between layers. */
type Activation = {
  steps: number;
  channels: number;
  data: Float32Array;
};

/**
 * Classify one window: [T x F] flattened, row-major by timestep.
 *
 * Returns a zero vector for a malformed window rather than throwing. This runs inside
 * the camera loop, where the right response to one bad frame is to skip it.
 */
export function classifyTemporalSequence(sequence: Float32Array): Float32Array {
  if (sequence.length !== T * F) {
    return new Float32Array(TEMPORAL_OUTPUT_CLASSES);
  }

  let current: Activation = { steps: T, channels: F, data: sequence };

  for (const layer of TEMPORAL_LAYERS) {
    current = apply(layer, current);
  }

  return current.data;
}

function apply(layer: TemporalLayer, input: Activation): Activation {
  switch (layer.type) {
    case 'conv':
      return convolve(layer, input);
    case 'maxpool':
      return maxPool(layer.size, input);
    case 'gap':
      return globalAveragePool(input);
    case 'dense':
      return dense(layer, input);
  }
}

/**
 * Same-padded 1D convolution with ReLU.
 *
 * Weights are indexed `[k][in][out]`, matching Keras's own layout, so the exporter
 * can ravel them without transposing — one fewer place for the two sides to disagree.
 */
function convolve(
  layer: Extract<TemporalLayer, { type: 'conv' }>,
  input: Activation,
): Activation {
  const { kernel, out: channelsOut, weights, bias } = layer;
  const { steps, channels: channelsIn, data } = input;

  // "same" padding: the kernel is centred, so it hangs off each end by half its width.
  const pad = Math.floor(kernel / 2);
  const result = new Float32Array(steps * channelsOut);

  for (let t = 0; t < steps; t += 1) {
    const outOffset = t * channelsOut;
    for (let co = 0; co < channelsOut; co += 1) {
      let sum = bias[co];
      for (let k = 0; k < kernel; k += 1) {
        const source = t + k - pad;
        if (source < 0 || source >= steps) continue;
        const inOffset = source * channelsIn;
        const weightOffset = k * channelsIn * channelsOut;
        for (let ci = 0; ci < channelsIn; ci += 1) {
          sum += data[inOffset + ci] * weights[weightOffset + ci * channelsOut + co];
        }
      }
      result[outOffset + co] = sum > 0 ? sum : 0;
    }
  }

  return { steps, channels: channelsOut, data: result };
}

/** Max over non-overlapping windows. A trailing partial window is dropped, as Keras does. */
function maxPool(size: number, input: Activation): Activation {
  const { steps, channels, data } = input;
  const outSteps = Math.floor(steps / size);
  const result = new Float32Array(outSteps * channels);

  for (let t = 0; t < outSteps; t += 1) {
    for (let c = 0; c < channels; c += 1) {
      let best = -Infinity;
      for (let k = 0; k < size; k += 1) {
        const value = data[(t * size + k) * channels + c];
        if (value > best) best = value;
      }
      result[t * channels + c] = best;
    }
  }

  return { steps: outSteps, channels, data: result };
}

/** Mean over time, collapsing to one row. */
function globalAveragePool(input: Activation): Activation {
  const { steps, channels, data } = input;
  const result = new Float32Array(channels);

  for (let c = 0; c < channels; c += 1) {
    let sum = 0;
    for (let t = 0; t < steps; t += 1) sum += data[t * channels + c];
    result[c] = sum / steps;
  }

  return { steps: 1, channels, data: result };
}

/** Fully connected, with ReLU or softmax. */
function dense(
  layer: Extract<TemporalLayer, { type: 'dense' }>,
  input: Activation,
): Activation {
  const { in: inDim, out: outDim, activation, weights, bias } = layer;
  const result = new Float32Array(outDim);

  for (let j = 0; j < outDim; j += 1) {
    let sum = bias[j];
    for (let i = 0; i < inDim; i += 1) {
      sum += input.data[i] * weights[i * outDim + j];
    }
    result[j] = sum;
  }

  if (activation === 'relu') {
    for (let j = 0; j < outDim; j += 1) {
      if (result[j] < 0) result[j] = 0;
    }
    return { steps: 1, channels: outDim, data: result };
  }

  // Softmax, shifted by the maximum so a large logit cannot overflow the exponential.
  let max = -Infinity;
  for (let j = 0; j < outDim; j += 1) if (result[j] > max) max = result[j];

  let total = 0;
  for (let j = 0; j < outDim; j += 1) {
    const value = Math.exp(result[j] - max);
    result[j] = value;
    total += value;
  }
  if (total > 0) {
    for (let j = 0; j < outDim; j += 1) result[j] /= total;
  }

  return { steps: 1, channels: outDim, data: result };
}
