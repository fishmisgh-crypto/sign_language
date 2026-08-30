import assert from 'node:assert/strict';
import test, { describe } from 'node:test';

import {
  BURST_SETTLE_FRAMES,
  MAX_BURST_FRAMES,
  MIN_BURST_FRAMES,
  MOTION_VELOCITY_THRESHOLD,
  MotionTracker,
  resampleBurst,
} from './motion-tracker.ts';
import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';

const F = TEMPORAL_FEATURES_PER_FRAME;
const T = TEMPORAL_TIMESTEPS;

/** A frame whose every coordinate is `value`. */
function frameAt(value: number): Float32Array {
  const f = new Float32Array(63);
  f.fill(value);
  return f;
}

/** Push `count` frames that move by `step` each time, returning the last sample. */
function move(tracker: MotionTracker, count: number, step: number, from = 0) {
  let last = tracker.pushFrame(frameAt(from));
  for (let i = 1; i <= count; i += 1) {
    last = tracker.pushFrame(frameAt(from + step * i));
  }
  return last;
}

describe('MotionTracker motion detection', () => {
  test('a still hand is static, and never opens a burst', () => {
    const tracker = new MotionTracker();
    tracker.pushFrame(frameAt(0.3));
    const result = tracker.pushFrame(frameAt(0.3));

    assert.equal(result.mode, 'static');
    assert.equal(result.velocity, 0);
    assert.equal(result.burstLength, 0);
    assert.equal(result.completedBurst, null);
    assert.equal(tracker.isCollecting, false);
  });

  test('displacement above the threshold reads as dynamic', () => {
    const tracker = new MotionTracker();
    tracker.pushFrame(frameAt(0));
    const result = tracker.pushFrame(frameAt(0.5));

    assert.equal(result.mode, 'dynamic');
    assert.ok(result.velocity > MOTION_VELOCITY_THRESHOLD);
    assert.equal(tracker.isCollecting, true);
  });

  test('the first frame has zero velocity — motion is unknowable before it', () => {
    const tracker = new MotionTracker();
    const result = tracker.pushFrame(frameAt(0.9));
    assert.equal(result.velocity, 0);
    assert.equal(result.mode, 'static');
  });

  test('a malformed frame resets rather than corrupting the burst', () => {
    const tracker = new MotionTracker();
    move(tracker, 10, 0.05);
    assert.equal(tracker.isCollecting, true);

    const result = tracker.pushFrame(new Float32Array(20));
    assert.equal(result.mode, 'static');
    assert.equal(result.velocity, 0);
    assert.equal(tracker.isCollecting, false);
  });
});

