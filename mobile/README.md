# ESLT — mobile app

Expo 57 / React Native 0.86. A sign language translator and course, with all recognition running on-device.

## What runs where

| | Status |
|---|---|
| **Android** | Full pipeline. MediaPipe hand tracking via a local native module. |
| **Web** | Full pipeline. MediaPipe Hands loaded from CDN. |
| **iOS** | Camera path not implemented. `createRecognizer` throws a stated reason. |

## Running it

Expo Go will not work — the app has custom native code.

```bash
npm install
cd android && ./gradlew :app:assembleDebug     # the shipping APK
npm run web                                    # browser, no native build needed
```

The APK lands at `android/app/build/outputs/apk/debug/app-debug.apk` and carries its
own JavaScript bundle, so it needs no development server.

**The release variant does not build on this machine.**
`:react-native-vision-camera:buildCMakeRelWithDebInfo` fails every time with
`ninja: error: manifest 'build.ninja' still dirty after 100 tries`. Ruled out: path
length (built through a short junction), OneDrive touching files mid-build (built with
sync stopped), parallel execution (`--no-parallel --max-workers=1` removes the repeated
CMake reconfigure from the log but not the failure), the worklets-core prefab patch
(both with its forced staleness removed and with the file neutralised), and cache
state. `ninja -d explain` points at a phony edge for
`react-native-worklets-coreConfig.cmake` under the RelWithDebInfo prefab tree. The
Debug native build is unaffected, so `debuggableVariants = []` in
`plugins/with-eslt-android.js` makes the debug variant self-contained and that is what
ships. The APK is therefore marked debuggable: identical to install and use, but a
store would reject it, so fixing the CMake convergence is the work before publishing.

```bash
npm test                      # 225 headless tests, no device needed
npm run typecheck
```

## The recognition pipeline

```
VisionCamera frame (RGBA)              [native camera thread]
  └─ modules/hand-landmarks            MediaPipe HandLandmarker, Kotlin
       → 21 landmarks + handedness + buffer-mirror flag
  └─ src/vision/native-camera.ts       worklet → JS, throttled to 12fps
  └─ canonicalize()                    mirror rule, then normalise  [landmarks.ts]
       ├─ classifyLandmarks()          63 → 28 letters              [classifier.ts]
       │    └─ LetterGate              confidence + agreement       [letter-gate.ts]
       └─ MotionTracker                buffers a movement burst     [motion-tracker.ts]
            └─ classifyTemporalSequence  32×126 → 6 words           [temporal-classifier.ts]
                 └─ TemporalGate       proposes, never commits      [temporal-gate.ts]
  └─ RecognitionSession                text, words, utterances      [session.ts]
```

Everything below the camera is plain TypeScript with no React in it, which is why the
whole loop is testable headlessly. `MockRecognizer` replays a script in place of a camera.

## Things that break silently if you change them

**The chirality rule.** `shouldFlipX` is `bufferIsMirrored XOR (handedness === 'left')`.
Two things mirror a hand — a mirrored preview buffer, and a left hand being the mirror of
a right one — and they cancel. Get it wrong and the model returns confident, consistently
wrong letters. Never infer handedness from screen position; use the detector's own label.

**The camera's pixel format.** The native plugin builds an ARGB bitmap from plane 0, so the
`<Camera>` must be `pixelFormat="rgb"`. On the YUV default the detector gets a luminance
plane and tracks nothing, with no error.

**Row stride.** CameraX RGBA rows can carry padding. Copying straight into a width-sized
bitmap shears the image diagonally, which looks like a tracking bug, not a stride bug.

**Native code lives in `modules/`, never in `android/`.** `android/` and `ios/` are
generated and gitignored — `expo prebuild --clean` deletes anything hand-edited there.
Gradle properties that `expo-build-properties` has no option for go in
`plugins/with-eslt-android.js`.

**R8 and MediaPipe.** MediaPipe resolves protobuf fields reflectively. Minified release
builds fail once, at runtime, with `Field platform_ for zf0 not found`. The keeps are in
`app.json` under `extraProguardRules`.

## Engineering notes on accuracy

These numbers belong in the repository, not in the interface. The product does not
discuss its own limits with the people using it.

- The reader recognises handshapes and six movement signs. Grammar, facial expression
  and body movement carry meaning and none of them is read.
- Training data is American sign vocabulary. Amharic and Afaan Oromo are output
  languages, not input ones.
- **93.2%** on handshapes is one signer in one room, measured on a contiguous held-out
  split. Accuracy for a different person in different light is lower and unmeasured.
  `N`, `R` and `M` are the weakest classes.
- The six movement signs score **81.0%** across seven held-out signers, up from 78.8%.
  `ml/train_words_augmented.py` retrains them with geometric and temporal augmentation
  and refuses to claim an improvement it did not measure; `ml/export_temporal_weights.py`
  folds batch norm into the convolutions and writes the weights the app runs. They are
  always offered for a tap and never entered on their own.
- Adding words needs the rest of the corpus. Only six of its 250 signs are on this
  machine (548 of 94,477 recordings); the rest is a Kaggle download away.
- The preset phrases have not been checked by a native speaker. `Phrase.verified`
  carries that with the data.
- Reading pace is a product setting, not a constant: `GATE_SPEEDS` in
  `src/vision/letter-gate.ts` holds the three named speeds, and the mock script paces
  itself from whichever is the default so tests cannot silently drift out of range.
