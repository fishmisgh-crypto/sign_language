# PHASE 2-4: NATIVE ANDROID HAND TRACKING IMPLEMENTATION PLAN

**Status**: PLANNING  
**Priority**: CRITICAL - Blocks all native functionality  
**Effort**: 3-4 weeks for full implementation + testing

---

## DECISION: CHOOSE HAND TRACKING APPROACH

After analyzing options for Expo + React Native, the recommended path is:

### CHOSEN: react-native-vision-camera + mediapipe-tasks-vision

**Why:**
- ✓ Most modern React Native camera library (replaces expo-camera for this purpose)
- ✓ Frame processor support (can run hand tracking on every frame)
- ✓ Google's official MediaPipe Tasks (not deprecated Hands API)
- ✓ Works with Expo (requires EAS build, not exp CLI)
- ✓ Works on both Android and iOS
- ✓ Active maintenance
- ✓ Proven in production apps

**Alternative Considered:**
- Google ML Kit: Android-only, easier but limited to one platform
- MediaPipe Android SDK: Official but requires custom native module
- expo-camera frame processors: Limited capability, older API

---

## PHASE 2: REAL ANDROID CAMERA INTEGRATION

### Step 1: Add react-native-vision-camera

```bash
npm install react-native-vision-camera
npm install react-native-reanimated
# Already have react-native-reanimated
```

**Configuration:**
- Update app.json to use vision-camera plugin
- Remove expo-camera plugin (will migrate to vision-camera)
- Configure EAS build settings

### Step 2: Create Native Camera Component

File: `mobile/src/components/vision/native-camera.tsx`

**Responsibilities:**
- Request camera permission using vision-camera API
- Manage camera lifecycle (start/stop)
- Handle front/back camera switching
- Provide callback for frame data
- Show camera permission denied state

**Permissions Handled:**
- Camera: `android.permission.CAMERA`
- Handled via app.json + vision-camera plugin

**States:**
1. `loading` - Initializing camera
2. `permission-denied` - User denied permission (show prompt)
3. `permission-pending` - Awaiting user choice
4. `ready` - Camera ready for capture
5. `error` - Camera unavailable

### Step 3: Portrait Orientation & Coordinate Mapping

**Critical for accuracy:** Camera coordinates must match landmark coordinates.

**Implementation:**
- Lock orientation to portrait (app.json already specifies)
- Front camera: Mirror horizontally (MediaPipe expects this)
- Back camera: No mirroring
- Landmarks x-coordinate: 0=left edge, 1=right edge
- Camera frame: Same coordinate system as landmarks

**Test Plan:**
- Perform static sign with hand on left side → verify landmark x < 0.5
- Perform static sign with hand on right side → verify landmark x > 0.5
- Compare web camera output with Android output → should be identical

---

## PHASE 3: REAL ANDROID HAND TRACKING

### Step 1: Integrate MediaPipe Tasks Vision

```bash
npm install @mediapipe/tasks-vision
```

**Note:** This is Google's unified task library, not the deprecated `@mediapipe/hands`

### Step 2: Create Frame Processor for Hand Landmark Detection

File: `mobile/src/vision/native-hand-detector.ts`

**Responsibilities:**
- Run MediaPipe HandLandmarker on every camera frame
- Extract 21 hand landmarks (x, y, z)
- Determine handedness (left or right)
- Convert image coordinates to normalized coordinates (0-1)
- Return result or null if no hand detected
- Measure latency

**Key Implementation Detail:**
```typescript
// Pseudo-code
function processFrame(imageData: ImageBuffer): HandLandmarks | null {
  const results = handLandmarker.detectForVideo(image, timestampMs);
  if (!results.landmarks || results.landmarks.length === 0) {
    return null;
  }
  
  const hand = results.landmarks[0];
  const handedness = results.handedness[0];
  
  // Convert to 63-element array expected by classifier
  const landmarks = [];
  for (const landmark of hand) {
    landmarks.push(landmark.x, landmark.y, landmark.z || 0);
  }
  
  return { landmarks, handedness };
}
```

### Step 3: Create AndroidNativeRecognizer Class

File: `mobile/src/vision/android-native-recognizer.ts`

**Implements**: `Recognizer` interface

**Key Methods:**
```typescript
export class AndroidNativeRecognizer extends BaseRecognizer {
  readonly id = 'android-native';
  readonly isLive = true;
  
  async start(): Promise<void> {
    // Initialize camera
    // Initialize MediaPipe HandLandmarker
    // Start frame processor loop
  }
  
  async stop(): Promise<void> {
    // Stop camera
    // Stop frame processor
  }
  
  onPrediction(listener: PredictionListener): () => void {
    // Register listener (inherited from BaseRecognizer)
  }
}
```

**Architecture:**
```
Camera Frame
    ↓
vision-camera frame processor
    ↓
MediaPipe HandLandmarker
    ↓
normalizeHand() → landmarks array
    ↓
classifyLandmarks() → probabilities
    ↓
Emit Prediction
    ↓
React listeners (Session, UI)
```

