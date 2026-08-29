import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { describe } from 'node:test';
import { fileURLToPath } from 'node:url';

import { classifyTemporalSequence } from './temporal-classifier.ts';
import { TEMPORAL_LABELS } from './temporal-contract.generated.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Temporal Model Mathematical Parity (Keras vs TypeScript)', () => {
  const jsonPath = path.resolve(
    __dirname,
    '../../../../ml/temporal_model_parity_vectors.json',
  );

  const fallbackPath = path.resolve(
    process.cwd(),
    '../ml/temporal_model_parity_vectors.json',
  );

  const finalPath = fs.existsSync(jsonPath) ? jsonPath : fallbackPath;

  if (!fs.existsSync(finalPath)) {
    test.skip('temporal_model_parity_vectors.json not found', () => {});
    return;
  }

  const data = JSON.parse(fs.readFileSync(finalPath, 'utf-8'));
  const vectors = data.vectors;

  test('parity fixture contains valid test vectors', () => {
    assert.ok(Array.isArray(vectors));
    assert.ok(vectors.length > 0);
  });

  for (const v of vectors) {
    test(`parity vector #${v.index} (${v.true_label}) matches Keras predictions`, () => {
      const input = new Float32Array(v.input_flat);
      const output = classifyTemporalSequence(input);

      assert.equal(output.length, v.expected_probabilities.length);

      // Verify probability tolerance within 1e-3
      for (let i = 0; i < output.length; i += 1) {
        const expected = v.expected_probabilities[i];
        const actual = output[i];
        const diff = Math.abs(actual - expected);
        assert.ok(
          diff < 1e-3,
          `Class ${TEMPORAL_LABELS[i]}: expected ${expected}, got ${actual} (diff ${diff})`,
        );
      }

      // Verify top-1 class decision parity
      let topIdx = 0;
      let topProb = output[0];
      for (let i = 1; i < output.length; i += 1) {
        if (output[i] > topProb) {
          topProb = output[i];
          topIdx = i;
        }
      }

      const predictedClass = TEMPORAL_LABELS[topIdx];
      assert.equal(
        predictedClass,
        v.expected_top_class,
        `Top predicted class ${predictedClass} does not match Keras expected ${v.expected_top_class}`,
      );
    });
  }
});
