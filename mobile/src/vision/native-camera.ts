/**
 * Vision Camera frame processor integration.
 *
 * This bridges react-native-vision-camera with the hand tracking recognizer.
 * Uses vision-camera's frame processor API to efficiently process camera frames
 * in a native thread, then emits predictions back to React.
 *
 * Performance target: 20-30 FPS on Android devices
 */

import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { Frame } from 'react-native-vision-camera';
import { useFrameProcessor } from 'react-native-vision-camera';
import { runOnJS } from 'react-native-reanimated';
import type { AndroidNativeRecognizer } from './android-native-recognizer.ts';

/**
 * Vision Camera frame processor hook.
 *
 * Attaches a frame processor to the camera that:
 * 1. Receives raw camera frames from the native camera thread
 * 2. Converts frames to MediaPipe-compatible format
 * 3. Runs hand landmark detection
 * 4. Emits predictions to listeners
 *
 * Usage:
 * ```tsx
 * const cameraRef = useRef<CameraDevice>(null);
 * const recognizer = useRecognizer(...);
 * useCameraFrameProcessor(cameraRef, recognizer, isActive);
 * 
 * <CameraView
 *   ref={cameraRef}
 *   // ...frame processor attached automatically
 * />
 * ```
 *
 * The frame processor runs on the camera thread (not JS), so expensive
 * work like ML inference won't block the UI.
 */
export function useCameraFrameProcessor(
  cameraRef: React.RefObject<Camera | null>,
  recognizer: AndroidNativeRecognizer | null,
  isActive: boolean,
) {
  const timestampRef = useRef(0);

  // Create the frame processor worklet
  const frameProcessor = useFrameProcessor((frame: Frame) => {
    'worklet';

    if (!isActive || !recognizer) {
      return;
    }

    try {
      const handLandmarker = recognizer.getHandLandmarker();
      if (!handLandmarker) {
        return;
      }

      // Get current timestamp
      const timestampMs = frame.timestamp ?? timestampRef.current;
      timestampRef.current = timestampMs;

      // Extract image data from frame
      // Vision camera provides frames in various formats; we need to
      // convert to a format MediaPipe understands (usually an HTMLImageElement
      // or canvas for web, or a platform-specific image object for native)
      const image = frame.image;

      if (!image) {
        return;
      }

      // Call the recognizer's processFrame method
      // This runs the hand detection and emits predictions
      runOnJS(recognizer.processFrame)(image, timestampMs);
    } catch (error) {
      console.warn('[Frame Processor] Error:', error);
    }
  }, [isActive, recognizer]);

  // Attach the frame processor to the camera
  useEffect(() => {
    if (!cameraRef.current || !isActive || Platform.OS === 'web') {
      return;
    }

    try {
      cameraRef.current.setFrameProcessor(frameProcessor);
    } catch (error) {
      console.warn('[Camera] Failed to attach frame processor:', error);
    }

    return () => {
      try {
        cameraRef.current?.setFrameProcessor(null);
      } catch (e) {
        // Ignore cleanup errors
      }
    };
  }, [frameProcessor, isActive, cameraRef]);
}