describe('MotionTracker burst capture', () => {
  test('a burst closes only after the hand settles', () => {
    const tracker = new MotionTracker();
    move(tracker, 12, 0.05);

    // Still frames, but one short of the settle count.
    const held = frameAt(0.6);
    for (let i = 0; i < BURST_SETTLE_FRAMES - 1; i += 1) {
      const r = tracker.pushFrame(held);
      assert.equal(r.completedBurst, null, `closed early at settle frame ${i}`);
    }

    const closed = tracker.pushFrame(held);
    assert.notEqual(closed.completedBurst, null);
    assert.equal(tracker.isCollecting, false);
  });

  test('a completed burst is exactly T x F, whatever its real duration', () => {
    for (const frames of [MIN_BURST_FRAMES, 20, 75]) {
      const tracker = new MotionTracker();
      move(tracker, frames, 0.03);
      const held = frameAt(0.03 * frames);
      let completed: Float32Array | null = null;
      for (let i = 0; i < BURST_SETTLE_FRAMES; i += 1) {
        completed = tracker.pushFrame(held).completedBurst ?? completed;
      }
      assert.notEqual(completed, null, `no burst for ${frames} frames`);
      assert.equal(completed!.length, T * F);
    }
  });

  test('a twitch shorter than MIN_BURST_FRAMES is discarded, not classified', () => {
    const tracker = new MotionTracker();
    // One large jump, then stillness: two rows of burst, well under the minimum.
    tracker.pushFrame(frameAt(0));
    tracker.pushFrame(frameAt(0.5));
    const held = frameAt(0.5);
    let completed: Float32Array | null = null;
    for (let i = 0; i < BURST_SETTLE_FRAMES; i += 1) {
      completed = tracker.pushFrame(held).completedBurst ?? completed;
    }
    assert.equal(completed, null);
    assert.equal(tracker.isCollecting, false);
  });

  test('a hand that never stops is cut off at MAX_BURST_FRAMES', () => {
    const tracker = new MotionTracker();
    let completed: Float32Array | null = null;
    for (let i = 0; i < MAX_BURST_FRAMES + 10; i += 1) {
      const r = tracker.pushFrame(frameAt(i * 0.05));
      if (r.completedBurst) completed = r.completedBurst;
    }
    assert.notEqual(completed, null);
    assert.equal(completed!.length, T * F);
  });

  test('reset drops an in-progress burst', () => {
    const tracker = new MotionTracker();
    move(tracker, 15, 0.05);
    assert.equal(tracker.isCollecting, true);

    tracker.reset();
    assert.equal(tracker.isCollecting, false);
    const result = tracker.pushFrame(frameAt(0.4));
    assert.equal(result.velocity, 0);
    assert.equal(result.burstLength, 0);
  });

  test('the delta block is the first difference of the coordinate block', () => {
    const tracker = new MotionTracker();
    tracker.pushFrame(frameAt(0.1));
    move(tracker, MIN_BURST_FRAMES + 2, 0.04, 0.1);

    const held = frameAt(0.1 + 0.04 * (MIN_BURST_FRAMES + 2));
    let completed: Float32Array | null = null;
    for (let i = 0; i < BURST_SETTLE_FRAMES; i += 1) {
      completed = tracker.pushFrame(held).completedBurst ?? completed;
    }
    assert.notEqual(completed, null);

    // Row 0 of the resampled burst: coordinates in [0,63), deltas in [63,126).
    // The deltas of a constant-step motion are the step itself.
    const firstDelta = completed![63];
    assert.ok(
      Math.abs(firstDelta - 0.04) < 1e-5,
      `expected the per-frame step in the delta block, got ${firstDelta}`,
    );
  });
});

describe('resampleBurst matches the Python interpolation', () => {
  test('an empty burst is all zeros', () => {
    const out = resampleBurst([]);
    assert.equal(out.length, T * F);
    assert.ok(out.every((v) => v === 0));
  });

  test('a single row is repeated, not padded with zeros', () => {
    const row = new Float32Array(F);
    row.fill(0.7);
    const out = resampleBurst([row]);
    assert.ok(out.every((v) => Math.abs(v - 0.7) < 1e-6));
  });

  test('endpoints are preserved exactly', () => {
    const first = new Float32Array(F);
    first.fill(1);
    const middle = new Float32Array(F);
    middle.fill(5);
    const last = new Float32Array(F);
    last.fill(9);

    const out = resampleBurst([first, middle, last]);
    assert.ok(Math.abs(out[0] - 1) < 1e-6, 'first row must survive');
    assert.ok(Math.abs(out[(T - 1) * F] - 9) < 1e-6, 'last row must survive');
  });

  test('interpolates linearly between rows', () => {
    // Two rows, 0 and 1: row t of the output should be t / (T - 1).
    const a = new Float32Array(F);
    const b = new Float32Array(F);
    b.fill(1);

    const out = resampleBurst([a, b]);
    for (const t of [0, 8, 16, 31]) {
      const expected = t / (T - 1);
      assert.ok(
        Math.abs(out[t * F] - expected) < 1e-6,
        `row ${t}: expected ${expected}, got ${out[t * F]}`,
      );
    }
  });
});
