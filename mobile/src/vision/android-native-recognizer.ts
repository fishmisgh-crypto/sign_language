/**
 * The real on-device recognizer.
 *
 * Pipeline, and where each half lives:
 *
 *   VisionCamera (native camera thread)
 *     -> MediaPipe HandLandmarker           [Kotlin, modules/hand-landmarks]
 *     -> 21 landmarks + handedness + mirror flag
 *     -> canonicalize()                     [this file, JS thread]
 *     -> classifyLandmarks()  +  MotionTracker
 *     -> Prediction -> RecognitionSession -> UI
 *
 * The class does not touch the camera itself. `useCameraFrameProcessor` drives it
 * by calling `onLandmarks` once per frame; that split is what keeps this testable
 * without a device.
 */

import type { CameraFacing, Recognizer } from './recognizer.ts';
import { BaseRecognizer, RecognizerUnavailableError } from './recognizer.ts';
import { canonicalize, HAND_FEATURES, type Handedness } from './landmarks.ts';
import { classifyLandmarks } from './classifier.ts';
import { MotionTracker } from './motion-tracker.ts';
import { classifyTemporalSequence } from './temporal-classifier.ts';
import {
  getHandLandmarksError,
  getHandsPlugin,
  isHandLandmarksAvailable,
  type HandLandmarksResult,
} from '../../modules/hand-landmarks/index.ts';

export class NativeRecognizer extends BaseRecognizer implements Recognizer {
  readonly id: string = 'android-mediapipe';
  readonly isLive = true;

  private running = false;
  private readonly facing: CameraFacing;
  private readonly motionTracker = new MotionTracker();

  constructor(facing: CameraFacing = 'front') {
    super();
    this.facing = facing;
  }

  async start(): Promise<void> {
    if (this.running) return;

    // Fail loudly. A recognizer that silently emits nothing is indistinguishable
    // on screen from a camera pointed at an empty room, and that ambiguity is the
    // single most expensive failure mode this pipeline has.
    if (!isHandLandmarksAvailable()) {
      throw new RecognizerUnavailableError(
        getHandLandmarksError() ?? 'On-device hand tracking is unavailable on this device.',
      );
    }

    // The native module can be present while the frame processor plugin fails to
    // resolve — a VisionCamera runtime that has not installed its proxy yet. That
    // combination gives a live preview feeding nothing, which is the same
    // indistinguishable failure by a different route.
    if (getHandsPlugin() === null) {
      throw new RecognizerUnavailableError(
        'The camera started, but the hand tracking frame processor did not load. Restarting the app usually clears this.',
      );
    }

    this.motionTracker.reset();
    this.running = true;
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    this.running = false;
    this.motionTracker.reset();
    this.emit({ timestampMs: Date.now(), hand: null });
  }

  getFacing(): CameraFacing {
    return this.facing;
  }

  /** True while a movement is being collected, for the "reading sign…" hint. */
  get isReadingMotion(): boolean {
    return this.motionTracker.isCollecting;
  }

  /**
   * One frame from the camera. `result` is null when no hand was found — which is
   * a real state, not an error: the contract has no `nothing` class precisely
   * because no hand means no landmarks.
   */
  onLandmarks(result: HandLandmarksResult | null, timestampMs: number): void {
    if (!this.running) return;

    if (result === null || result.error !== undefined || !Array.isArray(result.landmarks)) {
      this.motionTracker.reset();
      this.emit({ timestampMs, hand: null });
      return;
    }

    const raw = result.landmarks;
    if (raw.length !== HAND_FEATURES) {
      this.motionTracker.reset();
      this.emit({ timestampMs, hand: null });
      return;
    }

    const handedness: Handedness = result.handedness.toLowerCase() === 'left' ? 'left' : 'right';

    // The chirality rule, in full. `canonicalize` XORs the buffer's mirroring with
    // the hand's own chirality, because both mirror the geometry and two mirrors
    // cancel. Calling `normalizeHand` directly here — as this file used to — skips
    // that and produces confident, consistently wrong letters rather than an error.
    const features = canonicalize(raw, result.mirrored, handedness);

    const probabilities = classifyLandmarks(features);
    const motion = this.motionTracker.pushFrame(features);

    let temporalProbabilities: Float32Array | undefined;
    if (motion.completedBurst !== null) {
      try {
        temporalProbabilities = classifyTemporalSequence(motion.completedBurst);
      } catch {
        // A malformed burst is not worth failing a frame over.
        temporalProbabilities = undefined;
      }
    }

    this.emit({
      timestampMs,
      hand: {
        probabilities,
        temporalProbabilities,
        motionMode: motion.mode,
        motionVelocity: motion.velocity,
        handedness,
        rawLandmarks: toPreviewLandmarks(raw, result.mirrored, this.facing),
      },
    });
  }
}

/**
 * Landmarks in *preview* coordinates, for the skeleton overlay.
 *
 * Deliberately separate from the classifier's canonical form. The classifier wants
 * the hand in the orientation it was trained on; the overlay wants it wherever the
 * user can see it. Conflating the two draws a skeleton that mirrors away from the
 * hand it is tracking, which reads as a tracking bug rather than a coordinate one.
 */
function toPreviewLandmarks(
  raw: readonly number[],
  bufferIsMirrored: boolean,
  facing: CameraFacing,
): Array<{ x: number; y: number; z: number }> {
  // The front-camera preview is mirrored for the user; the analysis buffer usually
  // is not. Flip only when the two disagree.
  const previewIsMirrored = facing === 'front';
  const flip = previewIsMirrored !== bufferIsMirrored;

  const points: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < 21; i += 1) {
    const j = i * 3;
    points.push({
      x: flip ? 1 - raw[j] : raw[j],
      y: raw[j + 1],
      z: raw[j + 2],
    });
  }
  return points;
}
