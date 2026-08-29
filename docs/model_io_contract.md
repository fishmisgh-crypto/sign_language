# Model I/O Contract

**Status:** **v4 — active.** Everything below v4 is SUPERSEDED and kept only for provenance.
Jump to §0 for what is binding.
**Owner:** Orchestrator. Binding on Sub-Agent 1 (ML) and Sub-Agent 2 (Flutter).
**Rule:** Neither sub-agent may change this file unilaterally. Any change is escalated,
because a silent divergence here produces a model that appears to work and returns garbage.

---

## 0. v4 — the binding contract (2026-08-28)

The recogniser moved from **pixels back to geometry**, which is the shape `web/` used all
along.

| | v3 (image, superseded) | **v4 (binding)** |
|---|---|---|
| Input | `float32 [1,224,224,3]` raw RGB | **`float32 [1,63]`** — 21 landmarks x (x,y,z) |
| Output | `[1,29]` softmax | **`[1,28]`** softmax |
| Classes | A–Z, `del`, `nothing`, `space` | **A–Z, `del`, `space`** |
| Preprocessing | none (baked into the graph) | **§3 normalisation, in the app** |
| Size | 17.4 MB | **234 KB** |
| Measured accuracy | 1.0 (leaked random split) | **0.932** (contiguous split) |

**Normalisation is back, and it is implemented twice on purpose** — `ml/features.py::normalize_hand`
produces the training features and `app/lib/services/hand_normalizer.dart` produces the
inference features. They are required to agree, and `test/hand_normalizer_test.dart` pins the
three rules: translate by the wrist, scale by the farthest landmark, keep z.

**`nothing` is deliberately absent.** A landmark model cannot represent it: no hand means no
landmarks, so the class has no features. Measured, not assumed — extraction detects a hand in
0% of the `nothing` images. "No hand in view" is a structural state, handled by the absence of
a detection rather than by a class the network has to name.

**Why the change.** The image model memorised a room. Landmarks discard skin tone, lighting,
background, sleeve and sensor by construction, keeping only the geometry that carries the
meaning. See `docs/model_report_landmarks.md` for the measured per-class recall, including the
three letters (M, N, R) that are genuinely weak and are flagged as such in the app.

**Accuracy caveat.** 0.932 measures generalisation across *time*, not across *people* — the
corpus is one signer in one room. Real-world accuracy is still unmeasured.

---

## 0b. v3 — image classifier (SUPERSEDED 2026-08-28)

The product pivoted from whole-word recognition to **ASL fingerspelling** (see `docs/App.md` §1
and `AUDIT.md`). The model is now a single-frame image classifier, so the entire landmark feature
vector below no longer applies.

| | v2 (superseded) | **v3 (binding)** |
|---|---|---|
| Input | `float32 [1, 32, 153]` | **`float32 [1, 224, 224, 3]`** NHWC, RGB, **raw 0-255** |
| Output | `float32 [1, 40]` softmax | **`float32 [1, 29]`** softmax |
| Classes | 40 curated words | **A–Z, `del`, `nothing`, `space`** — Keras order, positional |
| Preprocessing | wrist-translate, max-norm scale (§3) | **none in the app** |
| Temporal | 32-frame window, ~2 s | **single frame**, debounced by `LetterGate` |

**Normalization is baked INSIDE the model graph.** EfficientNet's own rescale and normalize
layers run there, so the app passes raw 0-255 straight through. Do NOT add ImageNet mean/std: an
earlier build applied `mean=[0.485,0.456,0.406] std=[0.229,0.224,0.225]` against a model whose
real std was `[0.4785,0.4733,0.4743]`. That does not crash — it silently halves accuracy and
looks like a bad model. `test/alphabet_preprocess_test.dart` asserts the 0-255 range so the
regression fails loudly.

**The contract is machine-checkable.** Every fact above is declared in
`app/assets/models/alphabet_contract.json`, which is read both by `AlphabetClassifier` at load
and by `test/alphabet_contract_test.dart` on CI — including a sha256 of the `.tflite`. This
exists because v2's two defects (the asset renamed to `asl_model.tflite`, and `[1,32,126]`
asserted against a `[1,32,153]` contract) both survived precisely because nothing outside a
device ever checked them.

