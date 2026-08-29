# Design audit — what is actually on screen, 2026-08-28

Written after installing the build on the real device (ZTE_8050, **320dp × 646dp**) and walking
every screen. Findings are from screenshots, not from reading code.

The headline: **the plumbing works and the product does not.** 338 tests pass, the build is
green, the model and the trilingual table are in place — and the app still cannot show you a
camera. Below that functional hole sits a layout problem that is systemic rather than
per-screen: **nothing in this app was sized for a 320dp phone.**

---

## 0. The functional blocker, first

`dumpsys media.camera` shows **the app never opens the camera**. The only client in the log is
the stock `com.android.camera2`. The preview renders solid black because
`LiveCameraPreview` falls through to its warming-up state forever.

Cause, in my own code: `FingerspellingRecognitionService.start()` runs

```dart
await _classifier.initialize();   // 17 MB model load — can throw
await _landmarks.initialize();
await _camera.start();            // never reached if the above fails
```

The camera is the one thing the user must see, and it is gated behind the slowest, most
failure-prone step. It must come up **first**, independently, with the model loading behind it.

There is a second defect stacked on this: `LiveCameraPreview` reads `camera.controller`, but the
only thing that triggers a rebuild is `AnimatedBuilder(animation: _controller)` — which fires on
recognition snapshots. If no frames ever arrive, nothing ever rebuilds, so even a
successfully-opened camera would stay black.

---

## 1. Measured cause of the layout problem

The device is **320dp wide**. With `Spacing.xl` (24dp) padding on both sides, content gets
**272dp**. Body type is **17sp at 1.45 line-height**.

That yields roughly **32 characters per line**. Every paragraph in the app is 100–160 characters,
so every paragraph becomes **5–7 lines**. That single arithmetic fact explains almost every
screenshot below.

The type scale is not wrong in principle — `docs/design_system.md` derives the 72sp display size
properly, from visual angle at arm's length. But that derivation was done for **one element**:
the recognized word on the Bystander screen. The rest of the ramp (heading 28 / title 20 / body
17) was never checked against the smallest supported width, and at 320dp it is roughly one step
too large across the board.

---

## 2. Screen by screen

### Splash / Onboarding — three gates before the product

Onboarding is titled *"Before you start"* and is three stacked cards of caveats. The first card
alone — heading *"One word at a time"* plus a 130-character paragraph — consumes about **60% of
the viewport**. The heading itself wraps to two lines.

Worse, that card is **still stale**: it says *"Sign a word to the camera. The app shows it in
English and Amharic"* — wrong product, wrong language count. I updated three of the four scope
strings and missed this one.

**Against the genre:** Google Translate, Lens and Live Transcribe all put the camera or the
microphone on screen within one tap and explain nothing up front. Warnings live behind an info
affordance. Here the user reads five screens of limitations before seeing anything work.

### Permission — the only action is below the fold

Heading wraps to 2 lines, body runs 4 lines, then a card of three checkmarked reassurances that
is itself 8 lines tall. The result: **"Allow camera access" is off-screen.** I had to swipe to
reach the primary and only meaningful action on the screen.

That is a straightforward failure. A permission pre-prompt whose button you cannot see is worse
than no pre-prompt.

### Home — a settings menu wearing a camera app's name

This confirms the audit's original finding, now with a screenshot. A 6-line paragraph, then two
cards, then a `MORE` section below the fold. Card subtitles wrap to 4 lines
(*"Front camera. Watch your own hands while you sign."*). The title *"Bystander View"* wraps to
two lines inside its own card.

Nothing here demonstrates the product. No camera, no sample letter, no Ethiopic glyph — despite
the 40-word trilingual table being the most compelling asset in the repository.

**Against the genre:** this is the visual grammar of an iOS Settings list, applied to a
real-time camera tool. Snapchat, Instagram, Google Lens and Live Transcribe all open *into* the
capture surface. Home is not a screen this product needs.

### Self View — the screen that matters, and it is empty

From the screenshot:

- **Solid black** where the camera should be — roughly **830px (≈370dp) of dead vertical space**,
  more than half the screen.
- **"Listening" appears twice**: once in the top-right pill, once as a chip in the bottom panel.
- **"Sign a word"** is stale copy for a fingerspelling app, and it wraps to two lines because it
  sits beside the chip in a row with no width allocation.
- The idle panel puts a chip on the left and text on the right with **no alignment relationship**
  — they are simply two children of a `Row`.
- **"Show to someone"** floats below the panel with no grouping, no bar, no relationship to the
  other controls.
- The crop overlay I built — the framing box that is the single best affordance in the design —
  is invisible, because there is no camera and no hand.

