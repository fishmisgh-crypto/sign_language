# AUDIT — Repository state as of 2026-08-26

Written before any code changed. Every claim was verified against the working tree or git
history; paths and line numbers are cited so each can be re-checked.

---

## 0. The headline

The repository contains **three separate implementations of the same product idea**, built in
sequence over five days. Each rewrite discarded the previous one's best asset. None of the three
is shippable, but between them they hold every piece a shippable app needs.

| | `app/` (Flutter) | `web/` | `eslt/` (Kotlin/Compose) |
|---|---|---|---|
| Last source edit | Aug 23 22:51 | Aug 24 15:50 | **Aug 26 22:24** |
| Size | 4,401 Dart + 6,377 test | ~2,000 JS | 712 Kotlin + 173 test |
| Recognition | whole-word, 40 labels | whole-word, 6 labels | **fingerspelling, 29 classes** |
| Actually runs? | **No — mock only** | Yes | Yes |
| Amharic | Yes + bundled font | Yes + transliteration | **No** |
| Design system | **Yes, 578-line spec** | Yes | Partial |
| Screens | 11 (all shells) | 1 | **1** |
| Build status | see §11 | — | `BUILD SUCCESSFUL`, tests pass |

A note on the brief that prompted this audit: it assumed an **Expo / React Native / Expo Router**
project. No such project exists here. All Expo-specific guidance was inapplicable.

---

## 1. What already works

- **`eslt/` recognition, end to end.** CameraX → center-cropped square → `asl_alphabet.tflite`
  (29 classes) → `LetterGate` debounce → text → Android TTS. `eslt/build_out.log` ends
  `BUILD SUCCESSFUL in 3m 15s`; unit tests pass.
- **The `eslt` ML layer is genuinely well-reasoned.** `LetterGate.kt` documents why its three
  rules are "the difference between usable and unusable". `Preprocess.kt` records a real
  post-mortem: applying ImageNet mean/std against a model with normalization baked into the
  graph "does not crash. It silently halves accuracy and looks like a bad model."
- **The Flutter design layer.** `app/lib/design/` plus `docs/design_system.md` — 578 lines with
  competitive research, WCAG contrast ratios computed rather than guessed, and a 72sp display
  size *derived* from visual-angle arithmetic at 600 mm arm's length rather than picked by eye.
- **Ethiopic typography.** `NotoSansEthiopic-VF.ttf` bundled; `DisplayWordBlock` measures both
  scripts with a `TextPainter`, forces a shared strut so mixed-script lines cannot jump, and
  never ellipsizes the recognized word.
- **The Flutter test suite.** 12 files, 6,377 lines, ~1.45:1 test-to-source.
- **The Android build configuration.** Every toolchain landmine on this machine is already
  worked around and documented in place: JVM 17 forced, `compileSdk = 37` for
  `permission_handler_android`, debug-symbol stripping skipped because the local NDK is broken.
- **`web/` engineering rigour.** Feature parity to `0.00e+0` and inference parity to `1.8e-7`
  against the Python model, 14 gate assertions, WCAG contrast checks.

## 2. What partially works

- **`eslt` accuracy is unproven.** `eslt/model_build/train_report.json` reports
  `"val_accuracy": 1.0` — not credible. The Kaggle ASL Alphabet corpus has near-duplicate images
  within each class, so a random split leaks between train and validation.
- **The `eslt` train/serve gap.** The model was trained on tight close-ups of hands filling the
  frame. `eslt/app/src/main/java/com/eslt/camera/FrameConverter.kt:47` feeds it a center square
  of the **whole scene**. At arm's length the hand is a small fraction of that square. This is
  the most likely reason recognition feels unreliable.
- **`web/`** works but only ever reached 6 classes.

## 3. What is broken

### 3.1 The Flutter app is a shell with nothing wired

`CameraService`, `MediaPipeLandmarkerService`, `InferenceService`, `RecognitionGate` and
`TtsService` have **zero references from `lib/`** outside their own files. There is no
composition root. The app has never opened a camera and has never spoken a word.

- **The camera never renders.** No `CameraPreview` exists in `lib/`.
  `app/lib/widgets/camera_preview_frame.dart:27` falls back to `_PreviewPlaceholder` — a grey
  rectangle captioned "Camera preview", horizontally mirrored, so even the caption reads
  backwards.
- **The shipped app fabricates results.** Both recognition screens default to
  `MockRecognitionService` (`self_view_screen.dart:43-44`, `bystander_view_screen.dart:39-40`),
  a `Timer.periodic(900ms)` walking a 22-step script on loop. With no hands and no camera the
  user watches it announce "water / ውሃ", then "hungry / ራበኝ", then a fake permission denial,
  then the literal string `'Could not load assets/models/asl_model.tflite.'` — forever.
- **Two latent bugs in `InferenceService`**, the one service with no test file.
  `inference_service.dart:19` loads `assets/models/asl_model.tflite`; the real file is
  `model.tflite`. `inference_service.dart:69` asserts `[1,32,kFeaturesPerFrame]` — but
  `hand_landmarks.dart:9` defines that as **126** (hands only) while the contract and exporter
  use **153** (hands + pose, `landmark_service.dart:19`). It reaches for the hands-only constant
  where the contract wants hands+pose.