**Cropping.** The classifier is fed a padded square crop of the detected hand, not the whole
frame — the training images are close-ups, and feeding a wide scene is a train/serve mismatch
that presents as poor accuracy. Geometry lives in `HandCropper.kt` and the resulting rect is
echoed back to Dart so the preview draws exactly what was classified.

**Chirality.** `flip = bufferIsMirrored XOR (handedness == LEFT)`, normalising every crop to
"right hand, unmirrored" to match the training distribution. Pinned by `HandCropperTest.kt`.

**Accuracy is unmeasured.** `eslt/model_build/train_report.json` reports `val_accuracy: 1.0`,
which is not credible: the Kaggle ASL Alphabet corpus has near-duplicate images within each
class, so a random split leaks. Do not quote it. A participant-disjoint re-evaluation is
outstanding.

---

## 1. Feature set — v2 *(SUPERSEDED — provenance only)*

### v1 was hands-only. v2 adds pose. Here is why that changed.

**v1 reasoning (still correct, but the premise was wrong):** the training data (Kaggle
`asl-signs`) came from MediaPipe **Holistic** — 543 landmarks per frame (468 face, 33 pose,
21+21 hands). I believed the phone could only produce the two 21-point hands, so pose was
excluded. Training on features the device cannot reproduce yields a model that trains well,
exports cleanly, and fails at runtime looking like a bad model rather than a bad contract.

**What changed:** MediaPipe `tasks-vision` — the library already being integrated for hands —
also ships **PoseLandmarker**, using the same 33-point BlazePose topology that generated the
training data's pose block. Pose *is* reproducible on-device. The v1 constraint rested on a
false premise and is lifted.

**Why it matters now:** the vocabulary is expanding from 12 words toward the full 250-sign set
to support a translator-shaped UI. At 250 classes, hands-only is not enough — published
results on this exact dataset reached roughly 0.80 **using the full landmark set**, and
hands-only would do materially worse. Body location is a real linguistic cue in ASL, and the
v1 note about `hungry` vs `thirsty` (both tracing down the torso, differing by location) was
precisely this problem in miniature.

**Face is still excluded.** 468 face landmarks would dominate the feature vector, cost a third
model per frame, and carry facial-identity information we have no reason to process. ASL does
use facial grammar, but this is isolated-word recognition where it contributes little.

**Cost, stated honestly:** two vision models per frame roughly doubles per-frame inference
work. This is a real battery and latency cost on a mid-range phone, accepted deliberately in
exchange for accuracy at a large vocabulary.

---

## 2. Tensors

```
INPUT   float32   [1, 32, 153]
OUTPUT  float32   [1, N]        N = locked vocabulary size, softmax
```

### Input axes
| Axis | Size | Meaning |
|---|---|---|
| 0 | 1 | batch, always 1 on-device |
| 1 | 32 | timesteps, uniformly resampled from the capture window |
| 2 | 153 | features per frame |

### Feature layout (the 153)
```
index   0 ..  62   left hand   = 21 landmarks x 3 coords
index  63 .. 125   right hand  = 21 landmarks x 3 coords
index 126 .. 152   pose subset =  9 landmarks x 3 coords

pose subset, BlazePose indices, in THIS order:
   0 nose, 11 L-shoulder, 12 R-shoulder, 13 L-elbow, 14 R-elbow,
  15 L-wrist, 16 R-wrist, 23 L-hip, 24 R-hip
chosen for upper-body geometry: where the hands sit relative to torso and head, which is
exactly the cue v1 discarded. Legs carry no sign information and are excluded.

within a hand:  landmark i occupies [3i, 3i+1, 3i+2] = (x, y, z)
landmark order: MediaPipe canonical 0..20
                0 WRIST, 1-4 THUMB_CMC..THUMB_TIP, 5-8 INDEX, 9-12 MIDDLE,
                13-16 RING, 17-20 PINKY  (TIP is the last of each group)
```

### Output
`assets/models/labels.json` is an ordered JSON array; index `i` in the output vector
corresponds to `labels[i]`. Order is frozen by `ml/lock_vocabulary.py` and must never be
re-sorted after training.

---

## 3. Normalization

Implemented **twice** and required to agree: `ml/features.py` (Python) and
`app/lib/services/landmark_normalizer.dart` (Dart). Section 5's parity test is what proves
they agree.

