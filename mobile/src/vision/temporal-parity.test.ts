import assert from 'node:assert/strict';
import test, { describe } from 'node:test';

import { classifyTemporalSequence } from './temporal-classifier.ts';
import { TEMPORAL_LABELS } from './temporal-contract.generated.ts';
import { TEMPORAL_PARITY_CASES } from './temporal-parity.generated.ts';

/**
 * The TypeScript reader against Keras, on real held-out windows.
 *
 * This is the test that makes the whole export trustworthy. The reader implements the
 * network by hand, and the exporter folds batch normalisation into the convolutions —
 * two places where an arithmetic slip produces a model that runs happily and answers
 * wrongly, with nothing anywhere to catch it. Comparing against the trained model's
 * own answers is the only check that can.
 */
describe('the word reader agrees with the model it was exported from', () => {
  test('there are fixtures to check against', () => {
    assert.ok(TEMPORAL_PARITY_CASES.length > 0);
  });

  for (const testCase of TEMPORAL_PARITY_CASES) {
    test(`window #${testCase.index} matches Keras`, () => {
      const actual = classifyTemporalSequence(testCase.input);

      assert.equal(actual.length, TEMPORAL_LABELS.length);

      for (let i = 0; i < TEMPORAL_LABELS.length; i += 1) {
        const drift = Math.abs(actual[i] - testCase.expected[i]);
        assert.ok(
          drift < 2e-3,
          `${TEMPORAL_LABELS[i]}: expected ${testCase.expected[i]}, got ${actual[i]}`,
        );
      }

      // The ranking matters more than the exact probabilities: this is what decides
      // which word gets offered.
      assert.equal(argmax(actual), argmax(testCase.expected), 'top word differs');
    });
  }

  test('probabilities sum to one', () => {
    const total = [...classifyTemporalSequence(TEMPORAL_PARITY_CASES[0].input)].reduce(
      (a, b) => a + b,
      0,
    );
    assert.ok(Math.abs(total - 1) < 1e-4, `sum was ${total}`);
  });

  test('a malformed window is skipped, not thrown on', () => {
    // This runs inside the camera loop, where the right answer to one bad frame is to
    // drop it.
    const out = classifyTemporalSequence(new Float32Array(10));
    assert.equal(out.length, TEMPORAL_LABELS.length);
    assert.ok([...out].every((v) => v === 0));
  });
});

function argmax(values: Float32Array): number {
  let best = 0;
  for (let i = 1; i < values.length; i += 1) if (values[i] > values[best]) best = i;
  return best;
}