- **Dead controls.** "Speak anyway" is permanently greyed because `routes.dart:37-38` constructs
  `const SelfViewScreen()` with no `onSpeak`. All three Settings controls write to a local
  `_Prefs` object nothing reads or persists. "Ask again" never renders (`routes.dart:35` always
  passes null). `ErrorScreen` is unreachable from any in-app navigation.
- **The copy contradicts the plan.** `settings_screen.dart:128-129` currently ships
  *"Recognizes isolated words only — not sentences, grammar, or fingerspelling."*

### 3.2 There is no shipping model

`docs/model_report.md` opens with `**Status: NO SHIPPING MODEL EXISTS YET.**`

| Model | Classes | Accuracy | Status |
|---|---|---|---|
| `app/assets/models/model.tflite` (bundled) | 40 | **30.0%** | 2-epoch smoke test; 34 of 40 classes had **zero** training data |
| `ml/artifacts_interim/model_interim.keras` | 6 | **68.9% ± 4.1%** | Real measurement, 3-fold leave-participants-out. Gate is 85% — **not met**. Never exported to TFLite |
| `eslt/.../asl_alphabet.tflite` (bundled) | 29 | `1.0` reported | Leaked split; true accuracy unknown |

`docs/model_report_smoketest.md` §5 measures that with the bundled 40-class model, **0.0% of
validation windows clear the 0.70 HIGH gate and 100% fall below the 0.45 LOW gate** — wired to
the app's own gating rules it would display nothing, ever. 34 of 40 locked words have no
training sequences on disk; the fetcher is blocked on Kaggle credentials. The project's own
conclusion: *"the bottleneck is data, not algorithm."*

Also: `asl_alphabet_train/` on this machine contains **only class `A`, 146 images**. Retraining
locally is not currently possible from that directory.

### 3.3 `eslt` was gutted mid-flight

Its nested git repo has one commit and **28 deleted files under `com.example`** — a cut from
~6,014 Kotlin lines to 1,374. Deleted: Learn, Dictionary, Phrase Deck, Emergency Card, History,
Speech-to-Sign, letter correction, Help, the Room database, haptics and torch managers.

Scar tissue still in the tree:

- `eslt/app/src/main/res/values/strings.xml` declares `nav_learn`, `nav_dictionary`,
  `emergency_default_text`, `no_saved_conversations` — for screens that no longer exist.
- `TranslateViewModel.correct()` is called by nothing.
- 29 generated handshape illustrations (`sign_*.png`, 6.6 MB) are referenced **nowhere**
  (`grep -rn "R\.drawable|painterResource"` returns zero hits). They were generated *today*.
- Five declared dependency stacks are unused: Room, Retrofit, Moshi, OkHttp, Firebase AI.
- Every user-facing string is hardcoded in Kotlin, so `strings.xml` is dead and there is no
  localization path — in an app named *Ethiopian* Sign Language Translator.

### 3.4 Layout defects in the current `eslt` UI

Measured against the connected device: **720×1604 @ 360dpi = 320dp × 646dp logical** — the
smallest realistic modern phone.

- **No safe-area handling at all.** `MainActivity.kt:22` calls `enableEdgeToEdge()`, but
  `TranslateScreen.kt` has no `Scaffold`, no `safeDrawingPadding()`, no `WindowInsets`. The
  status pill sits under the status bar; the bottom controls sit under the gesture nav bar.
- **The readout clips.** `Ramp.translation` is **108sp** with `maxLines = 2`. At 320dp with
  16dp padding, roughly 4–5 characters fit per line — the spelled buffer clips after about nine
  characters. Meanwhile `Ramp.phrase` (44sp) and `Ramp.letter` (180sp) are defined and never
  used.
- **Control rows do not align.** Row 1 mixes `Modifier.weight(1f)` with intrinsic width; row 2
  uses neither. The rows therefore have unrelated widths — this is the visible misalignment.
- **No hierarchy.** All four controls are identical outlined pills. "Speak" (the payoff) looks
  exactly like "Clear" (destructive).
- **The flip animation mirrors the text.** `rotationY = 180f` on the readout column shows the
  back face of the plane, so the phrase renders mirror-image and unreadable.
- **No orientation lock** in the manifest, and no landscape layout.
- **Uncertainty is computed and then discarded.** `Letter.unsure` is tracked per letter, then
  `TranslateState.phrase` joins the characters into a plain string, throwing the flag away.

## 4. What should be preserved

The design layer (`app/lib/design/`), `DisplayWordBlock`'s measurement and strut machinery,
`ListeningIndicator` (its determinate `progress` ring maps onto "letter settling"),
`FramingHint`, `ScrimBox`, `StatusChip`, `MessageLayout`, the permission screens, the
`RecognitionService` interface, the `ConfidenceLevel` model, ten of twelve test files, the
Android build configuration, `NotoSansEthiopic-VF.ttf`, and the 40 curated Amharic translations.

