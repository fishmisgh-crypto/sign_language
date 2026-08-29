# App & UI PRD — ASL Fingerspelling Translator

**Status:** v2 — rewritten 2026-08-28 after the product pivot recorded in `AUDIT.md`.
Superseded sections are marked rather than deleted, so the reasoning survives.
**Owners:** Sub-Agent 2 (architecture/integration), Sub-Agent 3 (UI), Sub-Agent 4 (localization/speech)
**Binding input:** `docs/model_io_contract.md`

---

## 1. What this app is

**A sign language translator and a tool for learning sign language.** Two halves, and the
second is not an accessory to the first — someone who cannot yet sign needs it before the
translator is any use to them at all.

**Translate.** A Deaf or hard-of-hearing signer needs to get something specific across to a
hearing person who does not sign — a shopkeeper, a nurse, a taxi driver. The app watches their
hand through the phone camera, reads the signs it knows, and presents the result as **English +
Amharic + Afaan Oromo text plus speech**. For the things people need to say most often, signing
letter by letter is too slow, so those are one tap.

**Learn.** A dictionary of signs with a plain-language cue, a stepped breakdown, and the mistake
people actually make. Grouped by handshape rather than alphabetically, because handshape is what
the eye actually distinguishes.

**The gap between the two is deliberate and must stay visible.** The dictionary teaches more
signs than the camera can recognise. Teaching only what the current model happens to support
would let a temporary limitation define the product; pretending the camera can check everything
it teaches would be a lie. Every entry is therefore marked with whether the camera can check it.

**Explicitly not:** a sentence translator. It recognises individual signs, not grammar, facial
expression or body movement — all of which carry meaning in real sign language. The UI must
never imply otherwise, because a user who trusts it to carry a medical or transactional
conversation will be failed by it at the worst moment. Scope honesty is a safety property here,
not just copywriting.

**And it is ASL, not Ethiopian Sign Language.** The recogniser is trained on the American manual
alphabet. Amharic and Afaan Oromo here are *output text*, not input languages. Ethiopian Sign
Language is a distinct language and this app does not read it; saying so plainly is part of not
misleading the people it is for.

### Why this changed (v1 → v2)

v1 specified whole-word recognition over a locked 40-word vocabulary. That product is not
buildable from the data on hand and the attempt is documented in `docs/model_report.md`, which
opens `**Status: NO SHIPPING MODEL EXISTS YET.**`:

- The only honestly measured result is **68.9% ± 4.1% on 6 classes**, against an 85% gate — not met.
- 34 of the 40 locked words have **zero** training sequences on disk; the fetcher is blocked on
  Kaggle credentials.
- The `.tflite` that was actually bundled scored **30% across 40 classes** on a 2-epoch smoke
  test, and `docs/model_report_smoketest.md` §5 measures that **0% of validation windows clear
  the HIGH gate**. Wired to the gating rules in §5 below, it would have displayed nothing, ever.

Fingerspelling was chosen because it is the one recognizer in this repository that works: 29
classes, and alphabet training data is abundant where isolated-sign video is not. The trade is
honest — spelling is slower than signing a word, which is what §6's phrase shortcuts exist to
absorb.

**Two limits that must stay visible in the UI:**
1. The model is trained on the **American** manual alphabet. Amharic and Afaan Oromo here are
   *output text*, not sign languages. The app must not imply it reads Ethiopian Sign Language.
2. Its accuracy is **unmeasured**. The training report claims `val_accuracy: 1.0`, which is not
   credible — the Kaggle corpus has near-duplicate images within each class, so a random split
   leaks. Treat real-world accuracy as unknown until measured on device.

---

## 2. Platform

- **Target:** Android (Flutter 3.47.1, Dart 3.13.1)
- **Orientation:** portrait
- **Theme:** dark-first — this is a camera app used in variable and often poor lighting
- **Offline:** fully functional offline. On-device TFLite, on-device TTS, bundled font and
  translation table. No network at runtime.
- **Smallest supported width: 320dp.** The development device (ZTE_8050) is 720px at 360dpi,
  which is 320dp x 646dp. Type scales and control rows are sized against that, not against a
  400dp+ reference — the previous prototype's 108sp readout clipped after roughly nine
  characters there.

---

## 3. The two views

Both consume the identical model and recognition pipeline. They differ only in camera and
presentation — this is a deliberate constraint, since duplicating recognition logic per view
is how the two silently drift apart.

### Self View
The signer holds the phone facing themselves.
- **Front camera**, preview **mirrored** (users expect a mirror image of themselves)
- Preview is prominent — the signer needs to see their own hands are framed
- Recognized word appears as a secondary element, below/over the preview
- **Critical:** the mirrored preview must not affect handedness assignment — see contract §3.5

### Bystander View
The signer turns the phone around to show the hearing person.
- **Rear camera**, preview **not** mirrored
- Inverted hierarchy: the **recognized word dominates the screen** at display type size, and the
  camera preview shrinks to a small corner element or hides entirely
- Legibility at arm's length in bad light is the governing requirement
- Both English and Amharic shown together

---

## 4. Screens

| Screen | Purpose |
|---|---|
| **Home** | Entry point. Two large targets: Self View, Bystander View. Vocabulary list access. Honest one-line statement of what the app recognizes. |
| **Self View** | Front camera + recognition, signer-facing layout |
| **Bystander View** | Rear camera + recognition, reader-facing layout |
| **Permission request** | Explains *why* the camera is needed before triggering the OS prompt |
| **Permission denied** | Recovery path with a direct route to system settings — a dead end here makes the app permanently unusable |
| **Error** | Model load failure, camera unavailable, TTS unavailable |

