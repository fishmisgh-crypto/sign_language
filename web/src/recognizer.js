import { buildFrame, isEmptyFrame, buildInputWindow, T } from './features.js';
import { loadModel } from './infer.js';
import { createGate, STATE, CONFIDENCE_HIGH, CONFIDENCE_LOW, STABILITY_WINDOWS }
  from './gate.js';

export { STATE, CONFIDENCE_HIGH, CONFIDENCE_LOW, STABILITY_WINDOWS };

const BUFFER_FRAMES = 96;

const SEGMENT_END_GAP_MS = 350;

const SEGMENT_MIN_FRAMES = 13;

const SEGMENT_MAX_FRAMES = 44;

const STILL_EPS = 0.012;

const STILL_MS = 320;

const INFER_EVERY_MS = 140;

const HAND_TIMEOUT_MS = 900;

const REARM_MS = 1500;

export async function createRecognizer({ video, onState, onFrame }) {
  const emit = (s) => { try { if (onState) onState(s); } catch (e) { console.error(e); } };

  emit({ state: STATE.LOADING, message: 'Loading the model' });

  const model = await loadModel('model/');

  emit({ state: STATE.LOADING, message: 'Loading the landmark detectors' });

  const wasmProbe = await fetch('vendor/wasm/vision_wasm_internal.wasm', { method: 'HEAD' });
  const wasmType = wasmProbe.headers.get('content-type') || '';
  if (!wasmProbe.ok || !wasmType.includes('application/wasm')) {
    throw new Error(
      'The server is not serving .wasm as application/wasm (got "' +
      (wasmType || wasmProbe.status) +
      '"). Stop the current server and start it with: npm run serve');
  }

  const withTimeout = (p, ms, what) => Promise.race([
    p,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(what + ' did not finish within ' + ms + 'ms')), ms)),
  ]);

  emit({ state: STATE.LOADING, message: 'Loading the vision runtime (0.3 MB)' });
  const vision = await withTimeout(
    import('../vendor/tasks-vision.mjs'), 20000, 'Loading tasks-vision.mjs');
  const { FilesetResolver, HandLandmarker, PoseLandmarker } = vision;

  emit({ state: STATE.LOADING, message: 'Starting WebAssembly (11.8 MB, first load only)' });
  const fileset = await withTimeout(
    FilesetResolver.forVisionTasks('vendor/wasm'), 60000, 'Loading the wasm runtime');

  async function createWithFallback(Task, options, label) {
    emit({ state: STATE.LOADING, message: label });
    try {
      return await withTimeout(
        Task.createFromOptions(fileset, { ...options,
          baseOptions: { ...options.baseOptions, delegate: 'GPU' } }),
        45000, label + ' on GPU');
    } catch (gpuErr) {
      emit({ state: STATE.LOADING, message: label + ' fell back to CPU' });
      return withTimeout(
        Task.createFromOptions(fileset, { ...options,
          baseOptions: { ...options.baseOptions, delegate: 'CPU' } }),
        30000, label + ' on CPU');
    }
  }

  const handLandmarker = await createWithFallback(HandLandmarker, {
    baseOptions: { modelAssetPath: 'vendor/models/hand_landmarker.task' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.4,
    minHandPresenceConfidence: 0.4,
    minTrackingConfidence: 0.4,
  }, 'Hand detector (7.8 MB)');

  const poseLandmarker = await createWithFallback(PoseLandmarker, {
    baseOptions: { modelAssetPath: 'vendor/models/pose_landmarker_lite.task' },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.4,
    minPosePresenceConfidence: 0.4,
    minTrackingConfidence: 0.4,
  }, 'Pose detector (5.8 MB)');

  emit({ state: STATE.LOADING, message: 'Detectors ready' });

  const buffer = [];
  const gate = createGate(model.labels);
  let running = false;
  let rafId = null;
  let cancelKind = 'raf';
  let lastVideoTime = -1;
  let lastInferAt = 0;
  let lastHandAt = 0;
  let segmentOpen = false;
  let segmentLastHandAt = 0;
  let lastMoveAt = 0;
  let prevFrame = null;
  let lastResult = null;
  let inferMs = 0;
  let inferDelay = INFER_EVERY_MS;

  function reset() {
    buffer.length = 0;
    segmentOpen = false;
    segmentLastHandAt = 0;
    lastMoveAt = 0;
    prevFrame = null;
    gate.clear();
    lastResult = null;
  }

  function schedule() {
    if (!running) return;
    if (typeof video.requestVideoFrameCallback === 'function') {
      rafId = video.requestVideoFrameCallback(() => tick());
      cancelKind = 'video';
    } else if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => tick());
      cancelKind = 'raf';
    } else {
      rafId = setTimeout(tick, 33);
      cancelKind = 'timeout';
    }
  }

  function tick() {
    if (!running) return;
    schedule();

    if (!video.videoWidth || video.readyState < 2) return;

    const now = performance.now();

    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;

      const hands = [];
      let pose = null;
      try {
        const hr = handLandmarker.detectForVideo(video, now);
        const pr = poseLandmarker.detectForVideo(video, now);

        if (hr && hr.landmarks) {
          for (let i = 0; i < hr.landmarks.length; i++) {
            const cat = (hr.handedness && hr.handedness[i] && hr.handedness[i][0]) || null;
            hands.push({

              handedness: cat ? cat.categoryName : '',
              landmarks: hr.landmarks[i],
            });
          }
        }
        if (pr && pr.landmarks && pr.landmarks.length) pose = pr.landmarks[0];
      } catch (err) {
        emit({ state: STATE.ERROR, message: 'Landmark detection failed: ' + err.message });
        return;
      }

      if (hands.length) lastHandAt = now;
      if (onFrame) onFrame({ hands, pose });

      const frame = buildFrame(hands, pose);

      if (hands.length) {
        if (!segmentOpen) {
          segmentOpen = true;
          buffer.length = 0;
        }
        segmentLastHandAt = now;
      }

      if (segmentOpen && !isEmptyFrame(frame)) {
        buffer.push(frame);
        if (buffer.length > BUFFER_FRAMES) buffer.shift();

        if (prevFrame) {
          let diff = 0;
          for (let i = 0; i < frame.length; i++) diff += Math.abs(frame[i] - prevFrame[i]);
          if (diff / frame.length > STILL_EPS) lastMoveAt = now;
        } else {
          lastMoveAt = now;
        }
        prevFrame = frame;
      }
    }

    const handsNow = now - lastHandAt < HAND_TIMEOUT_MS;
    const handsGone = segmentOpen && (now - segmentLastHandAt) > SEGMENT_END_GAP_MS;
    const wentStill = segmentOpen && buffer.length >= SEGMENT_MIN_FRAMES &&
      lastMoveAt > 0 && (now - lastMoveAt) > STILL_MS;
    const tooLong = segmentOpen && buffer.length >= SEGMENT_MAX_FRAMES;
    const gapClosed = handsGone || wentStill || tooLong;

    if (segmentOpen && !gapClosed) {
      if (now - lastInferAt >= inferDelay) {
        lastInferAt = now;
        emit({ state: STATE.RECOGNIZING,
               message: 'Signing... ' + buffer.length + ' frames',
               bufferFill: Math.min(1, buffer.length / SEGMENT_MAX_FRAMES), inferMs });
      }
      return;
    }

    if (gapClosed) {
      segmentOpen = false;
      const frames = buffer.slice();
      buffer.length = 0;
      prevFrame = null;
      lastMoveAt = 0;

      if (frames.length < SEGMENT_MIN_FRAMES) {
        emit({ state: STATE.IDLE, message: 'That was too quick — sign it again',
               inferMs, bufferFill: 0 });
        return;
      }

      const x = buildInputWindow(frames, T);
      const t0 = performance.now();
      const probs = model.predict(x);
      inferMs = performance.now() - t0;

      let best = 0;
      for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
      const p = probs[best];
      const state = p >= CONFIDENCE_HIGH ? STATE.HIGH
        : p >= CONFIDENCE_LOW ? STATE.LOW
          : STATE.UNRECOGNIZED;

      const r = { state, label: model.labels[best], p, fresh: true, segmentFrames: frames.length };
      lastResult = r;
      gate.clear();

      emit(Object.assign({}, r, {
        probs: Array.from(probs),
        labels: model.labels,
        inferMs,
        bufferFill: 1,
      }));
      return;
    }

    if (now - lastInferAt < inferDelay) return;
    lastInferAt = now;

    if (!handsNow) {
      emit({ state: STATE.NO_HANDS, message: 'Show your hands to the camera',
             inferMs, bufferFill: 0 });
    }
  }

  return {
    labels: model.labels,
    numClasses: model.numClasses,

    start() {
      if (running) return;
      running = true;
      lastHandAt = performance.now();
      emit({ state: STATE.IDLE, message: 'Sign a word' });
      schedule();
    },

    stop() {
      running = false;
      if (rafId !== null) {
        if (cancelKind === 'video' && video.cancelVideoFrameCallback) {
          video.cancelVideoFrameCallback(rafId);
        } else if (cancelKind === 'raf') {
          cancelAnimationFrame(rafId);
        } else {
          clearTimeout(rafId);
        }
      }
      rafId = null;
      reset();
    },

    reset,
    get lastResult() { return lastResult; },
  };
}
