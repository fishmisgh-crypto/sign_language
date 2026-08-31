# HandSign — Hardware-Free Sign Language Translator

**HandSign** is a camera-based, hardware-free sign language translation application. It uses smartphone video to recognize handshapes and hand movements with instant speech synthesis in English, Amharic fidel, and Afaan Oromo.

**Current Status:**
- ✅ **Android**: Full on-device pipeline. MediaPipe hand tracking runs in a local
  native module (`mobile/modules/hand-landmarks`) as a VisionCamera frame processor.
- ✅ **Web**: Full pipeline, with MediaPipe Hands loaded from CDN.

---

## 1. Core Architecture & Pipeline

```
[ Smartphone Camera (Front / Rear) ]
               │
               ▼
[ Real-Time MediaPipe Hand Landmarker (21 3D Points) ]
               │
               ▼
[ Geometry Normalization & Chirality Invariance (63 Features) ]
               │
      ┌────────┴───────────────────────────┐
      ▼                                    ▼
[ Static Alphabet Classifier ]    [ MotionTracker (movement burst → resample to T=32) ]
(Dense 63 → 256 → 128 → 64 → 28)           │ (Displacement Velocity ≥ 0.018)
      │                                    ▼
      │                          [ 1D Temporal CNN Classifier ]
      │                          (Conv1D → Pool → Conv1D → GAP → Dense → 6)
      │                                    │
      ▼                                    ▼
[ LetterGate (Static Smoothing) ]  [ TemporalGate (proposes; never auto-commits) ]
      └────────┬───────────────────────────┘
               ▼
[ SpellingBuffer (A–Z, DEL, SPACE + tap-accepted whole words) ]
               │
               ▼
[ Trilingual Dictionary Matching (English ↔ Amharic ↔ Afaan Oromo) ]
               │
               ▼
[ Text-to-Speech (TTS) + Local History Storage ]
```

---

## 2. Machine Learning & Computer Vision Specifications

### 2.1 Landmark Contract & Preprocessing
- **Raw Input**: 21 MediaPipe hand landmarks with 3D spatial coordinates $(x_i, y_i, z_i)$, totaling 63 floating-point values.
- **Translation Invariance**: Landmark 0 (wrist) is translated to $(0, 0, 0)$.
- **Scale Invariance**: Coordinates are normalized by the maximum Euclidean distance from the origin to any landmark:
  $$\text{scale} = \max_{i} \sqrt{x_i^2 + y_i^2 + z_i^2}, \quad (x_i', y_i', z_i') = \frac{(x_i, y_i, z_i)}{\text{scale}}$$
- **Chirality Rule (Mirror Invariance)**:
  $$\text{shouldFlipX} = \text{bufferIsMirrored} \oplus (\text{handedness} = \text{'left'})$$
  Ensures consistent canonical right-hand feature representation whether using front camera, rear camera, left hand, or right hand.

### 2.2 Neural Network Models

#### A. Static Alphabet Classifier
- **Topology**: Fully connected feedforward architecture ($63 \to 256 \to 128 \to 64 \to 28$).
- **Inference Latency**: Pure TypeScript in $<0.2\text{ms}$ per frame.
- **Validation Accuracy**: **93.216%** on held-out test split across 12,308 samples.
- **Output Classes (28)**: `['A'–'Z', 'del', 'space']`.

#### B. 1D Temporal CNN Sequence Classifier
- **Topology**: 1D Temporal CNN over $T=32$ frames ($126$ features/frame = $63$ coords + $63$ velocity deltas):
  - `Conv1D(126 → 64, k=3, same) + BatchNorm + ReLU`
  - `MaxPool1D(2) → (16 x 64)`
  - `Conv1D(64 → 64, k=3, same) + BatchNorm + ReLU`
  - `GlobalAveragePooling1D → (64)`
  - `Dense(64 → 48, ReLU) + Dropout(0.3)`
  - `Dense(48 → 6, Softmax)`
- **Inference Latency**: Pure TypeScript forward pass in $<0.4\text{ms}$ with zero memory allocations.
- **Subject-Independent Accuracy**: **81.0%** leave-participants-out validation accuracy (macro-F1 0.808) across 21 signers, with 7 signers completely held out.
- **Supported Temporal Signs (6)**: `boy`, `bye`, `close`, `dad`, `drink`, `finish`.

### 2.3 Hybrid Motion Detection & Temporal Gating
- **Motion Gating**: When hand velocity is below threshold ($<0.018$), static alphabet classification runs. When continuous movement is detected, the sliding sequence window activates the 1D Temporal CNN.
- **LetterGate**: Requires 8 consecutive agreeing frames ($\ge 0.72$ confidence) with 850ms refractory cooldown at 12fps. Three reading speeds (`relaxed` / `steady` / `quick`) are selectable in Settings via `GATE_SPEEDS`.
- **TemporalGate**: Requires 3 consecutive frames during trajectory stabilization ($\ge 0.65$ confidence) with 900ms refractory cooldown, committing whole-word signs directly.
- **Hands-Free Word Termination**: Dropping the hand for $>800\text{ms}$ automatically finalizes the spelled word, looks up the trilingual translation, and speaks it aloud.
- **Motion Signs (J & Z)**: In static mode, single-frame predictions are marked as `unsure` with tap-to-commit support.

---

## 3. Product Features & Screens

1. **Home Screen**:
   - Bold value proposition with zero decorative clutter.
   - Prominent `[ Start Translating ]` hero CTA.
   - Daily Sign breakdown and recent translation timeline preview.
2. **Camera Translator (Centerpiece)**:
   - Full-bleed spatial camera viewport.
   - Dynamic reticle holding indicator and 21-node glowing skeleton overlay.
   - Trilingual translation surface in Ethiopic Fidel (`ሰላም`), Afaan Oromo (`Akkam`), and English.
   - Text-to-speech, clipboard copy, save to history, and quick phrasebook sheet.
3. **Learn & Interactive Practice**:
   - 32-sign catalog categorized by Alphabet, Numbers, and Everyday Signs with instant search.
   - Interactive Practice Mode evaluating live user signing against target handshape with match feedback.
4. **History**:
   - Searchable, persistent chronological translation log with audio playback and deletion.
5. **Settings & Disclosures**:
   - Speech preferences, language switcher, confidence threshold tuner, haptic feedback toggle.
   - Transparent accuracy disclosures and per-class recall metrics for both static and temporal models.

---

## 4. Visual Design System: "Obsidian Cinema"

- **Base Void**: `#080C14`
- **Surfaces**: Primary `#101726`, Secondary `#162030`, Interactive `#1B2840`, Selected `#1E3358`
- **Accents**: Electric Cyan `#3ABEF9`, Live Recognition Teal `#14B8A6`, Warning Amber `#F59E0B`, Success Emerald `#22C55E`
- **Typography**: Plus Jakarta Sans, Be Vietnam Pro, and Noto Sans Ethiopic.
- **Zero Emojis**: Strictly enforced custom SVG vector icon system (`components/ui/icon.tsx`).

---

## 5. Development & Testing

### Running Tests
```bash
cd mobile
npm test
```
*Executes 192 unit tests across 31 test suites validating invariant geometry, chirality XOR logic, LetterGate stabilization, TemporalGate sequence recognition, 1D CNN forward pass, MotionTracker sliding window, trilingual translation matching, state persistence, and classifier forward pass.*

### Strict Typecheck
```bash
cd mobile
npx tsc --noEmit
```

### Running Locally (Web Dev Server)
```bash
cd mobile
npx expo start --web --port 8085
```
Open [http://localhost:8085](http://localhost:8085) in any modern browser with webcam permissions.