### 3.1 Missing hand
If a hand is not detected in a frame, all 63 of its values are `0.0`.
A frame with neither hand is all-zero and is treated as padding by the model's masking layer.

### 3.2 Translate
Subtract the WRIST (landmark 0) from all 21 points of that hand:
`p_i := p_i - p_0`, for i in 0..20, applied to x, y, and z.
After this, `p_0` is exactly `(0,0,0)`.

### 3.3 Scale
Divide all 21 translated points by `s = max_i ||p_i||` (Euclidean norm over x,y,z).
If `s < 1e-6`, treat the hand as missing (all zeros) rather than dividing.

This makes the representation invariant to hand size and distance from camera — which is what
we want, since the same sign at 30 cm and 80 cm is the same sign.

### 3.4 z
MediaPipe `z` is relative depth in roughly the same unit scale as `x`. It receives the
identical translate-and-scale treatment as x and y. It is **not** dropped and **not**
separately rescaled.

### 3.5 Handedness — the mirror trap
Assignment of a detected hand to the left/right block comes from **MediaPipe's `handedness`
classification output**, never from the hand's x-position on screen.

Self View renders a mirrored preview (users expect to see themselves as in a mirror). If
handedness were inferred from screen position, every sign would land in the wrong block in
Self View and the right one in Bystander View — producing a model that works in one view and
not the other, which is a confusing bug to trace back to its cause.

Note MediaPipe reports handedness assuming a **non-mirrored** input image. Sub-Agent 2 must
confirm which convention the Flutter plugin applies to the front camera and record the answer
here, rather than assuming.

---

### 3.6 Pose normalization — separate transform, do not reuse the hand one

Pose points get their **own** transform. Applying the hand transform (wrist-origin,
max-norm) to pose would be meaningless — there is no wrist to anchor to and the scale is
wrong by an order of magnitude.

1. **Missing pose** in a frame -> all 27 values are `0.0`, same convention as a missing hand.
2. **Translate** by the **mid-shoulder** point, `m = (p[11] + p[12]) / 2`: `p_i := p_i - m`.
3. **Scale** by **shoulder width**, `w = ||p[11] - p[12]||`. If `w < 1e-6`, treat pose as
   missing rather than dividing.
4. `z` receives the identical treatment, as with hands.

Shoulder width is the right scale reference because it is roughly invariant for a given
signer regardless of distance from the camera, so the normalized geometry means the same
thing at 30 cm and at 2 m.

**The two blocks stay independently normalized.** Hands keep their own scale so handshape is
comparable across signers; pose carries where those hands are relative to the body. Merging
the transforms would destroy both.

## 4. Temporal handling

- **Capture window:** ~2 seconds of frames.
- **Resample to exactly 32** timesteps by uniform index sampling across the collected frames.
  Fewer than 32 collected -> zero-pad at the end and rely on masking. More -> uniform subsample.
- Frame rate is deliberately not fixed. Devices vary; resampling to a fixed 32 absorbs that.
  Training data is resampled by the same function, so the model never sees raw frame rate.

---

## 5. Parity proof — the objective gate

`ml/golden_vector.py` writes `docs/golden_vector.json`:

```json
{
  "input_shape":  [1, 32, 126],
  "input":        [ ... 4032 float32 values, deterministic seed ... ],
  "expected_output": [ ... N float32 values from the Python TFLite interpreter ... ],
  "labels": [ ... ],
  "tolerance": 1e-4
}
```

`app/test/parity_test.dart` loads the same file, runs the bundled `.tflite` through
`tflite_flutter`, and asserts elementwise `|actual - expected| < 1e-4`.

A second test, `app/test/normalizer_parity_test.dart`, covers Section 3: fixture files of raw
landmark input plus Python-normalized output, asserting the Dart normalizer matches.

**This is Sub-Agent 5's primary objective check, and it needs no camera and no device.** It is
the difference between "the app runs" and "the app computes the same thing the model was
trained on."

---

## 6. Confidence gating

Initial thresholds. These are **provisional** and get retuned from the validation confusion
matrix at Checkpoint 3 — they are not guesses to be left in place.

```
p_max >= 0.70           -> HIGH confidence   : show result, speak it
0.45 <= p_max < 0.70    -> LOW confidence    : show result, mark uncertain, do not auto-speak
p_max <  0.45           -> NO RESULT         : stay in listening state
```

