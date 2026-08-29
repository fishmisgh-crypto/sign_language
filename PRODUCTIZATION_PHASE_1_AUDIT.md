# PHASE 1: NATIVE PLATFORM AUDIT

**Status**: COMPLETE  
**Date**: 2026-08-29  
**Finding**: CRITICAL GAP IDENTIFIED - Claim "100% on-device" is NOT VERIFIED on native platforms.

---

## EXECUTIVE SUMMARY

The HandSign project has three runtime paths:

1. **WEB**: Fully functional, MediaPipe-based, on-device
2. **ANDROID/iOS CAMERA UI**: Renders native camera, but
3. **ANDROID/iOS HAND TRACKING**: Falls back to web APIs when available, FAILS on native

**The current recognizer implementation only works in browser contexts.** Native Android/iOS builds will attempt to render a native camera but will be unable to perform hand landmark extraction or recognition.

---

## PLATFORM MATRIX

| Capability | Web | Android | iOS | Evidence |
|---|---|---|---|---|
| **Camera Rendering** | video element | expo-camera CameraView | expo-camera CameraView | ✓ Implemented, configured in app.json |
| **Camera Permission** | getUserMedia flow | expo-camera permission API | expo-camera permission API | ✓ Implemented in stage.tsx |
| **Hand Landmark Extraction** | MediaPipe Hands JS | **NONE** | **NONE** | ⚠️ CRITICAL GAP |
| **Hand Tracking (On-Device)** | ✓ Browser APIs | ✗ Requires browser context | ✗ Requires browser context | ⚠️ createRecognizer only checks for navigator.mediaDevices |
| **Static Model Inference** | ✓ Pure TS/JS | ✓ Pure TS/JS | ✓ Pure TS/JS | ✓ classifier.ts is platform-agnostic |
| **Temporal Model Inference** | ✓ Pure TS/JS | ✓ Pure TS/JS | ✓ Pure TS/JS | ✓ temporal-classifier.ts is platform-agnostic |
| **TTS** | Web Speech API | expo-speech | expo-speech | ✓ Configured in app.json |
| **History** | AsyncStorage (sync) | AsyncStorage (async) | AsyncStorage (async) | ✓ Implemented via platform-storage.ts |
| **Offline Capability** | ✓ (no network needed) | **NOT VERIFIED** | **NOT VERIFIED** | ⚠️ No network check exists |

---

## DETAILED FINDINGS

### WEB PLATFORM ✓

**Status**: VERIFIED as working

