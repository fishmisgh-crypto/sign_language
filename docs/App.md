# App & UI PRD — ASL to Amharic

**Status:** Checkpoint 0 — pending approval
**Owners:** Sub-Agent 2 (architecture/integration), Sub-Agent 3 (UI), Sub-Agent 4 (localization/speech)
**Binding input:** `docs/model_io_contract.md`

---

## 1. What this app is

A Deaf or hard-of-hearing signer needs to communicate a single practical word to a hearing
person who does not sign — a shopkeeper, a nurse, a taxi driver. The app watches their hands
through the phone camera, recognizes one word from a small locked vocabulary, and presents it
as **English + Amharic text plus speech**.

**Explicitly not:** a translator. It recognizes isolated words from a fixed list. The UI must
never imply it understands full sentences, because a user who trusts it to do that in a
medical or transactional setting will be failed by it at the worst moment. Scope honesty is a
safety property here, not just copywriting.

---

## 2. Platform

- **Target:** Android (Flutter 3.47.1, Dart 3.13.1)
- **Orientation:** portrait
- **Theme:** dark-first — this is a camera app used in variable and often poor lighting
- **Offline:** fully functional offline. On-device TFLite, on-device TTS, bundled font and
  translation table. No network at runtime.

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
| **High confidence** | `p_max >= 0.70`, stable 3 windows | Word large in English + Amharic; speak automatically |
| **Low confidence** | `0.45 <= p_max < 0.70` | Word shown, explicitly marked uncertain, **not** auto-spoken; tap to speak. Marked with text/icon, never color alone |
| **No result** | `p_max < 0.45` | Remain in listening state, no guess shown |
| **Permission denied** | Camera refused | Explanation + settings route |

Thresholds are provisional per contract §6 and are retuned from the confusion matrix at Checkpoint 3.

### Why low confidence is shown at all
Hiding uncertain results would make the app feel more accurate than it is. Showing them
*marked* lets the signer see it nearly worked and retry — while the suppressed auto-speech
prevents a wrong word being announced aloud to a bystander, which is the costly failure in a
pharmacy or clinic.

---

## 6. Output layer (Sub-Agent 4)

- English word from `labels.json`
- Amharic from a bundled translation table keyed by the same label
- **Noto Sans Ethiopic bundled as an app asset** — never assume device font coverage; missing
  Ethiopic glyphs render as tofu boxes and silently destroy the entire Amharic feature
- `flutter_tts` for both languages
- **If no `am-ET` voice exists on the device** (common on Android), Amharic text still displays;
  speech degrades to English-only with a visible, non-alarming indication that Amharic audio is
  unavailable. The app must not appear broken, and must not silently pretend it spoke.

---

## 7. Architecture

```
CameraService      frame stream, lifecycle, front/rear switching
LandmarkService    MediaPipe Hand Landmarker -> raw landmarks
LandmarkNormalizer contract §3 — Dart port of ml/features.py
InferenceService   tflite_flutter, [1,32,126] -> [1,N]
RecognitionGate    contract §6 — thresholds + 3-window stability
TranslationService label -> Amharic
TtsService         flutter_tts, en + am, graceful degradation
```

`RecognitionService` is an **interface** with two implementations: the real pipeline and
`MockRecognitionService`, which emits a scripted sequence of states. The mock exists from day
one so Sub-Agents 3 and 4 are never blocked on a trained model, and so Sub-Agent 5 can drive
every UI state deterministically.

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
