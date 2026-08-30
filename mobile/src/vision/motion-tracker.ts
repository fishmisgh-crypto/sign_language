/**
 * Turns a live landmark stream into the shape the temporal model was trained on.
 *
 * THE MISMATCH THIS FILE EXISTS TO CLOSE
 *
 * `ml/experiment_temporal_suite.py` resamples each *whole* sign — however many
 * frames it happened to take — to exactly 32 rows before training. A sign is
 * therefore represented by its shape through time, not by its duration.
 *
 * A naive sliding window does something different: 32 consecutive camera frames
 * is a fixed ~1.07s at 30fps. A sign performed in half a second, or in two, never
 * lands in the trained representation, and the model returns confident nonsense
 * rather than an error. So the tracker buffers a motion *burst* — from the moment
 * the hand starts moving until it settles — and resamples that burst to 32 rows
 * with the same linear interpolation the Python uses.
 *
 * The 126 features per row are 63 normalised coordinates followed by their 63
 * first differences, which is exactly what `extract_raw_sequence` concatenates.
 */

import {
  TEMPORAL_FEATURES_PER_FRAME,
  TEMPORAL_TIMESTEPS,
} from './temporal-contract.generated.ts';
import { HAND_FEATURES, NUM_LANDMARKS } from './landmarks.ts';

const T = TEMPORAL_TIMESTEPS; // 32
const F = TEMPORAL_FEATURES_PER_FRAME; // 126

/**
 * Mean per-landmark displacement, in normalised units, that separates a held
 * handshape from an actual movement. Measured: every one of the six trained signs
 * has a mean velocity above 0.016 (`ml/artifacts_temporal/evaluation_report.json`),
 * and a hand holding a letter sits near zero.
 */
export const MOTION_VELOCITY_THRESHOLD = 0.018;

/**
 * How many still frames close a burst. Signs decelerate rather than stopping dead,
 * and several of them pass through a near-still moment mid-gesture, so ending on
 * the first quiet frame would cut most signs in half.
 */
export const BURST_SETTLE_FRAMES = 4;

/** Below this a "burst" is a twitch or a tracking glitch, not a sign. */
export const MIN_BURST_FRAMES = 8;

/** A hand that keeps moving is not making one sign. Caps memory and nonsense alike. */
export const MAX_BURST_FRAMES = 120;

export type MotionMode = 'static' | 'dynamic';

export type MotionSample = {
  mode: MotionMode;
  velocity: number;
  /**
   * A finished, resampled [32 x 126] sequence — non-null on exactly the one frame
   * a burst closes, null on every other frame. Callers classify it and move on;
   * they must not hold onto it across frames.
   */
  completedBurst: Float32Array | null;
  /** Rows in the in-progress burst. Zero when the hand is at rest. */
  burstLength: number;
};

const STILL: MotionSample = {
  mode: 'static',
  velocity: 0,
  completedBurst: null,
  burstLength: 0,
};

export class MotionTracker {
  private lastLandmarks: Float32Array | null = null;
  private burst: Float32Array[] = [];
  private settleFrames = 0;
  private inBurst = false;

  /**
   * Push one canonicalised frame (63 floats).
   *
   * The frame must already be through `canonicalize` — the temporal features are
   * built from normalised coordinates, and feeding raw landmarks here would train
   * the window on camera position rather than hand shape.
   */
  pushFrame(normalizedLandmarks: Float32Array): MotionSample {
    if (normalizedLandmarks.length !== HAND_FEATURES) {
      this.reset();
      return STILL;
    }

    const row = new Float32Array(F);
    row.set(normalizedLandmarks, 0);

    let velocity = 0;
    if (this.lastLandmarks !== null) {
      let totalDisplacement = 0;
      for (let i = 0; i < NUM_LANDMARKS; i += 1) {
        const j = i * 3;
        const dx = normalizedLandmarks[j] - this.lastLandmarks[j];
        const dy = normalizedLandmarks[j + 1] - this.lastLandmarks[j + 1];
        const dz = normalizedLandmarks[j + 2] - this.lastLandmarks[j + 2];
        row[HAND_FEATURES + j] = dx;
        row[HAND_FEATURES + j + 1] = dy;
        row[HAND_FEATURES + j + 2] = dz;
        totalDisplacement += Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
      velocity = totalDisplacement / NUM_LANDMARKS;
    }
    // else: the deltas stay zero. The Python prepends frame 0 to its own diff for
    // the same reason — no motion is knowable before the first frame, and inventing
    // one is a lie the model would happily fit.

    this.lastLandmarks = new Float32Array(normalizedLandmarks);

    const mode: MotionMode = velocity >= MOTION_VELOCITY_THRESHOLD ? 'dynamic' : 'static';

    if (mode === 'dynamic') {
      this.inBurst = true;
      this.settleFrames = 0;
    }

    if (!this.inBurst) {
      return { mode, velocity, completedBurst: null, burstLength: 0 };
    }

    this.burst.push(row);

    if (mode === 'static') {
      this.settleFrames += 1;
    }

    const settled = this.settleFrames >= BURST_SETTLE_FRAMES;
    const overlong = this.burst.length >= MAX_BURST_FRAMES;

    if (!settled && !overlong) {
      return { mode, velocity, completedBurst: null, burstLength: this.burst.length };
    }

    const completed = this.burst.length >= MIN_BURST_FRAMES ? resampleBurst(this.burst) : null;
    this.burst = [];
    this.inBurst = false;
    this.settleFrames = 0;

    return { mode, velocity, completedBurst: completed, burstLength: 0 };
  }

  /** Forget everything. Called when the hand leaves view or the camera stops. */
  reset(): void {
    this.lastLandmarks = null;
    this.burst = [];
    this.settleFrames = 0;
    this.inBurst = false;
  }

  /** True while a movement is being collected. Drives the "reading sign…" hint. */
  get isCollecting(): boolean {
    return this.inBurst;
  }
}

/**
 * Uniformly resample a burst to exactly T rows.
 *
 * Mirrors `resample_sequence` in `ml/experiment_temporal_suite.py` — linear
 * interpolation between neighbouring source rows, not padding. Padding a short
 * sign to 32 would leave most of the window empty, which is a different input
 * distribution than the one that was trained.
 */
export function resampleBurst(rows: readonly Float32Array[]): Float32Array {
  const out = new Float32Array(T * F);
  const n = rows.length;
  if (n === 0) return out;

  if (n === 1) {
    for (let t = 0; t < T; t += 1) out.set(rows[0], t * F);
    return out;
  }

  for (let t = 0; t < T; t += 1) {
    const src = (t * (n - 1)) / (T - 1);
    const lo = Math.floor(src);
    const hi = Math.min(lo + 1, n - 1);
    const w = src - lo;
    const a = rows[lo];
    const b = rows[hi];
    const offset = t * F;
    for (let f = 0; f < F; f += 1) {
      out[offset + f] = (1 - w) * a[f] + w * b[f];
    }
  }
  return out;
}