### Step 4: Update createRecognizer()

File: `mobile/src/vision/recognizer.ts`

**Current:**
```typescript
export function createRecognizer(facing: CameraFacing = 'front'): Recognizer {
  if (typeof window !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    return new MediaPipeWebRecognizer(facing);
  }
  throw new RecognizerUnavailableError(...);
}
```

**New:**
```typescript
export function createRecognizer(facing: CameraFacing = 'front'): Recognizer {
  if (Platform.OS === 'web') {
    if (typeof navigator?.mediaDevices?.getUserMedia === 'function') {
      return new MediaPipeWebRecognizer(facing);
    }
  } else if (Platform.OS === 'android') {
    return new AndroidNativeRecognizer(facing);
  } else if (Platform.OS === 'ios') {
    return new iOSNativeRecognizer(facing);
  }
  
  throw new RecognizerUnavailableError('Camera not available');
}
```

---

## PHASE 4: REAL ON-DEVICE MODEL INFERENCE

### Current State

**Good News:** Model inference is already on-device:
- Static model: [mobile/src/vision/classifier.ts](mobile/src/vision/classifier.ts) - Pure TypeScript
- Temporal model: [mobile/src/vision/temporal-classifier.ts](mobile/src/vision/temporal-classifier.ts) - Pure TypeScript
- Models embedded in app bundle as generated files

**What to verify:**
1. Models load correctly into memory
2. No network calls during inference
3. Inference runs in real-time (<100ms per frame)
4. Results flow correctly from landmarks → classifyLandmarks → result

### Validation Checklist

- [ ] Log model initialization at app startup
- [ ] Verify model weights load from embedded files
- [ ] Verify no HTTP requests during inference
- [ ] Measure end-to-end latency (frame → result)
- [ ] Test with network disabled
- [ ] Performance acceptable on mid-range device (>30 FPS)

### No Code Changes Required

All classifier logic already works on any JavaScript engine.

---

## TECHNICAL PREREQUISITES

### Android Specific

**Minimum SDK**: 24 (already configured in app.json)

**Dependencies:**
- MediaPipe Tasks Vision (npm)
- react-native-vision-camera (npm)
- Vision library (native - auto-included)

**Gradle Configuration:**
- Check that compileSdkVersion and targetSdkVersion are set (already done in app.json)

### Build System

**Current:** Expo + EAS build support via app.json

**Build Command (after implementation):**
```bash
npm run build:android  # or eas build --platform android
```

---

## TESTING PLAN FOR PHASES 2-4

### Unit Tests (No Device Required)
- ✓ normalizeHand() logic (already tested)
- ✓ classifyLandmarks() logic (already tested)
- New: AndroidNativeRecognizer frame loop logic

### Integration Tests (Device/Emulator Required)

**Smoke Test (before optimization):**
1. Build APK
2. Install on device
3. Open app
4. Tap "Start Translating"
5. Camera permission → grant
6. Camera view appears
7. Place hand in frame
8. Verify skeleton overlay appears
9. Perform static sign (e.g., 'A')
10. Verify recognition result appears

**Accuracy Test:**
- Perform all 26 letters → count correct recognitions
- Perform 6 supported dynamic signs → count correct recognitions

**Performance Test:**
- Measure camera latency (frame received to frame displayed)
- Measure recognition latency (frame received to result emitted)
- Measure memory usage (initial, peak, sustained)
- Measure thermal behavior (sustained 5-minute session)

**Robustness Test:**
- Deny camera permission → show appropriate UI
- Grant after denying → camera starts
- Rotate device (if portrait lock allows) → handle gracefully
- Background/foreground app → pause/resume camera
- Rapid hand movements → no crashes
- No hand in frame → idle state
- Hand at edge of frame → no crashes

---

## FAILURE SCENARIOS & RECOVERY

### Camera Unavailable
**Cause:** Device doesn't have camera, or hardware failure

**Handling:**
```typescript
try {
  recognizer = new AndroidNativeRecognizer('front');
  await recognizer.start();
} catch (error) {
  if (error instanceof RecognizerUnavailableError) {
    showError("Camera not available on this device");
    // Offer demo mode
  }
}
```