---

## 3. What this adds up to

| Problem | Type | Evidence |
|---|---|---|
| Camera never opens | **functional** | `dumpsys media.camera`; init ordering |
| Preview never rebuilds when ready | **functional** | no listener on camera state |
| Primary CTA below the fold | layout | permission screenshot |
| Body copy 5–7 lines everywhere | type scale | 272dp ÷ 17sp ≈ 32 chars/line |
| Headings wrap inside cards | type scale | "Bystander View" |
| Half the hero screen is void | layout | Self View screenshot |
| "Listening" duplicated | hierarchy | Self View screenshot |
| Stale copy in onboarding card 1 | content | onboarding screenshot |
| Home is a menu, not a product | IA | home screenshot |

The IA fix was already specified in the approved plan — *open straight into the camera, sheets
instead of screens* — and I did not execute it. I built the ML pipeline underneath the old shell
instead. That was the wrong order given the brief, and it is what the screenshots are showing.

---

## 4. The redesign

### 4.1 Information architecture — delete the gates

```
Launch
└── Translate  (camera live immediately; permission requested in place)
      ├── Phrases   bottom sheet
      ├── Words     bottom sheet   (the 40 trilingual entries)
      └── Help      bottom sheet   (everything now spread across onboarding + help)
```

Splash, Onboarding, Home and the separate permission screens stop being gates. Permission is
requested over the camera surface, which is the pattern every camera app uses. The caveats keep
their honesty requirement but move into Help, reachable and out of the way.

### 4.2 Type scale, retuned for 320dp

Keep the display ladder (72→60→48→40) — it is derived and it is for the readout. Bring the
reading ramp down one step:

| Role | Now | New | Why |
|---|---|---|---|
| Heading | 28sp | **22sp** | 28sp wraps two-word titles at 272dp |
| Title | 20sp | **17sp** | "Bystander View" must fit one line |
| Body | 17sp | **15sp** | 32 → ~36 chars/line |
| Label | 15sp | **14sp** | |
| Caption | 13sp | 13sp | unchanged, already at the floor |

Screen padding drops from `Spacing.xl` (24dp) to `Spacing.lg` (16dp), recovering 16dp of width —
6% more line length on every screen.

### 4.3 Translate screen layout

```
┌ status pill ───────────────────  16dp inset, safe-area aware
│
│         CAMERA, full bleed
│         └ crop box tracking the hand
│
├ READOUT  ── scrim ≥85%, 16dp pad
│   spelled text, auto-shrink ladder, wraps, never clips
│   am / om lines when the buffer matches a known word
│
└ CONTROL BAR ── fixed 72dp, equal-weight children
    [ Speak ]  filled, primary, the only filled control
    [Space] [Del] [Clear] [Phrases]   outline, equal widths
```

Rules that fix the specific defects: one "Listening" indicator, not two; every control row uses
equal-weight children so rows align; the readout wraps instead of clipping; the camera is never
smaller than the readout.

### 4.4 Copy

Short, and true to a fingerspelling app. "Sign a word" → **"Spell a letter"**. Onboarding card 1
rewritten. No paragraph on a primary surface longer than two lines.

### 4.5 Speech — ElevenLabs

The key is already in `.env`, with `eleven_multilingual_v2` set. Two things must be said plainly
before wiring it:

1. **`docs/App.md` §2 currently promises "fully functional offline… no network at runtime."**
   ElevenLabs is a network call. That claim has to change, and the UI must degrade to on-device
   TTS when there is no connection rather than appearing broken.
2. **An API key inside an APK is extractable.** Anyone with the file can pull it and bill the
   account. This is fine for a development build; it is not shippable. The production shape is a
   small proxy that holds the key, exactly as `web/server.mjs` already does for Gemini — and
   `.env.example` already documents that reasoning for the web app.

Given that, the implementation is: ElevenLabs for Amharic and Afaan Oromo (where Android voices
are usually absent), on-device `flutter_tts` for English and as the offline fallback, key read
from `.env` at build time and never committed.

---

## 5. Order of work

1. **Camera first.** Reorder `start()` so the camera opens before the model; make the preview
   rebuild when the controller becomes ready. Nothing else matters until video is on screen.
2. **Type scale + padding.** One change, improves every screen at once.
3. **Translate screen** rebuilt to §4.3, replacing Self View as the entry point.
4. **IA collapse** — sheets replace Onboarding/Home/permission screens.
5. **Copy pass**, including the stale onboarding card.
6. **ElevenLabs** for am/om with offline fallback.
7. Re-walk every screen on the device and re-screenshot.
