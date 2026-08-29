/**
 * Real-time MediaPipe Hand landmark extractor & hybrid neural classifier for Web / Browser.
 *
 * Captures live webcam stream, feeds video frames into MediaPipe Hands,
 * extracts 21 3D landmarks, normalizes geometry per contract rules, and runs
 * both static alphabet and temporal sequence inference with zero latency.
 */
import { classifyLandmarks } from './classifier.ts';
import { canonicalize, type Handedness } from './landmarks.ts';
import { MotionTracker } from './motion-tracker.ts';
import { classifyTemporalSequence } from './temporal-classifier.ts';
import type {
  CameraFacing,
  Prediction,
  PredictionListener,
  Recognizer,
} from './recognizer.ts';

class CameraUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecognizerUnavailableError';
  }
}

declare global {
  interface Window {
    Hands?: any;
    Camera?: any;
  }
}

export class MediaPipeWebRecognizer implements Recognizer {
  readonly id = 'mediapipe-web';
  readonly isLive = true;

  private listeners = new Set<PredictionListener>();
  private videoElement: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private handsDetector: any = null;
  private animationFrameId: number | null = null;
  private facing: CameraFacing;
  private running = false;
  private motionTracker = new MotionTracker();

  constructor(facing: CameraFacing = 'front') {
    this.facing = facing;
  }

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

  async start(): Promise<void> {
    if (this.running) return;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new CameraUnavailableError(
        'Camera is not supported on this browser or platform.',
      );
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: this.facing === 'front' ? 'user' : 'environment',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Create video element for feeding detector
      this.videoElement = document.createElement('video');
      this.videoElement.playsInline = true;
      this.videoElement.muted = true;
      this.videoElement.srcObject = this.stream;
      await this.videoElement.play();

      // Ensure MediaPipe Hands scripts are loaded
      await this.loadMediaPipeScripts();

      this.handsDetector = new window.Hands({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      this.handsDetector.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.handsDetector.onResults((results: any) => this.processResults(results));

      this.running = true;
      this.motionTracker.reset();
      this.loop();
    } catch (err: any) {
      this.stop();
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        throw new CameraUnavailableError(
          'Camera permission was denied. Please allow camera access in your browser settings.',
        );
      }
      throw new CameraUnavailableError(
        `Failed to start camera: ${err.message || 'Unknown error'}`,
      );
    }
  }

  private loop = async (): Promise<void> => {
    if (!this.running || !this.videoElement || !this.handsDetector) return;

    if (this.videoElement.readyState >= 2) {
      try {
        await this.handsDetector.send({ image: this.videoElement });
      } catch {
        // Drop transient frame errors without crashing loop
      }
    }

    if (this.running) {
      this.animationFrameId = requestAnimationFrame(this.loop);
    }
  };

  private processResults(results: any): void {
    const timestampMs = performance.now();

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      this.motionTracker.reset();
      this.emit({ timestampMs, hand: null });
      return;
    }

    const landmarksList = results.multiHandLandmarks[0];
    const handednessInfo = results.multiHandedness?.[0];
    const handedness: Handedness =
      handednessInfo?.label?.toLowerCase() === 'left' ? 'left' : 'right';

    // Flatten 21 points (x, y, z) into 63 floats
    const rawFloats = new Float64Array(63);
    const rawLandmarks: Array<{ x: number; y: number; z?: number }> = [];

    for (let i = 0; i < 21; i += 1) {
      const pt = landmarksList[i] || { x: 0, y: 0, z: 0 };
      rawFloats[i * 3] = pt.x;
      rawFloats[i * 3 + 1] = pt.y;
      rawFloats[i * 3 + 2] = pt.z || 0;
      rawLandmarks.push({ x: pt.x, y: pt.y, z: pt.z });
    }

    // Mirroring rule: Front camera buffer is mirrored
    const bufferIsMirrored = this.facing === 'front';
    const normalized = canonicalize(rawFloats, bufferIsMirrored, handedness);

    // 1. Static alphabet neural classification
    const probabilities = classifyLandmarks(normalized);

    // 2. Motion tracking & temporal window accumulation
    const { mode, velocity, windowFilled, sequenceTensor } =
      this.motionTracker.pushFrame(normalized);

    let temporalProbabilities: Float32Array | undefined;
    if (mode === 'dynamic' && windowFilled) {
      temporalProbabilities = classifyTemporalSequence(sequenceTensor);
    }

    const prediction: Prediction = {
      timestampMs,
      hand: {
        probabilities,
        temporalProbabilities,
        motionMode: mode,
        motionVelocity: velocity,
        handedness,
        rawLandmarks,
      },
    };

    this.emit(prediction);
  }

  private async loadMediaPipeScripts(): Promise<void> {
    if (window.Hands) return;

    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js';
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load MediaPipe Hands library.'));
      document.head.appendChild(script);
    });
  }

  async stop(): Promise<void> {
    this.running = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement.remove();
      this.videoElement = null;
    }

    if (this.handsDetector?.close) {
      try {
        this.handsDetector.close();
      } catch {
        // Cleanup ignore
      }
      this.handsDetector = null;
    }

    this.motionTracker.reset();
    this.emit({ timestampMs: performance.now(), hand: null });
  }
}
