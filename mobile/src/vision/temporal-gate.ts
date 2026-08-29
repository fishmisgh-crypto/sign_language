/**
 * Temporal Sequence Gating & Stabilization for Dynamic Signs.
 *
 * Evaluates 1D Temporal CNN predictions, tracks gesture onset and completion,
 * and commits whole-word signs (e.g. 'drink', 'bye', 'close', 'finish', 'dad', 'boy')
 * when the gesture trajectory stabilizes.
 */

import {
  TEMPORAL_LABELS,
  type TemporalLabel,
} from './temporal-contract.generated.ts';

export type TemporalDecision =
  | { kind: 'idle' }
  | { kind: 'analyzing'; progress: number; label: TemporalLabel }
  | { kind: 'commit'; label: TemporalLabel; confidence: number };

export class TemporalGate {
  private minConfidence: number;
  private refractoryWindowMs: number;
  private lastCommitTimeMs = 0;
  private consecutiveFrames = 0;
  private activeLabel: TemporalLabel | null = null;

  constructor(minConfidence = 0.65, refractoryWindowMs = 900) {
    this.minConfidence = minConfidence;
    this.refractoryWindowMs = refractoryWindowMs;
  }

  process(
    probabilities: Float32Array,
    timestampMs: number,
    velocity: number,
  ): TemporalDecision {
    // Check refractory cooldown
    if (timestampMs - this.lastCommitTimeMs < this.refractoryWindowMs) {
      return { kind: 'idle' };
    }

    if (probabilities.length !== TEMPORAL_LABELS.length) {
      return { kind: 'idle' };
    }

    // Find top-1 prediction
    let topIdx = 0;
    let topConf = probabilities[0];
    for (let i = 1; i < probabilities.length; i += 1) {
      if (probabilities[i] > topConf) {
        topConf = probabilities[i];
        topIdx = i;
      }
    }

    const candidate = TEMPORAL_LABELS[topIdx];

    if (topConf < this.minConfidence) {
      this.consecutiveFrames = 0;
      this.activeLabel = null;
      return { kind: 'idle' };
    }

    if (this.activeLabel === candidate) {
      this.consecutiveFrames += 1;
    } else {
      this.activeLabel = candidate;
      this.consecutiveFrames = 1;
    }

    // Progress towards commit (requires 3 agreeing frames during gesture stabilization)
    const requiredFrames = 3;
    const progress = Math.min(1.0, this.consecutiveFrames / requiredFrames);

    if (this.consecutiveFrames >= requiredFrames) {
      this.lastCommitTimeMs = timestampMs;
      this.consecutiveFrames = 0;
      this.activeLabel = null;
      return {
        kind: 'commit',
        label: candidate,
        confidence: topConf,
      };
    }

    return {
      kind: 'analyzing',
      progress,
      label: candidate,
    };
  }

  reset(): void {
    this.lastCommitTimeMs = 0;
    this.consecutiveFrames = 0;
    this.activeLabel = null;
  }
}
