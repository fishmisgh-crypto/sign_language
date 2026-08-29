import assert from 'node:assert/strict';
import test, { describe } from 'node:test';

import { MotionTracker, MOTION_VELOCITY_THRESHOLD } from './motion-tracker.ts';
import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';

describe('MotionTracker sliding window', () => {
  test('starts in static mode with zero velocity', () => {
    const tracker = new MotionTracker();
    const frame = new Float32Array(63);
    frame.fill(0.5);
    const result = tracker.pushFrame(frame);
    assert.equal(result.mode, 'static');
    assert.equal(result.velocity, 0);
    assert.equal(result.windowFilled, false);
  });

  test('reports dynamic mode when landmark displacement exceeds threshold', () => {
    const tracker = new MotionTracker();
    const frame1 = new Float32Array(63);
    frame1.fill(0.0);
    tracker.pushFrame(frame1);

    // Large displacement on every landmark
    const frame2 = new Float32Array(63);
    frame2.fill(0.5);
    const result = tracker.pushFrame(frame2);
    assert.equal(result.mode, 'dynamic');
    assert.ok(result.velocity > MOTION_VELOCITY_THRESHOLD);
  });

  test('reports static mode when hand is still', () => {
    const tracker = new MotionTracker();
    const frame = new Float32Array(63);
    frame.fill(0.3);
    tracker.pushFrame(frame);

    // Identical frame -> zero displacement
    const result = tracker.pushFrame(new Float32Array(frame));
    assert.equal(result.mode, 'static');
    assert.equal(result.velocity, 0);
  });

  test('fills the window after T frames', () => {
    const tracker = new MotionTracker();
    const T = TEMPORAL_TIMESTEPS;
    for (let i = 0; i < T - 1; i += 1) {
      const f = new Float32Array(63);
      f.fill(0.01 * i);
      const r = tracker.pushFrame(f);
      assert.equal(r.windowFilled, false);
    }
    const last = new Float32Array(63);
    last.fill(0.5);
    const result = tracker.pushFrame(last);
    assert.equal(result.windowFilled, true);
  });

  test('produces a sequence tensor of correct length', () => {
    const tracker = new MotionTracker();
    const frame = new Float32Array(63);
    frame.fill(0.1);
    const result = tracker.pushFrame(frame);
    assert.equal(
      result.sequenceTensor.length,
      TEMPORAL_TIMESTEPS * TEMPORAL_FEATURES_PER_FRAME,
    );
  });

  test('rejects invalid frame lengths gracefully', () => {
    const tracker = new MotionTracker();
    const bad = new Float32Array(20);
    const result = tracker.pushFrame(bad);
    assert.equal(result.mode, 'static');
    assert.equal(result.velocity, 0);
    assert.equal(result.windowFilled, false);
  });

  test('reset clears all state', () => {
    const tracker = new MotionTracker();
    const frame = new Float32Array(63);
    frame.fill(0.5);
    for (let i = 0; i < 40; i += 1) tracker.pushFrame(frame);
    tracker.reset();
    const result = tracker.pushFrame(frame);
    assert.equal(result.velocity, 0); // No previous frame after reset
    assert.equal(result.windowFilled, false);
  });
});
