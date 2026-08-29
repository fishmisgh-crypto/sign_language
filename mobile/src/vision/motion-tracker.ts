/**
 * Real-time Hand Landmark Motion & Velocity Tracker.
 *
 * Maintains a fixed-size temporal sliding window of T=32 frames,
 * computes frame-to-frame displacement vectors, and distinguishes
 * static handshapes (for fingerspelling) from dynamic motion signs.
 */

import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';

const T = TEMPORAL_TIMESTEPS; // 32
const F = TEMPORAL_FEATURES_PER_FRAME; // 126: 63 normalized coords + 63 velocity deltas
const NUM_LANDMARKS = 21;

/** Displacement threshold (in normalized coordinates) separating still handshapes from active motion */
export const MOTION_VELOCITY_THRESHOLD = 0.018;

export type MotionMode = 'static' | 'dynamic';

export class MotionTracker {
  private buffer = new Float32Array(T * F);
  private lastLandmarks: Float32Array | null = null;
  private frameCount = 0;
  private currentVelocity = 0;

  /** Push a new normalized frame (63 floats) and return current motion mode */
  pushFrame(normalizedLandmarks: Float32Array): {
    mode: MotionMode;
    velocity: number;
    windowFilled: boolean;
    sequenceTensor: Float32Array;
  } {
    if (normalizedLandmarks.length !== 63) {
      this.reset();
      return {
        mode: 'static',
        velocity: 0,
        windowFilled: false,
        sequenceTensor: this.buffer,
      };
    }

    // Compute velocity deltas (dx, dy, dz)
    const deltas = new Float32Array(63);
    let totalDisplacement = 0;

    if (this.lastLandmarks !== null) {
      for (let i = 0; i < NUM_LANDMARKS; i += 1) {
        const dx = normalizedLandmarks[i * 3 + 0] - this.lastLandmarks[i * 3 + 0];
        const dy = normalizedLandmarks[i * 3 + 1] - this.lastLandmarks[i * 3 + 1];
        const dz = normalizedLandmarks[i * 3 + 2] - this.lastLandmarks[i * 3 + 2];
        deltas[i * 3 + 0] = dx;
        deltas[i * 3 + 1] = dy;
        deltas[i * 3 + 2] = dz;
        totalDisplacement += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
      this.currentVelocity = totalDisplacement / NUM_LANDMARKS;
    } else {
      this.currentVelocity = 0;
    }

    this.lastLandmarks = new Float32Array(normalizedLandmarks);

    // Shift buffer left by 1 frame (F floats)
    this.buffer.copyWithin(0, F);

    // Insert new frame at tail: 63 coords + 63 deltas
    const tailOffset = (T - 1) * F;
    this.buffer.set(normalizedLandmarks, tailOffset);
    this.buffer.set(deltas, tailOffset + 63);

    this.frameCount += 1;
    const windowFilled = this.frameCount >= T;

    const mode: MotionMode =
      this.currentVelocity >= MOTION_VELOCITY_THRESHOLD ? 'dynamic' : 'static';

    return {
      mode,
      velocity: this.currentVelocity,
      windowFilled,
      sequenceTensor: this.buffer,
    };
  }

  reset(): void {
    this.buffer.fill(0);
    this.lastLandmarks = null;
    this.frameCount = 0;
    this.currentVelocity = 0;
  }
}
