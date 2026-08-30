/**
 * Decides what to do with a dynamic-sign reading.
 *
 * ONE BURST, ONE PROPOSAL — AND IT IS ONLY EVER A PROPOSAL
 *
 * The temporal model has six classes, 369 training sequences and 78.8% accuracy on
 * held-out signers (`ml/artifacts_temporal/evaluation_report.json`). Roughly one
 * reading in five is wrong. Committing that into a sentence automatically means a
 * user fingerspelling W-A-T-E-R gets "WATER BYE" because their hand moved between
 * letters, with nothing to show them why. So the gate proposes, and a tap accepts —
 * the same affordance J and Z already use, for the same reason.
 *
 * The gate is also fed once per completed movement rather than once per frame,
 * because `MotionTracker` only produces a classifiable sequence when a burst ends.
 * An earlier version demanded three agreeing frames, which under burst semantics
 * meant performing the sign three times before it would register at all.
 */

import { TEMPORAL_LABELS, type TemporalLabel } from './temporal-contract.generated.ts';

export type TemporalDecision =
  | { kind: 'idle' }
  | { kind: 'proposed'; label: TemporalLabel; confidence: number };

/**
 * Below this the reading is not worth showing. Set above the 6-class chance level
 * (0.167) by a wide margin — the per-class precision spread runs from 0.62 (bye) to
 * 0.96 (boy), and a low bar would surface the weak end constantly.
 */
export const TEMPORAL_MIN_CONFIDENCE = 0.65;

/** A single movement should not propose twice while the hand is still resettling. */
export const TEMPORAL_REFRACTORY_MS = 900;

export class TemporalGate {
  private readonly minConfidence: number;
  private readonly refractoryMs: number;
  private lastProposalAt = Number.NEGATIVE_INFINITY;

  constructor(minConfidence = TEMPORAL_MIN_CONFIDENCE, refractoryMs = TEMPORAL_REFRACTORY_MS) {
    this.minConfidence = minConfidence;
    this.refractoryMs = refractoryMs;
  }

  /**
   * @param probabilities softmax over the six temporal labels, from one completed burst
   * @param nowMs monotonic timestamp, passed in so the gate stays pure and testable
   */
  process(probabilities: Float32Array, nowMs: number): TemporalDecision {
    if (probabilities.length !== TEMPORAL_LABELS.length) return { kind: 'idle' };
    if (nowMs - this.lastProposalAt < this.refractoryMs) return { kind: 'idle' };

    let topIndex = 0;
    for (let i = 1; i < probabilities.length; i += 1) {
      if (probabilities[i] > probabilities[topIndex]) topIndex = i;
    }

    const confidence = probabilities[topIndex];
    if (confidence < this.minConfidence) return { kind: 'idle' };

    this.lastProposalAt = nowMs;
    return { kind: 'proposed', label: TEMPORAL_LABELS[topIndex], confidence };
  }

  reset(): void {
    this.lastProposalAt = Number.NEGATIVE_INFINITY;
  }
}