---

## 5. Recognition states

Every state below must be visibly distinguishable. Sub-Agent 5 verifies all of them through
`MockRecognitionService`, without a camera.

| State | Condition | Presentation |
|---|---|---|
| **Idle** | Camera live, no capture running | Neutral prompt: "Sign a word" |
| **No hand detected** | No landmarks for a sustained window | Guidance: "Show your hands to the camera" — distinct from idle, because the user needs to know it is looking and not finding |
| **Recognizing** | Hands tracked, window filling | Active indicator, non-jarring |
| **High confidence** | `p_max >= 0.72`, same class 3 frames running | Letter commits to the buffer; the spelled text is shown in all three languages |
| **Low confidence** | `0.40 <= p_max < 0.72`, **or the letter is J/Z** | Letter commits but is marked uncertain with a dotted underline, and is not spoken on its own. Marked with text/icon, never color alone |
| **No result** | `p_max < 0.40` | Remain in listening state, no guess shown, and the agreement run resets |
| **Permission denied** | Camera refused | Explanation + settings route |

Thresholds are 0.72 / 0.40 — the values tuned against this classifier, now the single source in
`lib/models/recognition_result.dart`. Two further rules make the difference between usable and
unusable, and both live in `lib/services/letter_gate.dart`:

- **N-frame agreement (3).** One frame is noise; the same class must win three in a row.
- **Refractory period (600 ms).** Without it, a hand held still appends the same letter every
  frame.

**J and Z are always marked uncertain**, at any confidence. They are traced through the air and a
single frame cannot distinguish them. Presenting a confident guess would be the app lying about
what it knows.

### Why low confidence is shown at all
Hiding uncertain results would make the app feel more accurate than it is. Showing them
*marked* lets the signer see it nearly worked and retry — while the suppressed auto-speech
prevents a wrong word being announced aloud to a bystander, which is the costly failure in a
pharmacy or clinic.

---

## 6. Output layer (Sub-Agent 4)

- English is the spelled text itself — arbitrary spelling is always shown, never refused
- When the spelled text matches the curated 40-word table, **Amharic and Afaan Oromo appear
  beneath it**. This is what makes trilingual output meaningful rather than decorative: spelling
  `WATER` surfaces ውሃ and *Bishaan*
- Afaan Oromo is written in Qubee (Latin), so it needs no bundled font and no transliteration
- **No translation has been checked by a native speaker.** `docs/vocabulary.md` states this for
  Amharic; Afaan Oromo has had no review at all and every entry carries `oromoVerified: false`.
  Content used in a clinic must be gated on that flag
- **Noto Sans Ethiopic bundled as an app asset** — never assume device font coverage; missing
  Ethiopic glyphs render as tofu boxes and silently destroy the entire Amharic feature
- `flutter_tts` for all three languages
- **If no `am-ET` or `om` voice exists on the device** — likely for both on most Android
  handsets — the text still displays and speech degrades to English with a visible,
  non-alarming indication. The app must not appear broken, and must not silently pretend it
  spoke.

---

## 7. Architecture

```
CameraService       frame stream, lifecycle, front/rear switching
LandmarkService     MediaPipe Hand Landmarker -> landmarks + framing telemetry
  [native] HandCropper   landmark hull -> padded square crop -> 224x224 RGB
AlphabetClassifier  tflite_flutter on an IsolateInterpreter, [1,224,224,3] -> [1,29]
LetterGate          0.72/0.40 + 3-frame agreement + 600ms refractory
SpellingBuffer      accumulating letters, each carrying its own uncertainty
PhraseMatcher       spelled text -> curated entry (en / am / om), or raw passthrough
TtsService          flutter_tts, graceful degradation
AppServices         the composition root
```

**Cropping happens natively, classification in Dart.** The RGBA buffer already exists on the
Kotlin side in the coordinate space the landmarks refer to, and shipping a full frame across the
platform channel every frame would be far more expensive than returning a 147 KB crop. Keeping
the classifier in Dart keeps the gate, the buffer and the matcher unit-testable.

**Mirroring is load-bearing.** `YuvRgbaConverter` mirrors the buffer for the front-camera
preview, but the model learned from unmirrored photographs of mostly right hands. Every crop is
therefore normalised with `flip = bufferIsMirrored XOR (hand is LEFT)`, which also makes
left-handed signers work at right-handed accuracy. The truth table is pinned by
`HandCropperTest.kt`; getting it wrong produces a plausible-looking crop of the wrong chirality
and presents as "the model is bad".

`RecognitionService` is an **interface** with two implementations: the real pipeline
(`FingerspellingRecognitionService`) and `MockRecognitionService`.

The mock is **test-only**. In v1 it was the production default of both view screens, because no
composition root existed to build the real thing — so the shipped app replayed a scripted demo
that announced translations of signs nobody had made. Screens now resolve
`widget.service ?? AppServicesScope.maybeOf(context)?.recognition ?? MockRecognitionService()`,
so the mock appears only when no scope is present, which is exactly the widget-test case.

---

## 8. Non-functional requirements

| Requirement | Target |
|---|---|
| Cold start to camera preview | < 2 s |
| Inference latency | < 50 ms per window |
| Sustained frame handling | no unbounded queue growth; drop frames rather than lag |
| Offline | 100% of features |
| Camera release | released on background/dispose — a held camera blocks every other app |
| Accessibility | display type legible at arm's length; confidence never signalled by color alone; respects reduced-motion |

---

## 9. Out of scope

Sentence translation, fingerspelling, vocabulary editing in-app, cloud inference, accounts,
analytics, iOS. Listed so scope creep is a visible deviation rather than a quiet one.
