# ASL Recognition App — Design System

**Owner:** Sub-agent 3 (UI/UX) · **Checkpoint 0 deliverable**
**Scope:** research + specification only. No Dart/Flutter code in this document.

**Target:** Android, dark-theme-first. Two entry points sharing one model — **Self View** (front camera, deaf/HoH user signs at their own phone) and **Bystander View** (rear camera, phone handed to a hearing person who must read the output at arm's length in bad lighting).

**Companion document:** `docs/model_io_contract.md`. That contract owns the confidence thresholds, the capture window and the mirroring rule; this document owns how those states look. Where the two touch, the contract wins — §2.4, §2.5 and §2.10 are written against it.

---

## Part 0 — How to read this document

Part 1 is research: what four reference apps *actually observably do*, with sources.
Part 2 is the proposed token system: implement directly from the tables.

**Evidence discipline used throughout Part 1.** Every number is tagged:

| Tag | Meaning |
| --- | --- |
| **[verified]** | Stated in a first-party/official source, cited below |
| **[reported]** | Stated by a third-party teardown or measurement, not first-party |
| **[inferred]** | My reasoning from the above. Not a measured value. Do not cite as fact |
| **[unverified]** | I looked and could not confirm. Flagged instead of guessed |

Apple's Human Interface Guidelines pages render client-side and did not return body text to automated fetch. Apple values below are therefore **[reported]** via secondary sources that quote the HIG tables, not fetched from apple.com directly. That limitation is called out where it matters.

---

# PART 1 — RESEARCH

## 1.1 Google Live Transcribe — the closest functional precedent

The most important reference. A real-time, on-device-assisted recognition app for deaf and hard-of-hearing users that renders machine output as very large text. Our problem is the same shape with a different input modality — hands, not audio.

### The single most important finding: they tried colour-coded confidence and removed it

Google's own research blog documents that Live Transcribe **experimented with per-word confidence colouring and then deliberately removed it**:

> "Yellow is high confidence, green is medium and blue is low confidence. White is fresh text awaiting context before finalizing."
> — Google Research, *Real-time Continuous Transcription with Live Transcribe*

The team's conclusion was that these signals were counterproductive — a transcript is easiest to read when it is **not** layered with them. The shipped app shows a plain transcript. **[verified]**
Source: <https://research.google/blog/real-time-continuous-transcription-with-live-transcribe/>

**Design consequence for us.** We cannot copy the colour-coded-confidence idea wholesale, but our situation differs decisively in one way. Live Transcribe emits a *continuous stream* of many words; per-word colouring turned the page into confetti. We emit **one word at a time from a locked ~12-word vocabulary**. A single discrete result can carry a confidence treatment without the visual noise Google hit — *provided* the treatment is applied to the whole result rather than per-glyph, and *provided* it is not colour-only. This is the reasoning behind the two-state (certain / uncertain) model in §2.4 rather than a continuous confidence gradient or a percentage readout.

### Live / partial results

Live Transcribe streams partial hypotheses and revises them in place as more context arrives; the "white is fresh text awaiting context before finalizing" line above confirms the app internally distinguishes **not-yet-final** text from **finalized** text. **[verified]**

**Consequence:** our recognizer will likewise produce an unstable top-1 before settling. The design needs an explicit *provisional* rendering distinct from *committed*, and must not let the display word flicker between candidates.

### The listening state is an environment meter, not a spinner

Live Transcribe's signature affordance is not a loading spinner. It is **two concentric circles**: the inner, brighter circle shows the noise floor (how noisy the room is); the outer circle shows how well the speaker's voice is being received. **[verified]** (same Google Research source)

This is the best idea in the app and the one most worth stealing. It tells a user who cannot hear *why* recognition is failing — "the room is loud", not "the app is broken."

**Consequence:** our equivalent of "noise floor" is **hand presence and framing quality**. Our listening indicator should report the *input condition* (hand in frame / too far / too dark / hands not visible), not just "working…". A user who is told "no hand detected" can fix the problem; a user shown a spinner cannot.

### Empty state / no input

The app surfaces a **sound indicator at the top right** showing whether ambient sound is present at all, and offers optional **sound labels** ("Doorbell", "Music") so silence is legible as silence rather than as failure. It also offers **vibrate-when-your-name-is-spoken** — an out-of-band channel for a user who is not looking at the screen. **[verified]**
Source: <https://support.google.com/accessibility/android/answer/9158064>

**Consequence:** our "no hand detected" state must be an *informative* state with a stated cause, not a blank screen. Self View should consider haptics for "result ready", since the signer is watching their hands, not the screen.

### Font-size control

Two independent mechanisms, both first-party documented: **pinch-to-zoom / pinch-to-scale directly on the transcript**, and a **text-size slider in Settings**. **[verified]** (same Android Accessibility Help source)
The exact minimum/maximum sp values of that slider are **[unverified]** — not published anywhere I could find.

**Consequence:** a text-size control is table stakes for this user group, and the *gesture* version matters because it is reachable mid-conversation without leaving the screen. Bystander View should support pinch-to-scale on the display word.

### Contrast and low light

Live Transcribe renders **large white text on a dark background by default**, with dark theme user-toggleable. **[reported]** — described consistently across third-party guides; specific default hex values are **[unverified]**.
Sources: <https://www.androidpolice.com/google-live-transcribe-guide/>, <https://en.wikipedia.org/wiki/Live_Transcribe>, <https://www.android.com/accessibility/live-transcribe/>

**Consequence:** dark-first is correct for us too, and for a stronger reason — we composite text over a *live camera feed*, an uncontrolled and arbitrarily bright background. See the scrim rule in §2.5.

### Provenance note

Live Transcribe was developed in partnership with **Gallaudet University**, with Gallaudet involved in testing and iteration. **[verified]** (Google Research blog; Android accessibility pages)
This is why its choices deserve more weight than generic design-blog opinion: they were tested with the population we are designing for.

**Summary — Live Transcribe**

| Dimension | Observed | Tag |
| --- | --- | --- |
| Spacing units | Not published | [unverified] |
| Type scale | Single very large transcript size, user-scalable via slider + pinch | [verified] mechanism, [unverified] values |
| Colour | White on dark; confidence colouring tried and **removed** | [verified] |
| Motion | Text reflows in place as hypotheses revise; concentric-circle loudness meter animates continuously | [verified] |
| Empty state | Sound indicator + optional sound labels; state is described, not blank | [verified] |

---

## 1.2 Linear (web app) — spacing discipline, restraint, density, dark theme

Linear publishes **no** design system, token package, or component docs. Everything below is third-party measurement of the shipped product and is **[reported]**, not Linear's own spec.
Sources: <https://identityforge.io/learn/linear-design-system>, <https://github.com/voltagent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md>

**Spacing.** A **4px base scale**, in practice **4 / 8 / 12 / 16 / 24 / 32**. Control padding sits in a compact **8–12px** band. **[reported]**

**Type.** Built on **Inter Variable**, with OpenType features `cv01` and `ss03` enabled globally. **[reported]**
The identifying constraint is the **weight band**: essentially **400 and 510 only**, with 300 and 590 at the edges. Bold (600+) is functionally absent. **[reported]**
Letter-spacing tightens as size grows — approximately: display 48px+ ≈ `-0.022em`; headings 20–32px ≈ `-0.012em`; body 13–17px ≈ `-0.010em`; small-caps labels 11–12px ≈ `+0.02em`. Below ~24px it relaxes toward normal. **[reported]**

**Colour.** Dark-native, not a dark skin over a light design. Canvas ≈ **#08090A**; a single surface step ≈ **#0F1011**; structural border ≈ **#23252A**. Hierarchy is carried by **gradations of white opacity**, not by hue. **One** high-chroma accent, used only on primary buttons and active states — a second accent is never introduced. **[reported]**

**Radius and elevation.** Radii cluster at **6px** (controls) and **12px** (containers) and never exceed 12px. Elevation uses **hairline borders (~0.5px) plus surface steps** — drop shadows are essentially absent. **[reported]**

**Motion.** No published token set. **[unverified]**

**Why this app is in the reference set:** it proves a near-black UI can carry real information density without a colour system, purely through opacity steps and a single accent. That is exactly the constraint of a camera overlay, where any extra hue competes with whatever the camera happens to be pointed at.

**Summary — Linear**

| Dimension | Observed | Tag |
| --- | --- | --- |
| Spacing | 4px base: 4/8/12/16/24/32; control padding 8–12 | [reported] |
| Type scale | Inter Variable, weights 400/510, letter-spacing tightening with size | [reported] |
| Colour | #08090A canvas, #0F1011 surface, #23252A border, white-opacity ramp, one accent | [reported] |
| Motion | Not published | [unverified] |
| Empty state | Not documented in sources found | [unverified] |

---

## 1.3 Apple Weather — large-type hierarchy, layered depth, motion

**Sourcing caveat:** developer.apple.com HIG pages did not return body content to automated fetch (client-rendered). Apple values below are **[reported]**, primarily via <https://superdesign.dev/blog/apple-design-system>.

**Large-type hierarchy.** Apple's Dynamic Type scale at the default (Large) content size, as reported: Large Title **34pt**, Title 1 **28pt**, Title 2 **22pt**, Title 3 **20pt Semibold**, Headline **17pt Semibold**, Body **17pt Regular**, Callout **16**, Subhead **15**, Footnote **13**, Caption 1 **12**, Caption 2 **11**. **17pt is treated as the body legibility floor.** **[reported]**

Weather's headline temperature is visibly far larger than Large Title — a bespoke display size, not a Dynamic Type style. Its exact point size is **[unverified]**; I found no first-party or credibly measured figure and will not invent one.

The structural lesson is the **ratio**, not the number: Weather runs an extreme jump from one hero numeral straight down to ~17pt supporting text, with almost nothing in between. There is exactly one thing to read first and everything else is explicitly subordinate. That is precisely the Bystander View brief.

**Layered depth.** Apple's stated principles are **Clarity, Deference, Depth** — "layers and motion convey hierarchy," and the UI "serves the content and never competes with it." **[reported]**
Weather implements this literally: an animated sky/condition backdrop at the base layer, content floating above it, controls above that. As of WWDC25 the control layer is **Liquid Glass** — a translucent material that "reflects and refracts its surroundings" and gives way to content. **[reported]**

**Consequence for us:** the camera preview is our base layer and it is *live and uncontrollable*. Apple's translucent-material approach is exactly wrong here — a translucent panel over live video produces text contrast that changes frame to frame and cannot be guaranteed. We take the *principle* (content floats above an environmental backdrop) and reject the *material* (translucency), substituting an opaque or near-opaque scrim. See §2.5.

**Motion.** Weather's motion is ambient and continuous (precipitation, cloud drift) rather than event-driven; the content layer itself is largely still. **[reported]**
Specific Apple duration/easing values: **[unverified]** — the HIG Motion page returned no body content and I found no first-party numeric table.

**Summary — Apple Weather**

| Dimension | Observed | Tag |
| --- | --- | --- |
| Spacing | 8pt grid with 4pt subdivisions; 44×44pt minimum tap target | [reported] |
| Type scale | Dynamic Type 11→34pt; bespoke oversized hero numeral above the scale | [reported] / [unverified] for the hero size |
| Colour | Condition-driven background gradient; content white/near-white over it | [reported] |
| Motion | Ambient, continuous, background-layer; content layer still | [reported] |
| Empty state | Not documented in sources found | [unverified] |

---

## 1.4 Apple Health — data density, card layout, colour as category

**Sourcing caveat:** as above, plus several sources here are independent redesign case studies rather than descriptions of shipped Apple UI. Numbers from those are **[reported] about a concept**, not about Apple's app, and are labelled inline.

**Colour as category index.** Health assigns a fixed hue per data category and repeats it on the category icon, the chart and the row — e.g. Activity is orange, Body Measurements is purple. **[reported]**
Activity Rings use three concentric rings with fixed meanings: red **Move** (calories), green **Exercise** (active minutes), blue **Stand**. **[reported]**
Sources: <https://appleinsider.com/inside/apple-health>, <https://medium.com/@cudzinovicam/apple-health-redesign-ui-ux-case-study-65401f78e0e9>

The critical property: **the hue is an index into a fixed, learnable taxonomy — it is never the sole carrier of a value.** A ring always pairs its colour with a numeral and a label; a category row always pairs its colour with an icon and a name. Colour speeds recognition for users who already know the taxonomy and is redundant for everyone else. That redundancy is the design pattern we adopt in §2.4.

**Card layout and density.** Health is a scrolling stack of cards: each card is one metric, with a title row, a large current value, a small trend chart and a chevron into detail. Density is managed by card internal padding and consistent gutters. **[reported]**
Third-party redesign case studies cite card gaps around **10px** and section padding around **20×36px**. **[reported — about a redesign concept, not Apple's shipped values]**. Directionally interesting only.

**Consequence for us:** the card pattern is right for Home (a stack of entry-point cards: Self View, Bystander View, vocabulary list, settings) but wrong for the recognition screens, which have exactly one thing to say and should not put it in a box competing with the camera feed.

**Summary — Apple Health**

| Dimension | Observed | Tag |
| --- | --- | --- |
| Spacing | 8pt grid; card gap ~10px, section padding ~20×36 | [reported — concept, not Apple spec] |
| Type scale | Dynamic Type; oversized numeral per card, ~17pt labels | [reported] |
| Colour | Fixed hue per category, always redundant with icon + label + numeral | [reported] |
| Motion | Ring fill animation on appear | [reported] |
| Empty state | Not documented in sources found | [unverified] |

---

## 1.5 Supporting standards used in Part 2

| Standard | What we take from it | Source |
| --- | --- | --- |
| Material 3 motion | Duration tokens (short 50/100/150/200, medium 250/300/350/400, long 450–600, extra-long 700–1000 ms) and easing curves: standard `cubic-bezier(0.2,0,0,1)`, standard-decelerate `cubic-bezier(0,0,0,1)`, standard-accelerate `cubic-bezier(0.3,0,1,1)`, emphasized-decelerate `cubic-bezier(0.05,0.7,0.1,1)`, emphasized-accelerate `cubic-bezier(0.3,0,0.8,0.15)`, linear only for indeterminate progress | <https://m3.material.io/styles/motion/easing-and-duration/tokens-specs> |
| WCAG 2.2 §1.4.3 / §1.4.11 | 4.5:1 normal text, 3:1 large text (≥18pt or ≥14pt bold) and non-text UI components; disabled controls exempt | W3C |
| WCAG 2.2 §1.4.1 | Colour must not be the only visual means of conveying information — the basis of §2.4 | W3C |
| Google Fonts vertical metrics guide | `LineGap` must be 0; `Use_Typo_Metrics` enabled; typical total vertical span ≈130% of UPM; non-Latin scripts may exceed it | <https://googlefonts.github.io/gf-guide/metrics.html> |
| Apple HIG (via secondary sources) | 17pt body legibility floor; 44×44pt minimum target; 8pt grid with 4pt subdivisions | <https://superdesign.dev/blog/apple-design-system> |

---

# PART 2 — THE PROPOSED DESIGN SYSTEM

Dark-theme-first. Android units: **dp** for space/size, **sp** for type.
Token naming convention: `category.role.variant`.

## 2.1 Spacing scale

Base unit **4dp**, following Linear's 4px discipline and Apple's 8pt-grid-with-4pt-subdivisions.

| Token | Value | Use |
| --- | --- | --- |
| `space.0` | 0dp | Reset |
| `space.1` | 4dp | Icon-to-label gap; inside chips |
| `space.2` | 8dp | Tight internal padding; between stacked labels |
| `space.3` | 12dp | Control internal padding (Linear's 8–12 band) |
| `space.4` | 16dp | **Default gutter.** Screen horizontal margin on compact width |
| `space.5` | 20dp | Card internal padding |
| `space.6` | 24dp | Between unrelated blocks; card-to-card gap |
| `space.7` | 32dp | Section separation |
| `space.8` | 48dp | Above/below the display word; major zone break |
| `space.9` | 64dp | Bystander View top/bottom breathing room |

**Rules**

- Only these values. No arbitrary numbers, no `space.4 + 2`.
- Screen horizontal margin = `space.4` (16dp). Bystander View overrides to `space.6` (24dp) — bigger type needs a bigger frame.
- Vertical rhythm between peer elements = `space.3`; between groups = `space.6`.
- **Minimum touch target 48×48dp** (Android), never smaller, regardless of the icon's visual size. Pad to reach it.
- Camera-overlay controls stay ≥ `space.6` (24dp) clear of screen edges so they survive gesture-nav insets.

## 2.2 Type scale

**Font stack**

| Layer | Family | Notes |
| --- | --- | --- |
| Latin / digits | **Inter** (variable) | Chosen over Roboto for tall x-height and unambiguous `1/l/I` and `0/O` — matters at a glance in Bystander View. Linear's use of Inter Variable is the precedent. |
| Ethiopic (Amharic) | **Noto Sans Ethiopic** | **Must be bundled in the APK.** Do not rely on the system font. See §2.6 — highest-risk item in this document. |
| Fallback | Roboto | System default; last resort only |

**Scale** — sizes in `sp` so they honour the OS font-size setting.

| Role | Token | Size | Weight | Line height | Letter-spacing | Use |
| --- | --- | --- | --- | --- | --- | --- |
| Display | `type.display` | **72sp** | 700 | **1.20** (86sp) | -0.02em | **The recognized word.** Bystander View primary. |
| Display small | `type.display.sm` | **40sp** | 700 | 1.20 (48sp) | -0.015em | Auto-shrink floor; Self View secondary line |
| Heading | `type.heading` | 28sp | 600 | 1.25 (35sp) | -0.01em | Screen titles; permission-request headline |
| Title | `type.title` | 20sp | 600 | 1.30 (26sp) | 0 | Card titles; Home entry-point labels |
| Body | `type.body` | 17sp | 400 | 1.45 (25sp) | 0 | Explanatory copy. 17 matches Apple's reported legibility floor. |
| Label | `type.label` | 15sp | 600 | 1.30 (20sp) | +0.01em | Buttons; status chips ("Listening", "Not sure") |
| Caption | `type.caption` | 13sp | 500 | 1.35 (18sp) | +0.02em | Timestamps; hints; secondary status |

Letter-spacing follows Linear's observed pattern: tighten as size grows, relax and go slightly positive below ~16sp.

### Why 72sp for display — the arm's-length calculation

Derived, not guessed. Human-factors guidance (ISO 9241-303 / ANSI-HFES 100 lineage) puts comfortable character height at roughly **22–25 arcminutes** of visual angle.

- Arm's length ≈ **600mm**
- 25 arcmin at 600mm → `600 × tan(0.4167°)` ≈ **4.4mm cap height**
- 1dp = 1/160 inch = **0.15875mm** → 4.4mm ≈ **27.5dp cap height**
- Cap height ≈ 0.72 × font size → **≈ 38sp minimum**

So **~38sp is the floor, not the target**. **72sp gives ~1.9× headroom** — which is what buys legibility in *bad lighting*, at an off-axis viewing angle, and for a presbyopic or low-vision reader. The 38sp floor is **[inferred]** from published human-factors thresholds; the 1.9× headroom is a deliberate design margin, not a standard. **Validate on a real device before locking.**

**Layout behaviour of the display word**

- Single line preferred. Auto-shrink stepwise `72 → 60 → 48 → 40sp`, never below `type.display.sm` (40sp).
- Below 40sp, wrap to two lines instead of shrinking further.
- **Never ellipsize the recognized word.** It is the entire payload of the app.
- Bystander View: pinch-to-scale on the display word, ±50% around current size, persisted — copying Live Transcribe's gesture control, the one that works mid-conversation.

**Mixed English + Amharic pairs** — see §2.6. Short version: **English on line 1 at `type.display`, Amharic on line 2 at `type.display`, both governed by one forced strut**, so the pair does not shift vertically as the script changes.

## 2.3 Colour palette

Six core tokens. Neutral hierarchy is produced by **opacity steps on `content.primary`**, following Linear — not by adding greys to the palette.

| # | Token | Hex | Role |
| --- | --- | --- | --- |
| 1 | `bg.base` | **#0B0D0F** | App canvas. Near-black, faintly cool. Non-camera screens. |
| 2 | `bg.surface` | **#171A1F** | One step up: cards, sheets, result panel over camera |
| 3 | `content.primary` | **#F4F6F8** | All primary text and icons, including the display word |
| 4 | `accent.live` | **#5AA9FF** | The **single** accent. Active/listening state, primary buttons, focus rings. Never introduce a second. |
| 5 | `state.uncertain` | **#FFB84D** | Low-confidence result; also generic caution |
| 6 | `state.error` | **#FF6B5A** | Errors, permission-denied, camera failure |

**Derived neutrals** (`content.primary` composited over `bg.base`) — use the opacity; ship the hex where a solid is required:

| Token | Opacity | Resolved hex | Contrast vs `bg.base` |
| --- | --- | --- | --- |
| `content.primary` | 100% | #F4F6F8 | **17.97:1** |
| `content.secondary` | 82% | #CACCCE | **12.09:1** |
| `content.tertiary` | 70% | #AEB0B2 | **8.95:1** |
| `content.muted` | 60% | #97999B | **6.81:1** |
| `content.disabled` | 45% | #747678 | 4.27:1 — **below 4.5:1; disabled text only** (WCAG-exempt). Never for live content. |
| `border.hairline` | 12% | #27292B | 1.33:1 — decorative separator only |
| `border.subtle` | 8% | #1E2022 | 1.19:1 — decorative only |

### Contrast ratios (computed from sRGB relative luminance, WCAG 2.x formula)

| Foreground | Background | Ratio | Verdict |
| --- | --- | --- | --- |
| `content.primary` #F4F6F8 | `bg.base` #0B0D0F | **17.97:1** | AAA (normal + large) |
| `content.primary` #F4F6F8 | `bg.surface` #171A1F | **16.10:1** | AAA |
| `accent.live` #5AA9FF | `bg.base` | **7.93:1** | AAA normal |
| `accent.live` #5AA9FF | `bg.surface` | **7.10:1** | AAA normal |
| `state.uncertain` #FFB84D | `bg.base` | **11.32:1** | AAA |
| `state.uncertain` #FFB84D | `bg.surface` | **10.15:1** | AAA |
| `state.error` #FF6B5A | `bg.base` | **6.96:1** | AA normal, AAA large |
| `state.error` #FF6B5A | `bg.surface` | **6.23:1** | AA normal, AAA large |
| `bg.base` #0B0D0F | on `accent.live` (filled button) | **7.93:1** | AAA |
| `bg.base` #0B0D0F | on `state.uncertain` (filled chip) | **11.32:1** | AAA |
| `bg.base` #0B0D0F | on `state.error` (filled chip) | **6.96:1** | AA normal, AAA large |

Every text pairing clears **AA (4.5:1)**; most clear **AAA (7:1)**. Only `content.disabled` falls below AA — deliberately, and only on disabled controls, which §1.4.3 exempts.

**Filled controls always use `bg.base` as the label colour, never white** — white on `accent.live` measures ~2.3:1 and fails.

### Colour usage rules

1. **One accent, ever.** `accent.live` is the only chromatic interactive colour. Adding a second is a system violation.
2. **Hue is an index, never a value.** Following Apple Health: colour may speed recognition of a state the user already knows, but the state must be readable without it.
3. **Never colour the display word by confidence.** The display word is always `content.primary`. This follows directly from Google's finding that layering confidence signals onto the transcript made it harder to read. Confidence lives in the surrounding *frame*, not in the text.
4. **No colour on the camera feed itself.** Chrome over live video is neutral plus the accent only.
5. Light theme is **out of scope for Checkpoint 0**. Dark is the product default. If added later, invert the neutral ramp and re-verify every ratio — the three chromatic tokens are tuned for dark backgrounds and will fail on white.

## 2.4 Confidence: visual treatment of the three contract states

**This section is bound to `docs/model_io_contract.md` §6.** That contract, not this document, owns the thresholds. It defines three states, and the UI must render exactly three:

| Contract state | Condition | Contract behaviour |
| --- | --- | --- |
| **HIGH** | `p_max >= 0.70` | show result, **speak it** |
| **LOW** | `0.45 <= p_max < 0.70` | show result, mark uncertain, **do not auto-speak** |
| **NO RESULT** | `p_max < 0.45` | stay in listening state — nothing is displayed |

The contract also requires the same argmax across **3 consecutive inference windows** before any result is emitted. That is the *model-side* anti-flicker gate. §2.4's dwell rule below is the *UI-side* gate; both apply.

**Rule: confidence is never encoded by colour alone.** HIGH and LOW differ on **five independent channels** — icon *shape*, text label, border treatment, underline and text opacity — so the distinction survives monochrome rendering, protanopia/deuteranopia/tritanopia, and glare.

| Channel | **HIGH confidence** | **LOW confidence** |
| --- | --- | --- |
| Display word colour | `content.primary` #F4F6F8 (100%) | `content.primary` at **70%** (#AEB0B2, 8.95:1 — still AAA) |
| Icon | **Filled** check, solid disc | **Outlined** question mark, hollow ring |
| Text label | **"Recognized"** | **"Not sure — sign again"** |
| Border | None | **4dp `state.uncertain` rule down the leading edge** of the result panel |
| Underline | None | **Dotted underline** beneath the word |
| Chip | `accent.live` fill, `bg.base` label | `state.uncertain` fill, `bg.base` label |
| TTS | **Speaks automatically, once** | **Does not auto-speak** (contract §6). Instead show a secondary button **"Speak anyway"** — `radius.pill`, `type.label`, `state.uncertain` outline, ≥48dp tall. Speaking stays available; it just requires a human decision. |
| Haptic | Single short confirm tick | Double light tick |

**No percentage is ever shown to the user.** A "61% confident" readout is not actionable by a shopkeeper or a nurse — and the numbers are provisional and get retuned at Checkpoint 3. The UI reads a state, never a score.

**NO RESULT is not an error state.** Below 0.45 the app stays in **listening** (§2.5) and shows nothing new. It must never flash an empty result panel, and must never display "unknown" or "???" — a wrong-looking answer is worse than no answer for a bystander who cannot verify it.

**Anti-flicker (hysteresis) — required, in addition to the contract's 3-window gate**

- A displayed result must remain on screen a **minimum 1200ms** before it can be replaced. This prevents the display word strobing between candidates, the failure mode Live Transcribe's "fresh text awaiting context" state exists to manage.
- The contract's ~2s capture window means there is a real, visible wait between signing and result. **The listening indicator must show that a window is in flight** — otherwise the user re-signs on top of a capture already in progress. This is the same job Live Transcribe's loudness meter does: report the input condition, not just "busy".
- TTS fires **once, on commit only**, and only for HIGH. Never on a provisional or repeated render of the same result.

## 2.5 UI states — required treatment

| State | Camera | Display area | Status chip | Accent |
| --- | --- | --- | --- | --- |
| **Idle** | Live preview, no overlay | `type.heading`: "Point at your hands and sign" | none | — |
| **Listening / recognizing** | Live preview | Empty, or last committed word at `content.disabled` 45% | `accent.live` chip, "Listening", slow pulse | `accent.live` |
| **High confidence** (`p_max ≥ 0.70`) | Live preview + `scrim.display` | Word at `type.display`, 100% | Filled-check chip, "Recognized" | `accent.live` |
| **Low confidence** (`0.45 ≤ p_max < 0.70`) | Live preview + `scrim.display` | Word at `type.display`, 70%, dotted underline, 4dp leading rule, **"Speak anyway"** button | Outlined-`?` chip, "Not sure — sign again" | `state.uncertain` |
| **No result** (`p_max < 0.45`) | Live preview | Unchanged — **remains in Listening**. Never flash an empty panel, never show "???" | Listening chip persists | `accent.live` |
| **No hand detected** | Live preview | `type.title` "No hands in view" + `type.body` cause hint ("Move back a little" / "Too dark") | Neutral chip, `content.muted` | — |
| **Permission denied** | **No camera surface at all** — full `bg.base` | `type.heading` "Camera access is off" + `type.body` explanation + primary button "Open Settings" | — | `state.error` on the icon only |
| **Error** | Full `bg.base` | `type.heading` + `type.body` cause + "Try again" primary button | — | `state.error` |

**The "no hand detected" state must name a cause.** Direct lift from Live Transcribe's noise-floor meter: a user who cannot hear — or cannot see their own framing — needs to know *why* it is not working. "Working…" is a dead end; "Too dark" is actionable. Minimum cause set: *no hands in frame*, *hands too far away*, *too dark*, *hands partly out of frame*.

### Self View is mirrored; Bystander View is not

Per `model_io_contract.md` §3.5, Self View renders a **mirrored** preview because users expect to see themselves as in a mirror. This is a design requirement, not an implementation detail, and it has one visible consequence: **any text or icon composited onto the preview must not be mirrored with it.** Mirror the video texture only, never the overlay layer. (The contract separately warns that handedness must come from MediaPipe's classifier, never from on-screen x-position — that is an ML/Flutter concern, but the mirrored preview it describes is the reason this UI rule exists.)

Bystander View is not mirrored: the reader is looking at the world, not at themselves.

### The scrim rule (critical, camera-specific)

The camera feed is an arbitrary, uncontrolled background. `content.primary` measures **19.38:1 over black** but only **1.08:1 over white** — a white wall, a window or a lab coat destroys the display word.

**Therefore: any text over the live preview sits on a scrim.**

| Token | Spec | Worst-case result |
| --- | --- | --- |
| `scrim.display` | `bg.base` at **≥85%** opacity behind the display word | composites to ~#303133 → `content.primary` at **12.02:1** even over pure white |
| `scrim.chrome` | `bg.base` at **72%** behind chips/controls | composites to ~#4F5152 → **7.37:1** over pure white |

- The scrim is a **solid alpha fill**, not a blur and not a translucent "glass" material. Apple's Liquid Glass approach is explicitly rejected here: a refractive material over live video yields text contrast that changes every frame and cannot be guaranteed.
- Bystander View may use a **fully opaque** `bg.surface` panel for the display word. Legibility outranks showing the camera to a reader who is not the one signing.
- Never place text directly on the preview with no scrim. Ever.

## 2.6 Amharic / Ethiopic — font and metrics risk

**Highest-risk item in this document for other workstreams. Read it.**

### 1. The font must be bundled

`Noto Sans Ethiopic` is **not guaranteed present on Android**. Ethiopic coverage varies by OEM, region and Android version. If it is missing, Amharic renders as **tofu (▯▯▯)** — a total failure of the app's core output, and one that will not reproduce on the dev machine or on most test devices.

**Required:** bundle `NotoSansEthiopic` (Regular + Bold at minimum, or the variable font) as an app asset and declare it explicitly. Do not rely on system fallback. **Owner: app/Flutter workstream.**
The face covers 505 characters across the Ethiopic, Ethiopic Extended, Ethiopic Extended-A and Ethiopic Supplement blocks, in 566 glyphs. **[verified]** — <https://notofonts.github.io/noto-docs/specimen/NotoSansEthiopic/>

### 2. Ethiopic requires complex text shaping

The script "needs software support for complex text layout (shaping)". **[verified]** — same source. Flutter's HarfBuzz-based engine handles this, but any path that bypasses full text layout — custom painters, canvas glyph drawing, texture atlases, bitmap caching of the display word — will break Amharic rendering. **Flag for anyone considering a custom-painted display word for performance.**

### 3. Vertical metrics — what is measured, and the practical fix

Direct measurement (`ftdump`) of both faces reports the **same** figures: **EM size 2048, text height 2789** → a natural line height of **≈1.362 × font size** for both Noto Sans (Latin) and Noto Sans Ethiopic. **[reported]** — <https://gist.github.com/jojo4u/0b9284abc03278559a5ccd8dc49d4c0e>

Google Fonts' own metrics guide requires `LineGap = 0` and `Use_Typo_Metrics` enabled across its families, with a typical total vertical span ≈130% of UPM, and notes that **non-Latin scripts may exceed that ratio** to avoid glyph collision. **[verified]** — <https://googlefonts.github.io/gf-guide/metrics.html>

**So the naive "Ethiopic is much taller" fear is not confirmed by measurement — but the risk is real for a subtler reason:**

- Our Latin face is **Inter**, not Noto Sans. Inter and Noto Sans Ethiopic are **different families with independently authored metrics**. Any line containing both, or any pair of stacked lines where one is Latin and one is Ethiopic, can resolve to **different line heights**, so **the layout shifts vertically when the recognized word changes**. At 72sp, a few percent of difference is several visible dp of jump — and it happens on *every recognition*, which is exactly the "jarring" outcome the brief prohibits.
- Ethiopic glyphs are **visually denser and wider** than Latin at the same nominal size, so an Amharic word may need auto-shrink where the English one did not. Whether Ethiopic needs a size adjustment for optical parity is **[inferred, unvalidated]** — I have no measured x-height comparison. **Do not apply a magic multiplier until it is measured on a real device.**

**Required mitigations (owned by the app workstream)**

1. **Force a strut** on the display block: a paragraph-level forced strut height so every line — Latin, Ethiopic or mixed — occupies exactly `1.20 × fontSize`. This makes line height a *design* decision instead of a *font* decision and removes the vertical-jump class of bug entirely.
2. **Set line height to 1.20 explicitly on every display/heading token.** Never inherit the font's natural ~1.362 — it is too loose at 72sp and it is the value that differs between families.
3. **Reserve a fixed-height display slot** sized for the tallest case, so English↔Amharic swaps never reflow surrounding layout.
4. **Test with real Amharic strings for all ~12 vocabulary words**, on a device that does *not* have system Ethiopic, plus at 200% OS font scale. Add to the QA checklist.
5. **Do not letter-space Ethiopic.** The `-0.02em` display tracking is tuned for Latin; negative tracking on an abugida damages legibility. Apply tracking to the Latin run only.

### 4. Layout of the bilingual pair

English on top, Amharic directly below at the same `type.display` size, separated by `space.2` (8dp) inside a single strut-governed block. Both at `content.primary`. Do not colour-differentiate the two languages — that would burn the single-accent rule for no informational gain.

## 2.7 Corner radius

Following Linear's tight cluster (6/12, never above 12) but scaled slightly for touch.

| Token | Value | Use |
| --- | --- | --- |
| `radius.xs` | 4dp | Status chip corners; cap on the 4dp uncertainty rule |
| `radius.sm` | 8dp | Buttons, inputs, small controls |
| `radius.md` | 12dp | Result panel, list rows |
| `radius.lg` | 16dp | Cards; bottom sheets (top corners only) |
| `radius.pill` | 999dp | Status chips ("Listening"), toggle pills, camera-flip FAB |

**Rules:** never exceed `radius.lg` on a rectangular container. Nested corners subtract — an element inside a 16dp container gets 12dp, not 16dp. Circular controls are circles, not large radii.

## 2.8 Elevation

Dark-theme elevation is **surface lightness + hairline border**, not shadow. Shadows are nearly invisible on #0B0D0F and only add haze.

| Token | Surface | Border | Shadow | Use |
| --- | --- | --- | --- | --- |
| `elev.0` | `bg.base` #0B0D0F | none | none | Page canvas |
| `elev.1` | `bg.surface` #171A1F | 1dp `border.hairline` | none | Cards, result panel, list rows |
| `elev.2` | `bg.surface` #171A1F | 1dp `border.subtle` | `0 4dp 12dp rgba(0,0,0,0.40)` | Bottom sheets, dialogs, snackbars — things that genuinely float |
| `elev.3` | `bg.surface` #171A1F | none | `0 8dp 24dp rgba(0,0,0,0.55)` | FAB / camera-flip button over the live preview |

Only `elev.2` and `elev.3` carry shadow. Everything else is border-and-step, per Linear.
Over the camera preview, the scrim in §2.5 replaces elevation entirely — do not stack a shadow on top of a scrim.

## 2.9 Motion

Curves and durations drawn from the Material 3 token set (§1.5), since this is an Android product.

**Easing tokens**

| Token | Curve | Use |
| --- | --- | --- |
| `ease.standard` | `cubic-bezier(0.2, 0, 0, 1)` | Default for anything that moves |
| `ease.enter` | `cubic-bezier(0.05, 0.7, 0.1, 1)` | Emphasized-decelerate. Elements arriving. |
| `ease.exit` | `cubic-bezier(0.3, 0, 0.8, 0.15)` | Emphasized-accelerate. Elements leaving. |
| `ease.linear` | `cubic-bezier(0, 0, 1, 1)` | Indeterminate progress only |

**Duration tokens**

| Token | ms | Use |
| --- | --- | --- |
| `dur.instant` | 100 | Colour/opacity flips, chip label swap |
| `dur.fast` | 150 | Icon changes, small controls, press states |
| `dur.result` | **220** | **The recognition result reveal** |
| `dur.normal` | 300 | Panel expand/collapse, sheet open |
| `dur.slow` | 400 | Full screen transitions |
| `dur.pulse` | 1600 | Listening-indicator loop period |

**Named transitions**

| Transition | Spec |
| --- | --- |
| **Result appears** | fade 0→1 + translateY **+8dp→0**, `dur.result` 220ms, `ease.enter`. Scale **0.98→1.00**. **No overshoot, no bounce, no elastic** — the result must land, not pop. |
| **Result replaced** | Cross-fade **180ms**, `ease.standard`. **No translate, no scale.** Motion on replacement reads as an alarm; only the glyphs change. |
| **LOW → HIGH on the same word** | Opacity 70%→100% over `dur.fast` 150ms; uncertainty rule and dotted underline fade out; chip cross-fades. **Position never changes** — the word must not re-animate just because confidence improved. |
| **Confidence changes** | Uncertainty rule and dotted underline fade in/out over `dur.instant` 100ms. The word itself does not move. |
| **Capture window in flight** | The ~2s capture window (contract §4) is shown as a determinate arc on the listening ring, `ease.linear`, filling once per window. Determinate, because the duration is known — a spinner would waste the one honest progress signal we have. |
| **Listening pulse** | `accent.live` ring, opacity 0.40↔1.00, `dur.pulse` 1600ms, ease-in-out, infinite. Slow and calm — a fast pulse reads as an error. |
| **Screen transition** | Shared-axis horizontal, `dur.slow` 400ms, `ease.standard` |
| **Permission / error appears** | Fade only, `dur.normal` 300ms. Never animate an error into place with movement. |

**Reduced motion — mandatory**

Honour the OS "Remove animations" setting (`MediaQuery.disableAnimations` on Flutter/Android). When it is on:

1. All **translate and scale** animations → **0ms** (snap to final position).
2. **Cross-fades are retained but capped at 100ms.** A hard cut between two different words at 72sp is *more* jarring than a short fade, not less. Opacity is not vestibular motion; keep it.
3. The **listening pulse stops.** Replace with a **static filled ring + the text "Listening"**. The state must remain legible — the animation was never the only carrier of that state.
4. **The state change itself is never suppressed.** Reduced motion removes movement, not information.
5. No parallax and no continuous ambient background motion anywhere in the app, under any setting. We take Apple Weather's *layering* idea, not its ambient animation.

## 2.10 Cross-workstream dependencies

Things in this document that other sub-agents must action or agree to.

| # | Item | Owner | Risk if ignored |
| --- | --- | --- | --- |
| D1 | **Bundle `NotoSansEthiopic` in the APK.** Ethiopic is not guaranteed on Android. | Flutter | **Highest risk in this doc.** Amharic renders as tofu (▯▯▯) on devices lacking the font. Will not reproduce on the dev machine — ships broken, silently. |
| D2 | **Forced strut on the bilingual display block** (§2.6). Inter and Noto Sans Ethiopic have independently authored metrics. | Flutter | Layout jumps vertically on every recognition when the script changes. |
| D3 | **No custom-painted / bitmap-cached display word.** Ethiopic needs complex text shaping. | Flutter | Amharic renders as broken or misordered glyphs if full text layout is bypassed for performance. |
| D4 | **LOW confidence does not auto-speak** — a "Speak anyway" button is required instead. | TTS / Flutter | Silent divergence from `model_io_contract.md` §6. |
| D5 | **Overlay layer must not be mirrored** with the Self View preview. | Flutter | Text renders backwards in Self View. |
| D6 | **Hand-presence / framing quality signal** must be exposed to the UI (no hands / too far / too dark / partly out of frame), not just a boolean. | ML | The "no hand detected" state degrades into an unactionable spinner — the exact failure Live Transcribe's noise-floor meter was built to prevent. |
| D7 | **Capture-window start/end events** must be exposed so the listening ring can show determinate progress for the ~2s window. | ML / Flutter | Users re-sign on top of a capture already in flight. |
| D8 | **Amharic strings for all ~12 locked vocabulary words** must be authored and reviewed by a native reader. | Orchestrator | Machine-translated Amharic in 72sp type is the most visible possible failure. |

## 2.11 Implementation checklist

- [ ] Bundle `NotoSansEthiopic` as an app asset and declare it in the font manifest — **do not rely on system fallback**
- [ ] Forced strut at `1.20 × fontSize` on the bilingual display block
- [ ] Fixed-height display slot; auto-shrink `72 → 60 → 48 → 40sp`, wrap below 40, **never ellipsize**
- [ ] Latin letter-spacing applied to the Latin run only — **no tracking on Ethiopic**
- [ ] `scrim.display` ≥85% and `scrim.chrome` 72% wherever text sits over the camera preview
- [ ] Confidence differentiated on ≥5 channels (icon shape, label text, border, underline, opacity) — **never colour alone**
- [ ] Three states rendered, matching `model_io_contract.md` §6: HIGH / LOW / NO RESULT
- [ ] LOW confidence shows "Speak anyway" and does **not** auto-speak
- [ ] NO RESULT stays in Listening — no empty panel, no "???"
- [ ] 1200ms minimum dwell before a displayed result can be replaced
- [ ] TTS fires once, on commit, HIGH only
- [ ] Self View preview mirrored; overlay layer **not** mirrored
- [ ] All touch targets ≥48×48dp
- [ ] Reduced-motion path implemented and tested
- [ ] Every "no hand detected" message names a cause
- [ ] QA: all ~12 vocabulary words in Amharic, on a device without system Ethiopic, at 100% and 200% OS font scale

---

## Sources

**Live Transcribe**

- Google Research — *Real-time Continuous Transcription with Live Transcribe*: <https://research.google/blog/real-time-continuous-transcription-with-live-transcribe/>
- Android Accessibility Help — *Use Live Transcribe*: <https://support.google.com/accessibility/android/answer/9158064>
- Android — Live Transcribe: <https://www.android.com/accessibility/live-transcribe/>
- Wikipedia — Live Transcribe: <https://en.wikipedia.org/wiki/Live_Transcribe>
- Android Police — How to use Google Live Transcribe: <https://www.androidpolice.com/google-live-transcribe-guide/>

**Linear**

- Identity Forge — *The Linear design system, read as constraints*: <https://identityforge.io/learn/linear-design-system>
- VoltAgent `awesome-design-md` — linear.app DESIGN.md: <https://github.com/voltagent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md>

**Apple (Weather, Health, HIG)**

- Superdesign — *Apple Design System Breakdown* (quotes HIG tables): <https://superdesign.dev/blog/apple-design-system>
- Apple HIG Typography (client-rendered; body not retrievable by fetch): <https://developer.apple.com/design/human-interface-guidelines/typography>
- Apple HIG Motion (client-rendered; body not retrievable by fetch): <https://developer.apple.com/design/human-interface-guidelines/motion>
- AppleInsider — Apple Health: <https://appleinsider.com/inside/apple-health>
- Apple Health Redesign UI/UX case study (third-party concept): <https://medium.com/@cudzinovicam/apple-health-redesign-ui-ux-case-study-65401f78e0e9>

**Standards and fonts**

- Material Design 3 — Easing and duration tokens: <https://m3.material.io/styles/motion/easing-and-duration/tokens-specs>
- Google Fonts — Vertical metrics guide: <https://googlefonts.github.io/gf-guide/metrics.html>
- Noto docs — Noto Sans Ethiopic specimen: <https://notofonts.github.io/noto-docs/specimen/NotoSansEthiopic/>
- Noto height metrics measurement gist: <https://gist.github.com/jojo4u/0b9284abc03278559a5ccd8dc49d4c0e>
- Flutter — `TextStyle.height`: <https://api.flutter.dev/flutter/painting/TextStyle/height.html>

All contrast ratios in §2.3 and §2.5 were computed from sRGB relative luminance using the WCAG 2.x formula, not estimated.