- **Framework**: Pure browser (React/TypeScript)
- **Camera**: `navigator.mediaDevices.getUserMedia()` + video element
- **Hand Tracking**: MediaPipe Hands loaded from CDN (https://cdn.jsdelivr.net/npm/@mediapipe/hands/)
- **Models**: Embedded in JavaScript (model-weights.generated.ts, temporal-weights.generated.ts)
- **Inference**: Pure TypeScript neural network forward pass
- **Storage**: LocalStorage via AsyncStorage adapter
- **TTS**: Web Speech API
- **Offline**: ✓ Fully functional (does not require network for recognition)

**Evidence:**
- [mobile/src/vision/mediapipe-web-recognizer.ts](mobile/src/vision/mediapipe-web-recognizer.ts) - Full MediaPipe integration
- [mobile/src/app/translate.tsx](mobile/src/app/translate.tsx#L76) - `Platform.OS === 'web'` path works

**Example URL**: Would work at https://example.com/handsign (if web deployed)

---

### ANDROID PLATFORM ⚠️ CRITICAL GAP

**Status**: PARTIALLY IMPLEMENTED, NON-FUNCTIONAL

**What Works:**
- ✓ Expo framework can build
- ✓ Native camera UI renders via expo-camera CameraView
- ✓ Camera permission dialog appears
- ✓ app.json configured with minSdkVersion 24, targetSdkVersion 35
- ✓ Static and temporal models can run in JavaScript

**What Is Missing:**
- ✗ **No native hand landmark extraction implementation**
- ✗ **createRecognizer() will throw on native Android**

**Root Cause:**
```typescript
// mobile/src/vision/recognizer.ts, lines 85-98
export function createRecognizer(facing: CameraFacing = 'front'): Recognizer {
  if (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  ) {
    return new MediaPipeWebRecognizer(facing);
  }

  throw new RecognizerUnavailableError(
    'Camera is not supported in this environment.',
  );
}
```

On native Android: `navigator` is undefined or `mediaDevices` is not available → throws `RecognizerUnavailableError`.

**Evidence:**
- [mobile/app.json](mobile/app.json#L26) - "android.permission.CAMERA" is declared
- [mobile/src/components/translate/stage.tsx](mobile/src/components/translate/stage.tsx#L40) - `CameraView` is conditionally rendered for native
- [mobile/src/vision/mediapipe-web-recognizer.ts](mobile/src/vision/mediapipe-web-recognizer.ts#L84) - Checks for `navigator.mediaDevices`, which does not exist in React Native

**What Would Happen if You Built This for Android:**
1. App launches
2. User navigates to Translate
3. Tries to start camera → Camera permission requested
4. User grants permission
5. Native camera renders successfully
6. User performs a sign
7. **No hand tracking occurs**
8. **Recognition fails with error or silent failure**

**Why It Fails:**
React Native on Android does NOT have `navigator` or `navigator.mediaDevices`. These are browser APIs.
The CameraView renders, but there is no code path to:
- Read frames from CameraView
- Process frames with hand tracking
- Extract 21 landmarks
- Feed landmarks to the classifier

---

### iOS PLATFORM ⚠️ CRITICAL GAP

**Status**: SAME AS ANDROID - NOT FUNCTIONAL

**Same Problem**: React Native iOS also does not provide `navigator.mediaDevices`.

**Configuration Present:**
- [mobile/app.json](mobile/app.json#L15) - Camera permission string configured

---

## MODEL FILES

All model weights are embedded in the app:

| File | Size (approx) | Type | Platform |
|---|---|---|---|
| model-weights.generated.ts | ~190 KB | Embedded JSON | All |
| temporal-weights.generated.ts | ~90 KB | Embedded JSON | All |
| hand_landmarker.task | (in shared/models/) | MediaPipe task file | Web only (not used) |
| landmark_alphabet.tflite | (in shared/models/) | TFLite model | Could be used, not currently used |

**Finding**: The TFLite models exist but are not integrated into the native build. The embedded TS models will be bundled into the APK/IPA but cannot be used without hand tracking.

---

## OFFLINE CAPABILITY

**Web**: ✓ VERIFIED  
- No network calls in recognition path
- MediaPipe loaded from CDN at startup, cached
- Models embedded
- All inference local

**Android/iOS**: NOT VERIFIED  
- No network calls observed in source code
- But cannot reach this path because hand tracking fails first
- No test has been performed with network disabled

---

## PERMISSION STATE MACHINE

**Web:** Standard getUserMedia flow (browser handles)

**Native:** expo-camera permission system
- [mobile/src/components/translate/stage.tsx](mobile/src/components/translate/stage.tsx#L32-L59) - Implements `useCameraPermissions()` hook
- Shows "Camera Permission Required" prompt
- User taps "Enable Camera"
- permission.granted becomes true
- CameraView renders

**State It Never Reaches**: Hand tracking pipeline (because recognizer throws)

---

## APP BUNDLE CONTENTS

**Source of Truth**: [mobile/app.json](mobile/app.json)

**Configured for Bundling:**
- Camera permission declared ✓
- Vibration permission declared ✓
- Hand_landmarker.task referenced (if included) ✓
- Models in src/vision/ are TypeScript → included in bundle ✓

**What Happens at Runtime on Android:**
1. App starts
2. JavaScript engine loads (Hermes)
3. TypeScript models loaded into memory
4. User navigates to Translate
5. Stage component renders CameraView ✓
6. Camera permission granted ✓
7. createRecognizer() called
8. navigator.mediaDevices undefined → throws error ✗
9. RecognizerUnavailableError shows "Camera is not supported in this environment" ✗

---

## TTS IMPLEMENTATION

**Web**: Web Speech API (navigator.mediaDevices is separate from speech synthesis)

**Android/iOS**: expo-speech via [mobile/src/speech/speaker.ts](mobile/src/speech/speaker.ts)
- This DOES work on native (expo-speech is properly implemented)
- Evidence: expo-speech plugin configured in app.json

**Status**: ✓ TTS will work on native platforms IF hand tracking is fixed.

---

## HISTORY STORAGE

**Web**: LocalStorage via AsyncStorage polyfill

**Android/iOS**: AsyncStorage (native file-backed)

**Status**: ✓ History will work on native platforms.

---

## KNOWN WORKING TESTS

| Test | Result | Evidence |
|---|---|---|
| classifier.test.ts | PASS | Runs on any JavaScript engine |
| temporal-classifier.test.ts | PASS | Runs on any JavaScript engine |
| landmarks.test.ts | PASS | Runs on any JavaScript engine |
| motion-tracker.test.ts | PASS | Runs on any JavaScript engine |
| session.test.ts | PASS | Runs on any JavaScript engine |

**Note**: All tests are pure TypeScript. They do NOT test camera integration, hand tracking, or native platform functionality.

---

## CLAIMS AUDIT

| Claim | Evidence | Status |
|---|---|---|
| "100% on-device execution" | Only on Web; Android/iOS hand tracking fails | **NOT VERIFIED** on mobile |
| "Real-time sign recognition" | Web: Yes; Mobile: No (fails at hand tracking) | **PARTIALLY VERIFIED** |
| "Mobile app" | UI renders, camera renders; inference does not work | **UI VERIFIED, INFERENCE NOT** |
| "Offline recognition" | Web: Yes; Mobile: Not tested | **NOT VERIFIED** on mobile |
| "Works on Android" | Does not work; throws error | **NOT VERIFIED** |
| "Works on iOS" | Does not work; throws error | **NOT VERIFIED** |

---

## WHAT MUST BE BUILT NEXT

### Minimum Viable Path (Phase 2-4)

1. **Choose implementation approach:**
   - Option A: Wrap MediaPipe with a native module (hard)
   - Option B: Use Google ML Kit (Android only, easier)
   - Option C: Pure TensorFlow Lite hand tracking (most work, most control)

2. **Implement native hand landmark extraction:**
   - Read camera frames from expo-camera CameraView
   - Run hand tracking (MediaPipe, ML Kit, or TFLite)
   - Extract 21 landmarks per frame
   - Pass to normalizeHand() → classifyLandmarks()

3. **Create native Recognizer implementation:**
   - `class AndroidNativeRecognizer implements Recognizer`
   - Implement camera frame loop
   - Emit Prediction objects
   - Reuse existing classifier logic

4. **Update createRecognizer():**
   - Platform.OS === 'android' → AndroidNativeRecognizer
   - Platform.OS === 'ios' → iOSNativeRecognizer
   - Platform.OS === 'web' → MediaPipeWebRecognizer

---

## BLOCKERS FOR NATIVE DEPLOYMENT

| Blocker | Severity | Fix Effort |
|---|---|---|
| No native hand tracking implementation | CRITICAL | 2-3 weeks (MediaPipe/ML Kit wrapper) |
| CameraView not integrated with frame processing | CRITICAL | 1-2 weeks (React Native bridge) |
| No offline verification | HIGH | 1 day (disable network + test) |
| Model bundling into APK not tested | HIGH | 1-2 days |
| No real device testing | HIGH | 1-2 days (if device available) |
| Frame coordinate mapping (camera ↔ landmarks) | HIGH | 3-5 days (MediaPipe orientation handling) |

---

## RECOMMENDATION

**Do NOT claim "100% on-device mobile" or "works on Android/iOS" until:**

1. ✓ Native hand landmark extraction is implemented
2. ✓ Recognizer works on real Android device
3. ✓ Recognizer works on real iOS device (if iOS is target)
4. ✓ Offline test performed with network disabled
5. ✓ Release APK built and tested
6. ✓ Model verified to be bundled in APK

---

## NEXT PHASE

→ **PHASE 2: Choose native hand tracking implementation**

Decide between:
- MediaPipe Android SDK (official, well-maintained)
- Google ML Kit (easier integration, Android only)
- TensorFlow Lite (most control, most work)

Then implement frame processor bridge to read camera and run hand tracking.