Plus temporal stability: the same argmax must hold across **3 consecutive inference windows**
before a result is emitted. This suppresses the flicker of transient high-confidence frames
during the movement between signs.

Per Sub-Agent 3's accessibility rule, LOW confidence must not be signalled by color alone —
it carries a text or icon cue too.

---

## 7. UI-facing recognition telemetry

Added at Checkpoint 0 in response to Sub-Agent 3's design system, items D6/D7.

**Ownership correction.** Sub-Agent 3 assigned these to the ML workstream. That is wrong, and
acting on it would have sent Sub-Agent 1 looking for model outputs that cannot exist. Framing
quality and capture-window progress are derived **in the app** from the landmark stream and the
capture pipeline — they are not model outputs. **The model's output tensor stays exactly
`[1, N]` as specified in §2. Nothing in §2-§5 changes.** Owner: **Sub-Agent 2**.

### 7.1 Framing quality — not a boolean

The "no hand detected" state must tell the user *what to fix*. A bare spinner is the failure
mode Live Transcribe's input meter was designed to prevent. `LandmarkService` therefore exposes,
per frame:

```
handsDetected      int     0, 1, or 2
inFrameRatio       double  fraction of detected landmarks inside frame bounds  -> partly out of frame
meanHandScale      double  normalized hand span as a fraction of frame height  -> too far / too close
trackingConfidence double  MediaPipe detection confidence
```

Derived, for the UI to render a cause rather than a spinner:

```
FramingIssue = none | noHands | tooFar | tooClose | partlyOutOfFrame | poorTracking
```

**Honest limit on `poorTracking`.** Low tracking confidence is a *proxy*, not a light meter.
It rises with poor lighting, but also with motion blur, occlusion, and unusual hand angles. The
UI copy must therefore stay non-committal ("Having trouble seeing your hands") rather than
asserting a cause it cannot measure ("Too dark"). Claiming a specific cause we have not measured
sends the user to fix the wrong thing.

### 7.2 Capture-window events

So the listening indicator shows determinate progress rather than an indefinite spinner, and
users do not re-sign on top of a capture already in flight:

```
CaptureWindowEvent = started | progress(0.0..1.0) | completed | aborted
```

`aborted` fires when hands leave frame mid-window. Emitting it matters: without it the UI shows
a window still filling while the pipeline has already discarded it.

---

## 8. Change log

| Date | Change | Reason |
|---|---|---|
| 2026-08-22 | Initial contract, Checkpoint 0 | — |
| 2026-08-22 | Added §7 UI-facing telemetry; reassigned SA3's D6/D7 from ML to Flutter | Framing quality and window progress are derived in-app from landmarks, not produced by the model. Tensors unchanged. |
| 2026-08-22 | **v2 — BREAKING. F: 126 -> 153.** Pose subset added (§1, §2, §3.6) | v1 excluded pose believing the device could not produce it. False premise: MediaPipe tasks-vision ships PoseLandmarker with the same BlazePose topology as the training data. Vocabulary expanding to ~250 signs makes body-location cues necessary. Costs a second vision model per frame. |
| 2026-08-28 | **v4 — BREAKING. Image classifier -> landmark classifier.** `[1,224,224,3]` -> `[1,63]`; 29 classes -> 28 (`nothing` removed as unrepresentable); 17.4 MB -> 234 KB | Pixels memorised the capture room; the reported 1.0 was a leaked random split. Landmarks are invariant to skin tone, lighting, background and sensor. Honest accuracy on a contiguous split is 0.932. Restores the representation `web/` used. Deletes HandCropper.kt, the crop platform payload, and the image assets. |
| 2026-08-28 | **v3 — BREAKING. Landmark sequence -> image classifier.** `[1,32,153]` -> `[1,224,224,3]`; 40 word classes -> 29 alphabet classes; §§1–5 superseded by §0 | The whole-word product was not buildable from the available data: 68.9% ± 4.1% on 6 classes against an 85% gate, with 34 of 40 words having zero training sequences (`docs/model_report.md`). Fingerspelling is the one recognizer in the repo that works. Pose is removed entirely, and with it `pose_landmarker_lite.task` (5.8 MB) and `landmark_normalizer.dart`. `golden_vector.json` is retired — it fixtures a pipeline that no longer exists. |
