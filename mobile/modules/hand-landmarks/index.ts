/**
 * JS surface of the on-device hand landmark detector.
 *
 * Two halves that must not be confused:
 *
 *   - `getHandsPlugin` returns something a **worklet** calls. It runs on
 *     VisionCamera's frame-processor thread and may only touch worklet-safe
 *     values — no class instances, no closures over React state.
 *   - `isHandLandmarksAvailable` is an ordinary JS call into the Expo module,
 *     used to tell "no hand in view" apart from "the detector never loaded".
 *
 * Every native import here is lazy and guarded. That is not defensive habit: the
 * recognition pipeline is covered by headless tests that run under plain Node,
 * and a top-level `import ... from 'expo'` would make the whole vision layer
 * unloadable outside a device.
 */

/** What the Kotlin plugin returns for one frame. */
export type HandLandmarksResult = {
  /** 63 floats: 21 landmarks x (x, y, z), each normalised to 0..1 in the upright frame. */
  landmarks: number[];
  /** MediaPipe's own classification, from the camera's point of view. */
  handedness: string;
  /** Detector confidence in the handedness call, not in the handshape. */
  score: number;
  /** Whether the analysis buffer is mirrored, read from the sensor-to-buffer transform. */
  mirrored: boolean;
  /** Present only when the detector failed to initialise. */
  error?: string;
};

type NativeHandLandmarks = {
  isAvailable(): boolean;
  getRegistrationError(): string | null;
};

type FrameProcessorPlugin = import('react-native-vision-camera').FrameProcessorPlugin;

function platformOS(): string {
  try {
    return require('react-native').Platform.OS as string;
  } catch {
    return 'node';
  }
}

let cachedModule: NativeHandLandmarks | null | undefined;

function nativeModule(): NativeHandLandmarks | null {
  if (cachedModule !== undefined) return cachedModule;
  try {
    const expo = require('expo') as typeof import('expo');
    cachedModule =
      (expo.requireOptionalNativeModule('HandLandmarks') as NativeHandLandmarks | null) ?? null;
  } catch {
    cachedModule = null;
  }
  return cachedModule ?? null;
}

/** True when the native detector registered its frame processor successfully. */
export function isHandLandmarksAvailable(): boolean {
  if (platformOS() !== 'android') return false;
  try {
    return nativeModule()?.isAvailable() ?? false;
  } catch {
    return false;
  }
}

/** Why the detector is unavailable, when it is. Null when it is fine. */
export function getHandLandmarksError(): string | null {
  if (platformOS() !== 'android') {
    return 'On-device hand tracking is Android-only in this build.';
  }
  try {
    const native = nativeModule();
    if (native === null) return 'The hand tracking module is not linked into this build.';
    return native.getRegistrationError();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Resolve the frame processor plugin.
 *
 * Lazy and cached rather than resolved at module load: the VisionCamera proxy is
 * not installed until the camera runtime initialises, and touching it too early
 * returns null permanently.
 */
let cachedPlugin: FrameProcessorPlugin | null = null;

export function getHandsPlugin(): FrameProcessorPlugin | null {
  // Only a *successful* resolution is cached. Caching the failure would be a
  // permanent one: the proxy is not installed until the camera runtime comes up,
  // so an early call legitimately returns null, and remembering that would leave
  // the app with a live preview and a detector that is never asked anything.
  if (cachedPlugin !== null) return cachedPlugin;
  try {
    const { VisionCameraProxy } =
      require('react-native-vision-camera') as typeof import('react-native-vision-camera');
    cachedPlugin = VisionCameraProxy.initFrameProcessorPlugin('detectHands', {}) ?? null;
  } catch {
    cachedPlugin = null;
  }
  return cachedPlugin;
}
