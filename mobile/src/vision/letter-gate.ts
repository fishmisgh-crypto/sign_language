/**
 * Turns a stream of per-frame readings into the few letters somebody actually meant.
 *
 * The reader runs many times a second. Committing its raw best guess would produce a
 * stream of noise, so a reading has to be confident and hold still before it counts.
 * Every constant here is a feel decision rather than a tuning knob:
 *
 *   - a shape must be held, because a wrong letter costs far more than a slow one,
 *     and a hand passing between two positions travels through a third;
 *   - after one letter lands, the hand has to visibly leave that shape before the
 *     same letter can land again, so holding still does not spell "AAAAA" while a
 *     genuine double letter stays possible;
 *   - the two letters that are drawn through the air are never committed on their
 *     own, because a single moment cannot tell them apart from where they started.
 */
import { LABELS, MOTION_LABELS } from './contract.generated.ts';
import type { Label } from './contract.generated.ts';

export type GateConfig = {
  /** Minimum softmax probability to consider a prediction at all. */
  minConfidence: number;
  /** Consecutive agreeing frames required before committing. */
  framesToCommit: number;
  /** Milliseconds after a commit during which nothing else may commit. */
  refractoryMs: number;
  /** Labels that are always reported unsure. */
  motionLabels: readonly Label[];
};

export const DEFAULT_GATE_CONFIG: GateConfig = {
  minConfidence: 0.72,
  /**
   * Frames of agreement before a letter lands.
   *
   * The reader runs at 12fps, so this is two-thirds of a second of holding the same
   * shape — about the pace of someone spelling deliberately to a person who is
   * reading along. Three frames was a quarter-second, which committed letters out of
   * the blur of a hand still on its way somewhere.
   */
  framesToCommit: 8,
  /**
   * Quiet time after a letter lands. Long enough that the hand travelling to the
   * next shape cannot trip a reading on the way.
   */
  refractoryMs: 850,
  motionLabels: MOTION_LABELS,
};

/**
 * Named speeds, because the right pace is personal: a fluent signer and someone
 * spelling their first word want very different holds.
 */
export const GATE_SPEEDS = {
  relaxed: { framesToCommit: 12, refractoryMs: 1100, minConfidence: 0.78 },
  steady: { framesToCommit: 8, refractoryMs: 850, minConfidence: 0.72 },
  quick: { framesToCommit: 5, refractoryMs: 600, minConfidence: 0.68 },
} as const;

export type GateSpeed = keyof typeof GATE_SPEEDS;

export type GateDecision =
  /** Nothing confident on screen. */
  | { kind: 'idle' }
  /** Building agreement. `progress` is 0..1, for the ring in the overlay. */
  | { kind: 'holding'; label: Label; confidence: number; progress: number }
  /** Recognised, but not trustworthy enough to commit. Show, do not accept. */
  | { kind: 'unsure'; label: Label; confidence: number; reason: UnsureReason }
  /** Accept this letter. */
  | { kind: 'commit'; label: Label; confidence: number };

export type UnsureReason =
  /** A motion letter: J or Z. Never resolvable from one frame. */
  | 'motion'
  /** Held long enough to mean it, but never confident enough to accept. */
  | 'low-confidence';

/**
 * How long a steady but sub-threshold reading is shown before it is offered for a
 * tap instead. Without this the hardest shapes produce no feedback at all, which
 * reads as the camera having stopped.
 */
export const UNSURE_AFTER_FRAMES = 10;

export class LetterGate {
  private readonly config: GateConfig;
  private readonly motion: Set<string>;

  /** The label seen on the previous frames, and how many in a row. */
  private candidate: Label | null = null;
  private agreeingFrames = 0;

  private lastCommitAt = Number.NEGATIVE_INFINITY;
  private lastCommitted: Label | null = null;
  /**
   * Whether the hand has left the last committed pose. A letter cannot commit
   * twice without this becoming true in between.
   */
  private released = true;

  constructor(config: Partial<GateConfig> = {}) {
    this.config = { ...DEFAULT_GATE_CONFIG, ...config };
    this.motion = new Set(this.config.motionLabels);
  }

  /** Forget all history — on camera stop, or when the user clears the text. */
  reset(): void {
    this.candidate = null;
    this.agreeingFrames = 0;
    this.lastCommitAt = Number.NEGATIVE_INFINITY;
    this.lastCommitted = null;
    this.released = true;
  }

  /**
   * No hand in the frame. This is the idle state, not an error — the contract
   * deliberately has no "nothing" class, so absence of a detection IS absence.
   * It also releases the last pose, which is how a user spells a double letter.
   */
  absent(): GateDecision {
    this.candidate = null;
    this.agreeingFrames = 0;
    this.released = true;
    return { kind: 'idle' };
  }

  /**
   * Feed one frame of class probabilities.
   *
   * @param probabilities softmax over the 28 labels, in contract order
   * @param nowMs monotonic timestamp, passed in so the gate stays pure and
   *              testable rather than reading a clock
   */
  push(probabilities: ArrayLike<number>, nowMs: number): GateDecision {
    const top = argmax(probabilities);
    if (top == null) return this.absent();

    const { label, confidence } = top;

    if (label !== this.candidate) {
      this.candidate = label;
      this.agreeingFrames = 1;
    } else {
      this.agreeingFrames += 1;
    }

    // A different label means the hand has moved off the committed pose.
    if (label !== this.lastCommitted) this.released = true;

    if (this.motion.has(label)) {
      // Reported as soon as it is confident: the honest answer is "that looks
      // like a J, and I cannot be sure", not silence.
      return confidence >= this.config.minConfidence
        ? { kind: 'unsure', label, confidence, reason: 'motion' }
        : { kind: 'idle' };
    }

    if (confidence < this.config.minConfidence) {
      // Low confidence also counts as leaving the pose, so easing off a letter
      // without fully dropping the hand still allows a repeat.
      this.released = true;
      return this.agreeingFrames >= UNSURE_AFTER_FRAMES
        ? { kind: 'unsure', label, confidence, reason: 'low-confidence' }
        : { kind: 'idle' };
    }

    const holding: GateDecision = {
      kind: 'holding',
      label,
      confidence,
      progress: Math.min(1, this.agreeingFrames / this.config.framesToCommit),
    };

    if (this.agreeingFrames < this.config.framesToCommit) return holding;
    if (nowMs - this.lastCommitAt < this.config.refractoryMs) return holding;
    if (label === this.lastCommitted && !this.released) return holding;

    this.lastCommitAt = nowMs;
    this.lastCommitted = label;
    this.released = false;
    this.agreeingFrames = 0;
    return { kind: 'commit', label, confidence };
  }
}

/** Index of the largest probability, as a label. Null if the input is empty. */
function argmax(
  probabilities: ArrayLike<number>,
): { label: Label; confidence: number } | null {
  if (probabilities.length === 0) return null;
  let best = 0;
  for (let i = 1; i < probabilities.length; i += 1) {
    if (probabilities[i] > probabilities[best]) best = i;
  }
  const label = LABELS[best];
  if (label === undefined) return null;
  return { label, confidence: probabilities[best] };
}
