/**
 * The bridge from VisionCamera's frame-processor thread back to React.
 *
 * THREE RULES, EACH LEARNED THE HARD WAY
 *
 * 1. `useFrameProcessor` is a hook. The previous version returned early before
 *    calling it, so mounting the camera changed the hook order and React tore the
 *    tree down. Every hook here runs unconditionally; the *value* is what varies.
 *
 * 2. A worklet runs on a different JS runtime. It cannot call a method on a class
 *    instance from the React runtime — the old code called
 *    `recognizer.getHandLandmarker()` inside the worklet, which can only ever fail.
 *    Only plain data crosses the boundary, via `Worklets.createRunOnJS`.
 *
 * 3. The result of the native plugin is a plain object by construction. Anything
 *    richer silently fails to marshal.
 */

import { useCallback, useMemo, useRef } from 'react';
import { Platform } from 'react-native';

import { getHandsPlugin, type HandLandmarksResult } from '../../modules/hand-landmarks/index.ts';
import type { NativeRecognizer } from './android-native-recognizer.ts';

/**
 * Frames per second handed to the detector.
 *
 * The bound is MediaPipe, not the classifier — CPU inference costs roughly 40-60ms
 * a frame on a mid-range phone. Asking for more than it can deliver does not make
 * it faster; it exhausts CameraX's six-deep image buffer and every frame logs
 * "maxImages (6) has already been acquired".
 *
 * 12fps still clears the letter gate's three-frame commit in 250ms, which is well
 * inside the time a person holds a handshape.
 */
const TARGET_FPS = 12;

export function useCameraFrameProcessor(
  recognizer: NativeRecognizer | null,
  isActive: boolean,
) {
  // Held in a ref so the worklet's JS callback always reaches the current
  // recognizer without the frame processor being rebuilt (which would reset the
  // camera's frame-processor context and drop a few frames every render).
  const recognizerRef = useRef(recognizer);
  recognizerRef.current = recognizer;

  const onResult = useCallback((result: HandLandmarksResult | null, timestampMs: number) => {
    recognizerRef.current?.onLandmarks(result, timestampMs);
  }, []);

  return useMemo(() => {
    if (Platform.OS !== 'android' || !isActive) return undefined;

    let visionCamera: typeof import('react-native-vision-camera');
    let workletsCore: typeof import('react-native-worklets-core');
    try {
      visionCamera = require('react-native-vision-camera');
      workletsCore = require('react-native-worklets-core');
    } catch {
      return undefined;
    }

    const plugin = getHandsPlugin();
    if (plugin === null) return undefined;

    const runOnJs = workletsCore.Worklets.createRunOnJS(onResult);
    const minIntervalMs = 1000 / TARGET_FPS;

    // A shared value, not a captured `{ value: 0 }`. Plain objects closed over by
    // a worklet are copied into the worklet runtime, so mutations to one do not
    // survive between frames — the throttle would silently never throttle.
    const lastRun = workletsCore.Worklets.createSharedValue(0);

    return visionCamera.createFrameProcessor((frame) => {
      'worklet';

      // Throttle inside the worklet, not on the JS side: skipping here costs one
      // comparison, whereas skipping after the hop has already paid for the hop.
      const timestampMs = frame.timestamp / 1_000_000;
      if (timestampMs - lastRun.value < minIntervalMs) return;
      lastRun.value = timestampMs;

      const result = plugin.call(frame) as unknown as HandLandmarksResult | null;
      runOnJs(result ?? null, timestampMs);
    });
  }, [isActive, onResult]);
}
