/**
 * The seam between the camera pipeline and everything above it.
 *
 * The UI is built and tested against this interface, so the whole app can be
 * exercised without a device — and so a better model can replace the current
 * one without touching a screen. The real implementation arrives with the
 * native build; until then `createRecognizer` throws rather than quietly
 * handing back the mock.
 */
import type { Handedness } from './landmarks.ts';

/** A hand the pipeline found and classified. */
export type HandObservation = {
  /** Softmax over the 28 labels, in contract order. */
  probabilities: Float32Array;
  handedness: Handedness;
};

/**
 * One camera frame.
 *
 * The timestamp is on the frame rather than on the hand, because the frames
 * with **no** hand are the ones that carry the most meaning: dropping your hand
 * is how a signer ends a word, and that pause is what lets the app speak
 * without anyone touching a button. A shape that could not represent "no hand,
 * at this moment" would make hands-free operation impossible.
 */
export type Prediction = {
  /** Monotonic milliseconds, from the frame, not from a wall clock. */
  timestampMs: number;
  /** Null when there is no hand in view. */
  hand: HandObservation | null;
};

export type PredictionListener = (prediction: Prediction) => void;

/** Which way the phone is looking, which decides how to mirror the landmarks. */
export type CameraFacing = 'front' | 'back';

export interface Recognizer {
  /** Identifies the implementation in logs and in the debug panel. */
  readonly id: string;
  /** True only for implementations that actually look at a camera. */
  readonly isLive: boolean;
  start(): Promise<void>;
  stop(): Promise<void>;
  /** Returns an unsubscribe function. */
  onPrediction(listener: PredictionListener): () => void;
}

/** Shared listener bookkeeping. */
export abstract class BaseRecognizer implements Recognizer {
  abstract readonly id: string;
  abstract readonly isLive: boolean;

  private listeners = new Set<PredictionListener>();

  abstract start(): Promise<void>;
  abstract stop(): Promise<void>;

  onPrediction(listener: PredictionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  protected emit(prediction: Prediction): void {
    for (const listener of this.listeners) listener(prediction);
  }
}

export class RecognizerUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecognizerUnavailableError';
  }
}

/**
 * The production recognizer.
 *
 * Not implemented until the TFLite pipeline lands. It throws so a missing
 * pipeline is a visible failure with a real message, never a screen that looks
 * like it is working.
 */
export function createRecognizer(_facing: CameraFacing = 'front'): Recognizer {
  throw new RecognizerUnavailableError(
    'Live reading needs the native build. The camera pipeline is not in this ' +
      'build yet.',
  );
}
