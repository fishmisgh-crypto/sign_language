import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyLandmarks } from './classifier.ts';
import { LABELS } from './contract.generated.ts';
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

test('exported weights dimensions match Keras architecture exactly', () => {
  // Input: 63 -> 256
  assert.equal(LAYER_0_WEIGHTS.length, 63 * 256);
  assert.equal(LAYER_0_BIAS.length, 256);

  // Hidden 1: 256 -> 128
  assert.equal(LAYER_1_WEIGHTS.length, 256 * 128);
  assert.equal(LAYER_1_BIAS.length, 128);

  // Hidden 2: 128 -> 64
  assert.equal(LAYER_2_WEIGHTS.length, 128 * 64);
  assert.equal(LAYER_2_BIAS.length, 64);

  // Output: 64 -> 28
  assert.equal(LAYER_3_WEIGHTS.length, 64 * 28);
  assert.equal(LAYER_3_BIAS.length, 28);
});

test('classifier returns 28 probabilities summing to ~1.0', () => {
  const dummyFeatures = new Float32Array(63);
  dummyFeatures.fill(0.1);

  const probs = classifyLandmarks(dummyFeatures);
  assert.equal(probs.length, 28);

  const sum = probs.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-4, `Expected sum close to 1.0, got ${sum}`);

  for (let i = 0; i < probs.length; i += 1) {
    assert.ok(probs[i] >= 0, `Probability at index ${i} should be >= 0`);
    assert.ok(probs[i] <= 1, `Probability at index ${i} should be <= 1`);
  }
});

test('classifier handles all-zeros input deterministically', () => {
  const zeros = new Float32Array(63);
  const probs1 = classifyLandmarks(zeros);
  const probs2 = classifyLandmarks(zeros);

  assert.equal(probs1.length, 28);
  for (let i = 0; i < 28; i += 1) {
    assert.equal(probs1[i], probs2[i]);
  }
  const sum = probs1.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-4);
});

test('classifier is numerically stable on extreme inputs', () => {
  const high = new Float32Array(63);
  high.fill(50.0);
  const probsHigh = classifyLandmarks(high);
  const sumHigh = probsHigh.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sumHigh - 1.0) < 1e-4);

  const low = new Float32Array(63);
  low.fill(-50.0);
  const probsLow = classifyLandmarks(low);
  const sumLow = probsLow.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sumLow - 1.0) < 1e-4);
});

test('classifier returns zero probabilities for invalid input length', () => {
  const invalid = new Float32Array(20);
  const probs = classifyLandmarks(invalid);
  assert.equal(probs.length, 28);
  assert.equal(probs[0], 0);
});

test('classifier output corresponds to contract labels', () => {
  const features = new Float32Array(63);
  const probs = classifyLandmarks(features);
  assert.equal(probs.length, LABELS.length);
});
