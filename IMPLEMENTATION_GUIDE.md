# PHASE 2-4 IMPLEMENTATION: TECHNICAL DETAILS & NEXT STEPS

**Status**: ARCHITECTURE DEFINED, PARTIAL IMPLEMENTATION  
**Date**: 2026-08-29

---

## WHAT HAS BEEN COMPLETED

### ✓ Dependencies Added (package.json)
- `@mediapipe/tasks-vision` (1.0.1) - Official Google ML model library
- `react-native-worklets-core` (1.3.3) - Performance optimization support

### ✓ Architecture Created (src/vision/)
- `android-native-recognizer.ts` - Full MediaPipe integration class
  - `AndroidNativeRecognizer` - Android hand tracking implementation
  - `iOSNativeRecognizer` - iOS hand tracking implementation
  - `initializeMediaPipe()` - Model initialization function
  - `processFrame()` - Frame processing pipeline
  - Conversion utilities for landmark format matching

- `recognizer.ts` - Updated platform routing
  - `createRecognizer()` now selects correct implementation by `Platform.OS`
  - Android → AndroidNativeRecognizer
  - iOS → iOSNativeRecognizer
  - Web → MediaPipeWebRecognizer

- `native-camera.ts` - Camera integration layer
  - `useCameraFrameCapture()` - Hook for frame delivery
  - `CameraState` enum - UI state machine
  - `supportsNativeHandTracking()` - Platform capability check

### ✓ Logic Architecture
```
expo-camera CameraView
        ↓ (renders native camera)
  [Platform Native Camera]
        ↓ (frames available)
  Frame Processor / Capture Loop
        ↓
  AndroidNativeRecognizer.processFrame()
        ↓
  MediaPipe HandLandmarker (WASM)
        ↓ (21 landmarks extracted)
  normalizeHand() → classifyLandmarks()
        ↓
  Prediction { hand: HandObservation | null }
        ↓
  React listeners → UI updates
```

---

## CRITICAL TECHNICAL CONSTRAINT: MANAGED EXPO WORKFLOW

The current setup is **Expo managed workflow** (v57). This has both benefits and limitations:

### Benefits
✅ Easy to build and run: `npm run android`  
✅ Built-in support for many libraries via plugins  
✅ No native code compilation needed (usually)  
✅ Simplified build process  

### Limitations
❌ **Cannot directly access camera frames in JavaScript loop**  
❌ **No frame processor APIs available** (unlike bare workflow)  
❌ **MediaPipe Tasks Vision runs on JavaScript thread only**  
❌ **Real-time performance may be compromised** (frames queued, delayed)

---

## THE FRAME DELIVERY PROBLEM

### Why It Matters
The `processFrame()` method exists and is ready, but nothing is currently **calling it**.

The camera renders (expo-camera CameraView works), but there's no bridge to:
1. Capture frames from the camera
2. Pass them to JavaScript
3. Feed them to MediaPipe Tasks Vision

### Current Solutions in Managed Workflow

**Option 1: React Native Worklets (Current Plan)**
- Use `react-native-worklets-core` to run frame processing in background thread
- Frame capture via periodic polling (not ideal, but works)
- Expected performance: 15-20 FPS
- No additional native code needed

**Option 2: Migrate to Bare Workflow**
- Add `react-native-vision-camera` (requires compilation)
- True frame processor with JSI worklets
- Expected performance: 30+ FPS
- Requires native build setup

**Option 3: Use Existing React Native Bridges**
- Custom native module (requires Kotlin for Android)
- Full control over frame capture
- Highest performance but most complex

### Recommended Path Forward

**SHORT TERM (This Phase): Option 1**
- Continue with managed workflow
- Implement periodic frame capture using worklets
- Real-world testing will show if 15-20 FPS is acceptable
- No native code to write

**MEDIUM TERM (If Performance Needed): Option 2**
- Migrate to bare workflow
- Add react-native-vision-camera
- True frame processor (30+ FPS possible)
- More robust implementation

---

## HOW THE ARCHITECTURE HANDLES MODELS

### Static Alphabet Model
- Location: `src/vision/model-weights.generated.ts`
- Size: ~190 KB
- Format: Embedded JSON (pre-computed weights)
- Runtime: Pure TypeScript forward pass
- Performance: <0.2ms per inference
- Bundled in: APK/IPA (included in app bundle)

### Temporal Sequence Model
- Location: `src/vision/temporal-weights.generated.ts`
- Size: ~90 KB
- Format: Embedded JSON
- Runtime: Pure TypeScript forward pass
- Bundled in: APK/IPA (included in app bundle)

