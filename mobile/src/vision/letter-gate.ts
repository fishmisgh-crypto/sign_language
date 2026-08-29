/**
 * Turns a stream of per-frame predictions into the few letters the user
 * actually meant.
 *
 * The classifier runs many times a second and is 93% accurate on one signer in
 * one room. Committing its raw argmax would produce a stream of noise. The gate
 * is what makes the difference between a demo and something usable, and every
 * constant here is a product decision rather than a tuning knob:
 *
 *   - a letter must be confident, and stay the same across several frames,
 *     because a wrong letter costs far more than a slow one;
 *   - after committing, the hand must visibly leave the pose before the same
 *     letter can commit again, so holding still does not spell "AAAAA" while
 *     genuine double letters remain possible;
 *   - J and Z are never committed, because they are strokes through the air and
 *     a static classifier cannot honestly resolve them.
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
  // 0.72 sits above the model's confident-but-wrong band on the weak classes
  // (N at 0.44 recall, M and R near 0.79) without rejecting good frames.
  minConfidence: 0.72,
  framesToCommit: 3,
  refractoryMs: 600,
  motionLabels: MOTION_LABELS,
};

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
 * How long a sub-threshold but stable label is shown before the gate admits it
 * cannot read it. Without this the user gets no feedback at all on the letters
 * the model is worst at, which reads as the camera being broken.
 */
const UNSURE_AFTER_FRAMES = 6;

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
