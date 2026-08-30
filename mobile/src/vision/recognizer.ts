/**
 * The seam between the camera pipeline and everything above it.
 *
 * Supports both static handshape alphabet classification and real-time
 * temporal sequence sign recognition.
 */
import type { Handedness } from './landmarks.ts';

/** A hand the pipeline found and classified. */
export type HandObservation = {
  /** Softmax over the 28 static alphabet labels, in contract order. */
  probabilities: Float32Array;
  /** Softmax over the 6 temporal dynamic sign labels (optional when motion detected). */
  temporalProbabilities?: Float32Array;
  /** Current motion mode (static vs dynamic movement). */
  motionMode?: 'static' | 'dynamic';
  /** Normalized landmark displacement velocity. */
  motionVelocity?: number;
  handedness: Handedness;
  /** Raw 21 landmarks for rendering skeleton overlays. */
  rawLandmarks?: Array<{ x: number; y: number; z?: number }>;
};

/**
 * One camera frame.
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

  onPrediction(listener: PredictionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  protected emit(prediction: Prediction): void {
    for (const listener of this.listeners) {
      listener(prediction);
    }
  }

  abstract start(): Promise<void>;
  abstract stop(): Promise<void>;
}

export class RecognizerUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecognizerUnavailableError';
  }
}

function getPlatformOS(): string {
  if (typeof process !== 'undefined' && process.versions?.node) {
    return 'node';
  }

  try {
    return require('react-native').Platform.OS;
  } catch {
    return 'unknown';
  }
}

/**
 * The production recognizer for this platform, or a thrown explanation.
 *
 * Deliberately throws rather than degrading. An earlier version fell back to a
 * recognizer that emitted `hand: null` forever, which looks exactly like a working
 * camera that cannot see a hand — so a missing native plugin presented as "your
 * signing is not being recognised" and cost hours to trace. `RecognizerUnavailableError`
 * carries a message the Translate screen shows verbatim.
 */
export function createRecognizer(facing: CameraFacing = 'front'): Recognizer {
  const platformOS = getPlatformOS();

  if (platformOS === 'android') {
    const { NativeRecognizer } =
      require('./android-native-recognizer.ts') as typeof import('./android-native-recognizer.ts');
    return new NativeRecognizer(facing);
  }

  if (platformOS === 'ios') {
    throw new RecognizerUnavailableError(
      'On-device recognition is Android-only in this build. The iOS detector is not shipped yet.',
    );
  }

  if (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  ) {
    const { MediaPipeWebRecognizer } =
      require('./mediapipe-web-recognizer.ts') as typeof import('./mediapipe-web-recognizer.ts');
    return new MediaPipeWebRecognizer(facing);
  }

  throw new RecognizerUnavailableError(
    'Camera is not supported in this environment.',
  );
}
