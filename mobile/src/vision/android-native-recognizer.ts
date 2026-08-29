/**
 * Real-time hand landmark detection for Android/iOS using react-native-vision-camera.
 *
 * This recognizer runs Google's MediaPipe Hand Landmarker model entirely on-device
 * using vision-camera's frame processor API. The frame processor runs on a native
 * thread and can process frames efficiently without blocking the JS thread.
 *
 * Architecture:
 * VisionCamera (native frame capture)
 *   ↓ (frame processor worklet)
 * MediaPipe HandLandmarker (native/WASM)
 *   ↓ (returns 21 landmarks)
 * normalizeHand() → classifyLandmarks()
 *   ↓
 * Emit Prediction (back to JS)
 *   ↓
 * React listeners (session, UI)
 */

import { Platform } from 'react-native';
import type {
  CameraFacing,
  Prediction,
  PredictionListener,
  Recognizer,
} from './recognizer.ts';
import { BaseRecognizer, RecognizerUnavailableError } from './recognizer.ts';
import { normalizeHand, type Landmarks, type Handedness } from './landmarks.ts';
import { classifyLandmarks } from './classifier.ts';
import { MotionTracker } from './motion-tracker.ts';
import { classifyTemporalSequence } from './temporal-classifier.ts';

/**
 * Initialize MediaPipe Hand Landmarker. This is called once at app startup.
 * The model file is fetched from Google's CDN.
 */
async function initializeMediaPipe(): Promise<any> {
  try {
    // Import the MediaPipe tasks library (WASM-based)
    const vision = await import('@mediapipe/tasks-vision');
    
    // Create HandLandmarker with the model from CDN
    // The library handles WASM loading internally when using modelAssetPath
    const HandLandmarker = vision.HandLandmarker;
    const result = await HandLandmarker.createFromOptions(
      {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker.task',
          delegate: 'CPU', // GPU delegate not available in worklet context
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }
    );
    
    console.log('[MediaPipe] Hand Landmarker initialized');
    return result;
  } catch (error) {
    console.error('[MediaPipe] Initialization failed:', error);
    throw error;
  }
}

/**
 * Convert MediaPipe landmarks (already normalized to 0-1) to the format
 * expected by our classifier (63-element array: 21 landmarks × 3 coords).
 */
function convertLandmarksToArray(
  landmarks: Array<{ x: number; y: number; z: number }>
): Landmarks {
  const result = new Float32Array(63);
  for (let i = 0; i < Math.min(21, landmarks.length); i++) {
    result[i * 3] = landmarks[i].x;
    result[i * 3 + 1] = landmarks[i].y;
    result[i * 3 + 2] = landmarks[i].z || 0;
  }
  return result;
}

/**
 * Determine handedness as 'left' or 'right'.
 * MediaPipe's hand detector labels from the camera's perspective.
 */
function getHandedness(detected: string): Handedness {
  // MediaPipe returns 'Left' or 'Right' from camera POV
  return detected.toLowerCase() === 'right' ? 'right' : 'left';
}

/**
 * Native recognizer for Android/iOS using vision-camera.
 * This class manages the MediaPipe model lifecycle and prediction emission.
 * The actual frame processing happens in a worklet via useCameraFrameProcessor.
 */
export class AndroidNativeRecognizer extends BaseRecognizer implements Recognizer {
  readonly id = 'android-native-mediapipe';
  readonly isLive = true;

  private handLandmarker: any = null;
  private running = false;
  private facing: CameraFacing;
  private motionTracker = new MotionTracker();
  private initializationError: Error | null = null;

  constructor(facing: CameraFacing = 'front') {
    super();
    this.facing = facing;
  }

  async start(): Promise<void> {
    if (this.running) return;

    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      throw new RecognizerUnavailableError(
        'AndroidNativeRecognizer is only for Android/iOS platforms'
      );
    }

    try {
      // Initialize MediaPipe model once
      if (!this.handLandmarker) {
        this.handLandmarker = await initializeMediaPipe();
      }

      this.running = true;
      console.log(`[${this.id}] Started (facing: ${this.facing})`);
    } catch (error) {
      this.running = false;
      this.initializationError = error instanceof Error ? error : new Error(String(error));
      console.error(`[${this.id}] Initialization failed:`, error);
      throw new RecognizerUnavailableError(
        'Failed to initialize hand tracking: ' + (error instanceof Error ? error.message : 'Unknown error')
      );
    }
  }

  async stop(): Promise<void> {
    this.running = false;
    console.log(`[${this.id}] Stopped`);
  }

  /**
   * Process a camera frame and emit a prediction.
   * This is called from a worklet context via vision-camera's frame processor.
   *
   * @param imageData - Camera frame as an Image object (from vision-camera)
   * @param timestampMs - Frame timestamp in milliseconds
   */
  processFrame(imageData: any, timestampMs: number): void {
    if (!this.running || !this.handLandmarker) {
      return;
    }

    try {
      // Run MediaPipe on the image
      const results = this.handLandmarker.detectForVideo(imageData, timestampMs);

      let prediction: Prediction = {
        timestampMs,
        hand: null,
      };

      if (results.landmarks && results.landmarks.length > 0) {
        const detectedLandmarks = results.landmarks[0];
        const detectedHandedness = results.handedness[0];

        // Convert landmarks to our format (63-element array)
        const landmarksArray = convertLandmarksToArray(detectedLandmarks);

        // Apply front-camera x-coordinate mirroring if needed
        let displayLandmarks = detectedLandmarks;
        if (this.facing === 'front') {
          displayLandmarks = detectedLandmarks.map((lm: any) => ({
            ...lm,
            x: 1 - lm.x, // Mirror for front camera
          }));
        }

        // Normalize using our contract rules
        const normalizedFeatures = normalizeHand(landmarksArray);

        // Classify static alphabet
        const staticProbabilities = classifyLandmarks(normalizedFeatures);

        // Track motion for temporal mode
        const motion = this.motionTracker.update(landmarksArray);

        // Classify temporal sequence if motion detected
        let temporalProbabilities: Float32Array | undefined;
        if (motion.mode === 'dynamic' && motion.velocity > 0.05) {
          try {
            temporalProbabilities = classifyTemporalSequence(this.motionTracker.getSequence());
          } catch (e) {
            // Temporal classification error - just use static
            temporalProbabilities = undefined;
          }
        }

        prediction.hand = {
          probabilities: staticProbabilities,
          temporalProbabilities,
          motionMode: motion.mode,
          motionVelocity: motion.velocity,
          handedness: getHandedness(detectedHandedness.categoryName),
          rawLandmarks: displayLandmarks,
        };
      }

      // Emit to all listeners (runs on JS thread from worklet)
      this.emit(prediction);
    } catch (error) {
      // Skip frame on error, don't crash the pipeline
      console.warn(`[${this.id}] Frame processing error:`, error);
    }
  }

  /**
   * Get the MediaPipe model for direct access (used by frame processor).
   * This is called from the worklet context.
   */
  getHandLandmarker(): any {
    return this.handLandmarker;
  }

  /**
   * Get facing direction for coordinate transformations.
   */
  getFacing(): CameraFacing {
    return this.facing;
  }

  /**
   * Get initialization error if any (for debugging).
   */
  getInitializationError(): Error | null {
    return this.initializationError;
  }
}

/**
 * iOS recognizer - same implementation as Android for now.
 * Vision-camera works identically on both platforms.
 */
export class iOSNativeRecognizer extends AndroidNativeRecognizer {
  override readonly id = 'ios-native-mediapipe';

  constructor(facing: CameraFacing = 'front') {
    super(facing);
  }
}
