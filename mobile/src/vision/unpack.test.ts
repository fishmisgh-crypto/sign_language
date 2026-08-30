import assert from 'node:assert/strict';
import test, { describe } from 'node:test';

import { unpack } from './unpack.ts';

/** The same encoding the exporter uses, so the test checks the real contract. */
function pack(values: number[]): string {
  const bytes = new Uint8Array(new Float32Array(values).buffer);
  return Buffer.from(bytes).toString('base64');
}

describe('unpack', () => {
  test('round-trips exactly — these are weights, not measurements', () => {
    const values = [0, 1, -1, 0.5, -0.5, 3.14159, 1e-8, -1e8, 2 ** 24];
    const out = unpack(pack(values));

    assert.equal(out.length, values.length);
    for (let i = 0; i < values.length; i += 1) {
      // Float32 round-trip through bytes is lossless, so this is an exact check.
      assert.equal(out[i], Math.fround(values[i]), `index ${i}`);
    }
  });

  test('handles every padding length', () => {
    // Lengths 1, 2 and 3 floats exercise the three padding cases, and getting the
    // padding wrong is how a decoder ends up one or two bytes short of the last value.
    for (const count of [1, 2, 3, 4, 5]) {
      const values = Array.from({ length: count }, (_, i) => i + 0.25);
      const out = unpack(pack(values));
      assert.equal(out.length, count, `count ${count}`);
      assert.equal(out[count - 1], Math.fround(values[count - 1]));
    }
  });

  test('an empty payload is an empty array, not a throw', () => {
    assert.equal(unpack('').length, 0);
  });

  test('survives a large payload', () => {
    const values = Array.from({ length: 5000 }, (_, i) => Math.sin(i) * 1000);
    const out = unpack(pack(values));
    assert.equal(out.length, values.length);
    assert.equal(out[4999], Math.fround(values[4999]));
  });
});
