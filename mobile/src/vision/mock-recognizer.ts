/**
 * A recognizer that replays a script instead of looking at a camera.
 *
 * It exists so every screen and every state — holding, unsure, committed,
 * no hand — can be built and reviewed before the native pipeline is buildable,
 * and so those states stay testable afterwards.
 *
 * It is never the production default. `createRecognizer` throws instead of
 * falling back to this; wiring it in takes an explicit construction at a call
 * site, which is greppable.
 */
import { DEFAULT_GATE_CONFIG } from './letter-gate.ts';
import { BaseRecognizer } from './recognizer.ts';
import type { Prediction } from './recognizer.ts';
import { LABELS } from './contract.generated.ts';
import type { Label } from './contract.generated.ts';
import type { Handedness } from './landmarks.ts';

const INDEX = new Map(LABELS.map((l, i) => [l, i] as const));

/** A softmax that is `confidence` sure of `label`, spread evenly elsewhere. */
export function fakeProbabilities(label: Label, confidence: number): Float32Array {
  const out = new Float32Array(LABELS.length);
  const rest = (1 - confidence) / (LABELS.length - 1);
  out.fill(rest);
  const i = INDEX.get(label);
  if (i !== undefined) out[i] = confidence;
  return out;
}

export type ScriptStep = {
  /** null means "no hand in view" for this stretch. */
  label: Label | null;
  confidence: number;
  /** How many consecutive frames to hold it. */
  frames: number;
};

export type MockOptions = {
  /** Milliseconds between frames. 33 is roughly 30fps. */
  frameIntervalMs?: number;
  handedness?: Handedness;
  /** Replay from the top when the script runs out. */
  loop?: boolean;
};

/**
 * Expand a shorthand into a script: letters, `_` for a space, `<` for delete,
 * `.` for a gap with no hand. Each symbol is held long enough to commit.
 */
/** Milliseconds per frame in a script. Roughly 30fps. */
export const SCRIPT_FRAME_MS = 33;

/** Frames a letter is held. Enough to clear the gate's agreement count. */
export const SCRIPT_HOLD_FRAMES = DEFAULT_GATE_CONFIG.framesToCommit + 4;

/**
 * Frames of empty view between letters, and how long that is in milliseconds.
 *
 * Sized so a whole letter-plus-gap cycle clears the gate's quiet window; without
 * that the gate correctly swallows half of every script and the failure reads as a
 * bug in the session rather than in the fixture.
 *
 * Exported because it is a real constraint on any test that also sets a pause: a
 * `wordPauseMs` shorter than this gap ends a word between two letters, which is
 * true behaviour and a broken fixture.
 */
export const SCRIPT_GAP_FRAMES = Math.max(
  9,
  Math.ceil(DEFAULT_GATE_CONFIG.refractoryMs / SCRIPT_FRAME_MS) - SCRIPT_HOLD_FRAMES + 2,
);
export const SCRIPT_GAP_MS = SCRIPT_GAP_FRAMES * SCRIPT_FRAME_MS;

export function scriptFrom(shorthand: string, confidence = 0.94): ScriptStep[] {
  const hold = SCRIPT_HOLD_FRAMES;
  const gapFrames = SCRIPT_GAP_FRAMES;

  const steps: ScriptStep[] = [];
  for (const c of shorthand) {
    if (c === '.') {
      steps.push({ label: null, confidence: 0, frames: gapFrames });
      continue;
    }
    const label: Label =
      c === '_' ? 'space' : c === '<' ? 'del' : (c.toUpperCase() as Label);
    steps.push({ label, confidence, frames: hold });
    // The gap is what releases the previous shape, and is what a real signer does
    // moving between letters.
    steps.push({ label: null, confidence: 0, frames: gapFrames });
  }
  return steps;
}

export class MockRecognizer extends BaseRecognizer {
  readonly id = 'mock';
  readonly isLive = false;

  private readonly steps: ScriptStep[];
  private readonly intervalMs: number;
  private readonly handedness: Handedness;
  private readonly loop: boolean;

  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private frameInStep = 0;
  private clockMs = 0;

  constructor(steps: ScriptStep[], options: MockOptions = {}) {
    super();
    this.steps = steps;
    this.intervalMs = options.frameIntervalMs ?? 33;
    this.handedness = options.handedness ?? 'right';
    this.loop = options.loop ?? true;
  }

  async start(): Promise<void> {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.tick(), this.intervalMs);
    // Under Node this timer must not hold the process open; React Native's
    // timers have no unref, hence the guard.
    (this.timer as { unref?: () => void }).unref?.();
  }

  async stop(): Promise<void> {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  /** Drive the script by hand — used by tests, which must not wait on timers. */
  advance(frames = 1): void {
    for (let i = 0; i < frames; i += 1) this.tick();
  }

  private tick(): void {
    const step = this.steps[this.step];
    if (step === undefined) {
      if (!this.loop || this.steps.length === 0) {
        // A finished script stops the timer rather than spinning on nothing.
        void this.stop();
        return;
      }
      this.step = 0;
      this.frameInStep = 0;
      this.tick();
      return;
    }

    this.clockMs += this.intervalMs;
    this.emit({
      timestampMs: this.clockMs,
      hand:
        step.label === null
          ? null
          : {
              probabilities: fakeProbabilities(step.label, step.confidence),
              handedness: this.handedness,
            },
    } satisfies Prediction);

    this.frameInStep += 1;
    if (this.frameInStep >= step.frames) {
      this.frameInStep = 0;
      this.step += 1;
    }
  }
}