From `eslt`: `asl_alphabet.tflite`, the `LetterGate` logic, the 29 handshape illustrations, and
the preset phrase content recoverable from git history.

**Correction to a first impression:** `landmark_service.dart` looks disposable but is
**load-bearing** — seven files import `CameraFacing`, `LandmarkFrame` and `FrameLandmarks` from
it. It needs surgery (pose removal), not deletion.

## 5. What should be deleted

`app/assets/models/model.tflite` (the discredited 30% model), `pose_landmarker_lite.task`
(5.78 MB; pose is unused for fingerspelling), `labels.lock.json` (shipped in the APK for no
runtime purpose), `lib/services/inference_service.dart`, `lib/services/landmark_normalizer.dart`,
`lib/services/recognition_gate.dart`, the pose branch throughout, and `docs/golden_vector.json`.
`MockRecognitionService` survives — but as a test-only injection, never a production default.
Net: about −7.4 MB.

## 6. What should be redesigned

The entire navigation shell. Home is a settings menu — two cards and three rows, all grey, all
with `chevron_right`, with zero demonstration of output. The camera should be the front door.

## 7. Bad architectural decisions

1. **No composition root.** The root cause of everything in §3.1: services were built and tested
   in isolation, and nothing ever assembled them. The mock filled the gap and then shipped.
2. **The mock as production default.** A demo script wired in as the default implementation is
   how fabricated translations reached the screen.
3. **Vocabulary locked before data existed.** 40 labels frozen into `labels.json` and a 40-class
   model exported when only 6 classes had any training data.
4. **`labels.json` serves two unrelated jobs** — the model's positional index map
   (`inference_service.dart:20`) *and* the user-facing word list (`vocabulary_source.dart:47`).
   They coincided by accident, and they must be split.
5. **Three rewrites, no migration.** Each generation restarted rather than porting, so Amharic,
   the design system, and the working recognizer now live in three different projects.
6. **`eslt` scaffolded from a template that was never cleaned up** — its theme is still
   `Theme.MyApplication`.

## 8. Unnecessary dependencies

`eslt`: Room, Retrofit, Moshi, OkHttp, Firebase AI, Firebase AppCheck,
`material-icons-extended` — declared, unused by the 17 remaining source files.
`app/`: `tflite_flutter` remains needed, but the pose landmarker asset and its whole code path
do not.

## 9. Missing functionality

Against `eslt/metadata.json`'s own description — *"Two-way sign language translator and learning
app"* — the current build delivers none of the three claims: it is one-way, has no learning
features, and outputs English only. Missing everywhere: safe-area handling, a spelled-buffer
model, letter correction, phrase shortcuts, and any Oromo support.

## 10. Why the current UI does not communicate the product

1. **The camera — the entire premise — is never on screen** in the Flutter app.
2. **The hero area of the hero screen is a sentence apologizing for being empty:**
   *"The signed word will appear here, large."* shipped as UI
   (`bystander_view_screen.dart:199-211`).
3. **Home reads as iOS Settings.** No sample word, no Amharic glyph, no camera thumbnail. The
   most compelling asset in the product — 40 English↔Amharic pairs in a well-set Ethiopic face —
   is buried three taps deep.
4. **The product is introduced by its limitations.** Five consecutive screens say what the app
   cannot do before one screen shows what it can.
5. **Visual monotony.** Nine of eleven screens are the same vertical stack of translucent grey
   cards. No imagery, no hand diagrams — in an app about hand shapes.
6. **Weak hierarchy.** The primary action and a tertiary list row differ by a 48px icon tile.
7. **Controls that do nothing** — greyed "Speak anyway", inert Settings, absent "Ask again".
8. **In `eslt`, the app never tells the user how to frame their hand.** The preview is
   full-bleed while the model sees only the center square, so what the user sees is not what the
   model gets — and the prompt just says "Sign now."

## 11. The finding that changes the rebuild

The Flutter app mirrors the pixel buffer before MediaPipe sees it:
`landmark_service.dart:95` sets `kMirrorInputForMediaPipe = true`, and
`YuvRgbaConverter.kt:41` flips the source column (`val mx = if (mirror) dstWidth - 1 - dx else dx`).

`eslt`'s `FrameConverter.kt:14-20` states the opposite convention in a load-bearing comment: the
pixels handed to the model are deliberately **not** mirrored, because the training photos were
upright and unmirrored — mirroring "would show the model a left hand where it learned a right
one."

So cropping naively out of the Flutter plugin's existing buffer would feed the classifier a
chirally flipped hand and make accuracy *worse*. Handled explicitly, it becomes an advantage:
because MediaPipe also reports handedness, the crop can be normalized so the model always sees
a right hand in an unmirrored frame —

```
flipHorizontally = bufferIsMirrored XOR (handedness == LEFT)
```

which makes left-handed signers work at right-handed accuracy. `eslt` could never do this,
because it had no handedness signal.
