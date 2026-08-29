import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyTemporalSequence } from './temporal-classifier.ts';
import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_LABELS,
  TEMPORAL_OUTPUT_CLASSES,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';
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

test('exported temporal weights match 1D CNN architecture exactly', () => {
  const F = TEMPORAL_FEATURES_PER_FRAME; // 126
  const C1 = 64;
  const C2 = 64;
  const H1 = 48;
  const OUT = TEMPORAL_OUTPUT_CLASSES; // 6

  // Conv 1
  assert.equal(CONV1_WEIGHTS.length, 3 * F * C1);
  assert.equal(CONV1_BIAS.length, C1);
  assert.equal(BN1_GAMMA.length, C1);
  assert.equal(BN1_BETA.length, C1);
  assert.equal(BN1_MEAN.length, C1);
  assert.equal(BN1_VAR.length, C1);

  // Conv 2
  assert.equal(CONV2_WEIGHTS.length, 3 * C1 * C2);
  assert.equal(CONV2_BIAS.length, C2);
  assert.equal(BN2_GAMMA.length, C2);
  assert.equal(BN2_BETA.length, C2);
  assert.equal(BN2_MEAN.length, C2);
  assert.equal(BN2_VAR.length, C2);

  // Dense 1 & Out
  assert.equal(DENSE1_WEIGHTS.length, C2 * H1);
  assert.equal(DENSE1_BIAS.length, H1);
  assert.equal(DENSE_OUT_WEIGHTS.length, H1 * OUT);
  assert.equal(DENSE_OUT_BIAS.length, OUT);
});

test('temporal classifier returns 6 probabilities summing to ~1.0', () => {
  const seq = new Float32Array(TEMPORAL_TIMESTEPS * TEMPORAL_FEATURES_PER_FRAME);
  seq.fill(0.05);

  const probs = classifyTemporalSequence(seq);
  assert.equal(probs.length, TEMPORAL_OUTPUT_CLASSES);
  assert.equal(probs.length, TEMPORAL_LABELS.length);

  const sum = probs.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-4, `Expected sum ~ 1.0, got ${sum}`);

  for (let i = 0; i < probs.length; i += 1) {
    assert.ok(probs[i] >= 0, `Probability at ${i} should be >= 0`);
    assert.ok(probs[i] <= 1, `Probability at ${i} should be <= 1`);
  }
});

test('temporal classifier handles invalid shape safely', () => {
  const invalid = new Float32Array(50);
  const probs = classifyTemporalSequence(invalid);
  assert.equal(probs.length, TEMPORAL_OUTPUT_CLASSES);
  assert.equal(probs[0], 0);
});

test('temporal classifier handles zeros deterministically', () => {
  const zeros = new Float32Array(TEMPORAL_TIMESTEPS * TEMPORAL_FEATURES_PER_FRAME);
  const p1 = classifyTemporalSequence(zeros);
  const p2 = classifyTemporalSequence(zeros);

  for (let i = 0; i < TEMPORAL_OUTPUT_CLASSES; i += 1) {
    assert.equal(p1[i], p2[i]);
  }
});