### MediaPipe Hand Landmarker Model
- Location: CDN (Google's servers) during init
- URL: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker.task`
- Size: ~4 MB
- Format: MediaPipe task format (WASM + model data)
- Runtime: WASM (compiled to machine code)
- Bundling: Downloaded at app startup (not in APK)
- Cache: Held in memory after first load

**IMPORTANT**: The MediaPipe model is downloaded at runtime from Google's CDN. This is necessary because:
- Can't be embedded (too large: 4 MB)
- Not standard format for easy bundling
- WASM needs specific initialization

This download happens when the user first taps "Start Translating" and waits for hand tracking to initialize.

**Offline behavior**: If network is unavailable, hand tracking will fail to initialize.

---

## COORDINATE SYSTEMS & MIRRORING

Critical for accurate hand landmark mapping:

### Front Camera (Default)
```
Camera POV: User looking at phone
Landmarks from MediaPipe: From camera perspective
Required transformation: Mirror x-coordinate

user's left hand → appears on RIGHT side of camera → x > 0.5
user's right hand → appears on LEFT side of camera → x < 0.5

After mirror:
user's left hand → x < 0.5 (correct)
user's right hand → x > 0.5 (correct)
```

Implementation in `android-native-recognizer.ts`:
```typescript
if (this.facing === 'front') {
  displayLandmarks = detectedLandmarks.map((lm: any) => ({
    ...lm,
    x: 1 - lm.x, // Mirror horizontally
  }));
}
```

### Back Camera (Rear)
```
Camera POV: User pointing camera away
Landmarks: Already correct perspective
Required transformation: None

Use landmarks as-is
```

### Y-Coordinate (Vertical)
```
Both cameras: y=0 (top), y=1 (bottom)
No transformation needed
```

### Z-Coordinate (Depth)
```
Camera: 0 (close), increases with distance
Not used for classification (only x, y)
Included for skeleton overlay visualization
```

---

## TESTING STRATEGY

### Unit Tests (No Device Required)

**File**: `src/vision/android-native-recognizer.test.ts`

Tests to implement:
1. ✓ Model initialization succeeds
2. ✓ Frame processing doesn't crash on null input
3. ✓ Landmarks conversion (21 × 3 = 63)
4. ✓ Coordinate mirroring (front camera)
5. ✓ Motion tracking integration
6. ✓ Temporal classification when motion detected
7. ✓ Recognizer lifecycle (start/stop)
8. ✓ Listener registration/unregistration

### Integration Tests (Emulator/Device Required)

**Pre-requisite**: Build and run APK

**Smoke Test** (5 minutes)
1. App launches without crash
2. Navigate to Translate screen
3. Tap "Start Translating"
4. Permission dialog appears
5. Grant camera permission
6. Camera view shows live video
7. Hand appears in frame
8. Skeleton overlay appears (landmarks drawn)
9. No crash when hand moves
10. No crash when hand leaves frame

**Functional Test** (15 minutes)
1. Perform letter 'A' → Result shows 'A' with confidence
2. Perform letter 'Z' → Result shows 'Z'
3. Perform sign "HELLO" (temporal) → Result recognized
4. Perform letter 'A' again → Still works (no memory issue)
5. Switch to back camera → Works without crash
6. Switch back to front → Works
7. Stop/restart camera → Works

**Robustness Test** (10 minutes)
1. Rapidly open/close translator → No crash
2. Background app during recording → No crash on resume
3. Deny permission → Shows error gracefully
4. Grant after denying → Camera works
5. Hold hand in extreme positions (edges) → No crash
6. Very fast hand movements → Handled correctly

**Performance Test** (Measured)
- FPS: Count frames with detected hand over 30 seconds
- Target: ≥15 FPS
- Latency: Time from hand in view to result showing
- Memory: Monitor heap size over 5-minute session
- Thermal: Check device temperature after 10-minute session

### Network Test (Offline Verification)

**Setup**:
1. Build APK
2. Install on device
3. Disable network (airplane mode or disconnect WiFi)
4. Restart app
5. Open Translate

**Expected**:
- If run before (model cached): Recognizes signs normally
- If first time (model not cached): Shows error "Failed to initialize hand tracking"

**Verification**: Hand tracking fails gracefully, no crash

---

## BUILD CONFIGURATION NEEDED

### app.json Updates

Current: Minimal configuration  
Needed:

```json
{
  "expo": {
    "plugins": [
      "expo-router",
      [
        "expo-camera",
        {
          "cameraPermission": "HandSign uses your device camera for real-time, on-device sign recognition."
        }
      ],
      [
        "expo-build-properties",
        {
          "android": {
            "minSdkVersion": 24,
            "compileSdkVersion": 35,
            "targetSdkVersion": 35,
            "enableProguardInReleaseBuilds": true
          },
          "ios": {
            "enableProguardInReleaseBuilds": true
          }
        }
      ]
    ]
  }
}
```

**Key settings**:
- `minSdkVersion: 24` - Minimum Android version (already set)
- `compileSdkVersion: 35` - Latest Android SDK
- `targetSdkVersion: 35` - Target latest Android version
- Proguard enabled for release builds (code obfuscation + optimization)

### eas.json (If Using EAS Build)

```json
{
  "cli": {
    "version": ">= 3.0.0"
  },
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      }
    },
    "preview2": {
      "android": {
        "buildType": "app-bundle"
      }
    },
    "preview3": {
      "developmentClient": true
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
```

---

## WHAT STILL NEEDS TO BE DONE

### Phase 2c: Frame Processor Connection (1-2 weeks)
- [ ] Implement actual frame capture from expo-camera CameraView
- [ ] Connect to `processFrame()` method
- [ ] Test frame rate achieved
- [ ] Handle frame drops gracefully
- [ ] Performance profiling

### Phase 3: Hand Tracking Validation (3-5 days)
- [ ] Unit tests pass
- [ ] Integration tests pass on Android emulator
- [ ] Landmark accuracy verified
- [ ] Coordinate mirroring verified
- [ ] Motion tracking working

### Phase 4: Model Inference Validation (1-2 days)
- [ ] Static model works end-to-end
- [ ] Temporal model works with motion
- [ ] Offline test (network disabled)
- [ ] All 26 static letters recognized
- [ ] All 6 temporal signs recognized

### Phase 5: APK Build & Release (1-2 weeks)
- [ ] Production APK builds successfully
- [ ] APK installs on device
- [ ] App runs without crashes
- [ ] Camera works
- [ ] Recognition works
- [ ] TTS works
- [ ] History works
- [ ] Debug APK for development
- [ ] Release APK with proguard

### Phase 6: Real Device Testing (1 week)
- [ ] Test on Android device (if available)
- [ ] Verify all capabilities
- [ ] Performance benchmarks
- [ ] Offline behavior
- [ ] Edge cases (permissions, network, crashes)

---

## KNOWN ISSUES & WORKAROUNDS

### Issue 1: MediaPipe Model Download on Startup
**Problem**: 4 MB download required on first run  
**Impact**: Slow first time (30-60 seconds depending on connection)  
**Workaround**: Show loading screen with progress indicator  
**Solution**: Cache model in device storage after first download

### Issue 2: Frame Rate Limitations
**Problem**: JavaScript thread can't keep up with 30 FPS camera in managed workflow  
**Impact**: Actual performance ~15-20 FPS expected  
**Workaround**: Drop frames if necessary (don't queue)  
**Solution**: Migrate to bare workflow + vision-camera for true frame processor

### Issue 3: WASM Memory Usage
**Problem**: WASM runtime uses significant memory  
**Impact**: ~50-100 MB additional memory while hand tracking active  
**Workaround**: Monitor and test on device  
**Solution**: Use memory-efficient model variant if available

### Issue 4: Coordinate System Complexity
**Problem**: Camera orientation, mirroring, and MediaPipe conventions differ  
**Impact**: Easy to invert landmarks (x→1-x) or get wrong axis  
**Workaround**: Extensive testing with visual overlays  
**Solution**: Validate against web version with side-by-side comparison

---

## OFFLINE CAPABILITY VERIFICATION

### Current Claim
"100% on-device execution"

### Actual Status
**Before Model Cache**: NOT VERIFIED OFFLINE
- First run requires 4 MB download from Google CDN
- If network unavailable, hand tracking will not initialize

**After Model Cache**: POTENTIALLY VERIFIED OFFLINE
- All subsequent runs should work without network
- Classification runs entirely on device
- TTS runs on device (if using local synthesis)

### Test Plan
```
Test 1: Initial run with network
  1. Connect to network
  2. Open HandSign
  3. Translate a sign
  4. Verify it works

Test 2: Offline on second run
  1. Disable network
  2. Reopen HandSign (model cached from Test 1)
  3. Translate a sign
  4. Should work without network

Test 3: Offline on first run
  1. Disable network
  2. Fresh app install (no cache)
  3. Open HandSign
  4. Try to translate a sign
  5. Should fail gracefully with error message
  6. Error: "Hand tracking model not available. Try connecting to network."
```

---

## SUCCESS CRITERIA FOR COMPLETION

### Phase 2: Complete When
- [ ] Package.json updated with dependencies
- [ ] AndroidNativeRecognizer compiles without errors
- [ ] createRecognizer() routes to native on Android/iOS
- [ ] Stage component renders without errors
- [ ] Build fails only on frame processor connection (expected)

### Phase 3: Complete When
- [ ] Frame processor connected to recognizer
- [ ] Hand landmarks extracted on Android emulator
- [ ] Skeleton overlay appears in real-time
- [ ] Accuracy ≥80% on test letters

### Phase 4: Complete When
- [ ] Static model works end-to-end
- [ ] Temporal model works with motion
- [ ] All 26 letters recognized
- [ ] All 6 signs recognized
- [ ] Offline behavior verified

---

## NEXT IMMEDIATE STEPS

1. **Now (Done)**: ✓ Architecture and dependencies configured
2. **Next (20% complete)**: Implement frame processor bridge
3. **Then**: Integration testing on Android emulator
4. **Then**: Real device testing if available
5. **Then**: Performance optimization
6. **Finally**: APK build and release

---

## REFERENCE DOCUMENTATION

- [MediaPipe Tasks Vision API](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker)
- [Expo v57 Documentation](https://docs.expo.dev/versions/v57.0.0/)
- [expo-camera API Reference](https://docs.expo.dev/versions/v57.0.0/sdk/camera/)
- [React Native Worklets](https://github.com/margelo/react-native-worklets-core)