### Permission Denied
**Already implemented:** [mobile/src/components/translate/stage.tsx](mobile/src/components/translate/stage.tsx#L50-L59)

**What happens:**
- User sees "Camera Permission Required" prompt
- Tap "Enable Camera"
- System permission dialog appears
- If denied, stays in prompt state
- If granted, camera starts

### No Hand Detected
**Current behavior:** Idle state (already implemented)

**What to verify:**
- Reticle shows "POSITION HAND"
- No false positives
- No crashes when hand leaves frame

### Hand Landmark Extraction Fails
**Cause:** MediaPipe returns empty results

**Handling:**
```typescript
const landmarks = detector.detectForVideo(image, timestampMs);
if (!landmarks || landmarks.length === 0) {
  return null; // No hand
}
```

### Memory Pressure
**Potential issue:** Holding multiple frames in memory

**Mitigation:**
- Process frame synchronously (don't queue)
- Release frame immediately after processing
- Monitor memory over 30-minute session

---

## DELIVERABLES FOR PHASES 2-4

### Code

1. **mobile/src/vision/android-native-recognizer.ts** (~300 lines)
   - Camera initialization
   - Frame processor loop
   - MediaPipe integration
   - Landmark extraction

2. **mobile/src/components/vision/native-camera.tsx** (~200 lines)
   - Camera UI component
   - Permission handling
   - Camera lifecycle

3. **mobile/src/vision/native-hand-detector.ts** (~150 lines)
   - MediaPipe HandLandmarker wrapper
   - Frame conversion utilities
   - Landmark normalization

4. **Updates to existing files:**
   - mobile/src/vision/recognizer.ts - Update createRecognizer()
   - mobile/src/components/translate/stage.tsx - No changes needed (already handles both web and native)
   - mobile/app.json - Add vision-camera plugin

### Configuration

1. **mobile/app.json**
   - Add react-native-vision-camera plugin
   - Configure camera permissions
   - Set build properties for native modules

2. **eas.json** (if using EAS build)
   - Configure build for Android
   - Set up signing if needed

### Testing

1. **android-native-recognizer.test.ts** (~100 lines)
   - Frame processor logic
   - Landmark validation

2. **Manual Test Report**
   - Camera starts and stops
   - Hand detection works
   - Recognition produces results
   - No network calls
   - Memory behavior acceptable

---

## KNOWN CHALLENGES & MITIGATIONS

### Challenge 1: MediaPipe Model Loading
**Issue:** Model files are large, may take time to load

**Mitigation:**
- Load model once at app startup
- Show splash screen while loading
- Cache model in memory
- Measure load time

### Challenge 2: Frame Coordinate Conversion
**Issue:** Camera coordinates ≠ landmark coordinates due to orientation

**Mitigation:**
- Front camera: Mirror x coordinate
- Back camera: No mirroring
- Test on real device with visual verification
- Compare with web output

### Challenge 3: Real-Time Performance
**Issue:** 30 FPS camera = 33ms per frame, hand tracking takes time

**Mitigation:**
- Profile MediaPipe on real device
- Use lighter model if available
- Drop frames if necessary (don't queue)
- Set frame rate lower if needed (15 FPS still works)

### Challenge 4: Permissions Denied
**Issue:** User denies camera permission at first run

**Mitigation:**
- Already implemented in stage.tsx
- Show clear explanation
- Allow retry without app restart

---

## SUCCESS CRITERIA FOR PHASES 2-4

**Phase 2 Complete When:**
- [ ] react-native-vision-camera integrated
- [ ] Camera renders on Android device
- [ ] Camera permission request works
- [ ] Camera can be toggled front/back
- [ ] No crashes when denied/granting permission

**Phase 3 Complete When:**
- [ ] MediaPipe HandLandmarker loads successfully
- [ ] Hand landmarks extracted from camera feed
- [ ] Skeleton overlay shows on device (same as web)
- [ ] Frame rate ≥ 20 FPS (target 30 FPS)
- [ ] Hand detection works from 30cm-100cm distance
- [ ] Coordinates match web version (verified by side-by-side test)

**Phase 4 Complete When:**
- [ ] Static alphabet recognition works end-to-end
- [ ] Temporal sign recognition works end-to-end
- [ ] All 6 supported signs recognized with >80% accuracy
- [ ] No network calls detected during inference
- [ ] Memory usage stable over 10-minute session
- [ ] Thermal behavior acceptable (no excessive heating)

---

## TIMELINE ESTIMATE

| Phase | Task | Effort | Notes |
|---|---|---|---|
| 2a | Add react-native-vision-camera | 2 days | Configuration, build setup |
| 2b | Native camera component | 3 days | Permission handling, lifecycle |
| 3a | MediaPipe integration | 2 days | Model loading, frame processing |
| 3b | AndroidNativeRecognizer | 3 days | Frame processor loop, testing |
| 4 | Inference validation | 1 day | Network audit, performance check |
| Testing | Device smoke test | 2 days | Emulator + real device if available |
| **TOTAL** | | **2-3 weeks** | Includes debugging & iteration |

---

## NEXT STEPS

1. ✓ Phase 1 Complete: Platform audit documented
2. **→ PHASE 2 START**: Begin implementation
   - Add react-native-vision-camera to dependencies
   - Update app.json
   - Create native-camera.tsx component
3. Continue phases sequentially with testing between each

---

## RELATED DOCUMENTATION

- [Expo documentation on native modules](https://docs.expo.dev/versions/v57.0.0/)
- [react-native-vision-camera docs](https://react-native-vision-camera.com/)
- [MediaPipe Tasks Vision API](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker)
