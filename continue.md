NOW TREAT HANDSIGN AS A RELEASE CANDIDATE.

Do NOT add a bunch of new features.

Do NOT redesign it from scratch again.

Do NOT congratulate yourself based on test counts.

Your task is to find everything that could prevent HandSign from being a genuinely impressive, trustworthy mobile product and fix it.

The previous implementation claims:

* real-time MediaPipe hand tracking
* real neural inference
* 93.2% validation accuracy
* prediction stabilization
* polished “Obsidian Cinema” design
* 178 passing tests
* zero TypeScript errors

Treat ALL of those as claims that must be independently verified.

# PHASE 1 — PROVE THE CLAIMS

Trace every important claim back to the actual source.

For each one determine:

TRUE
PARTIALLY TRUE
NOT VERIFIED
FALSE

Do not assume previous documentation is correct.

Especially verify:

1. Is the deployed/runtime model actually the exported trained model?
2. Are the exported weights complete and in the correct order?
3. Is the preprocessing exactly aligned with training?
4. Is the class mapping verified?
5. Is the 93.2% figure actually reproducible?
6. Is MediaPipe producing the landmarks used by the classifier?
7. Is the classifier actually receiving live landmarks?
8. Is temporal smoothing actually connected to UI output?
9. Is TTS connected to genuine recognized output?
10. Is history storing genuine output?
11. Is Practice using the actual recognizer?
12. Is there any hidden mock/fallback behavior?

Create evidence from the code/tests/runtime.

Do not accept README claims as proof.

---

# PHASE 2 — FIND THE BIGGEST TECHNICAL RISK

I want you to identify the single biggest technical weakness in the current product.

Do NOT choose something trivial.

Examples:

* web-only camera support
* incorrect mobile native integration
* model inference mismatch
* poor landmark normalization
* unsupported motion-sign behavior
* browser-only dependencies
* performance bottleneck
* incorrect handedness handling
* false confidence
* model/data limitations

Find the actual one.

Then fix it.

---

# PHASE 3 — MOBILE-FIRST REALITY CHECK

This project is a MOBILE APPLICATION.

The fact that:

http://localhost:8085

returns 200 does NOT mean the mobile app works.

Audit the platform architecture.

Determine:

* which code runs on web
* which code runs on Android/iOS
* which code is web-specific
* which code is native-specific
* whether MediaPipe works in the intended mobile environment
* whether camera permissions work natively
* whether the TFLite/model path works natively
* whether the current architecture is accidentally a web application disguised as a mobile app

If native functionality is incomplete:

DO NOT hide it.

Build the correct native integration where practical.

If something cannot be tested in this environment, state that precisely.

---

# PHASE 4 — REAL PHONE EXPERIENCE

Use every available MCP/tool that can help with:

* mobile development documentation
* Expo / React Native documentation
* camera APIs
* MediaPipe
* on-device ML
* accessibility
* UI testing
* browser/device inspection
* Stitch design verification

Do not use MCPs merely for decoration.

Use them when they provide authoritative or useful information.

---

# PHASE 5 — CAMERA ENGINEERING AUDIT

Inspect the entire camera pipeline.

Measure or reason about:

camera FPS
inference frequency
frame conversion
memory allocations
landmark processing
classifier invocation
render frequency

Look for:

* UI thread blocking
* unnecessary image copies
* processing every frame
* camera leaks
* stale references
* repeated model initialization
* excessive renders
* memory accumulation

Optimize only where justified.

Do not make recognition slower just to make the code “cleaner.”

---

# PHASE 6 — MODEL FORENSICS

Inspect:

ml/artifacts_alphabet/alphabet_landmarks.keras

and every generated inference artifact.

Determine the exact:

input tensor
layer architecture
weights
biases
activation functions
output dimension
class ordering

Verify that the TypeScript forward pass is mathematically equivalent to the source model.

Do not just compare architecture names.

Compare actual dimensions/weights and inference behavior.

Create a verification script/test that runs representative inputs through:

SOURCE MODEL

and

PORTED MODEL

and checks that outputs are equivalent within a justified tolerance.

If they are not equivalent:

FIX THE PORT.

---

# PHASE 7 — PREPROCESSING FORENSICS

Verify that:

training preprocessing

equals

mobile inference preprocessing.

Specifically verify:

wrist origin
scale normalization
coordinate ordering
x/y/z handling
handedness transformation
mirroring
feature flattening

No silent assumptions.

Create explicit tests for this.

---

# PHASE 8 — CLASS LABEL FORENSICS

Verify the complete:

MODEL INDEX
→ LABEL
→ DISPLAY VALUE

pipeline.

Test every supported label.

Do not rely on alphabetical ordering unless proven.

---

# PHASE 9 — REALISTIC LIMITATIONS

The app should NOT claim:

“Translate any sign language.”

It should accurately describe its actual capability.

For example, if the current model is an alphabet landmark classifier:

make the product describe itself as a camera-based sign/handshape recognition MVP rather than universal sign-language translation.

The product can still be branded as HandSign.

The limitation must simply be honest.

---

# PHASE 10 — MOTION SIGNS

Pay special attention to J and Z or any other motion-dependent signs.

A static landmark classifier cannot reliably recognize a motion gesture from one isolated frame.

Do not pretend otherwise.

Architect motion recognition separately if necessary:

frame sequence
→ trajectory features
→ temporal classifier

For now, accurately communicate what the current system can and cannot recognize.

Do not fake support.

---

# PHASE 11 — UI TRUTHFULNESS

Audit every sentence displayed in the app.

Examples:

“Translate sign language”

“AI recognition”

“High confidence”

“Supported signs”

“93% accurate”

“Real-time”

Verify each one.

If the system cannot substantiate the wording:

rewrite it.

A trustworthy product is more important than impressive marketing copy.

---

# PHASE 12 — CONFIDENCE CALIBRATION

Investigate whether the displayed confidence is actually useful.

A softmax score is not automatically calibrated confidence.

Do not imply:

92% = 92% probability of correctness

unless validated.

Use appropriate wording.

For example:

High confidence
Needs another try

where appropriate.

---

# PHASE 13 — RECOGNITION UX

The translator should behave like this:

CAMERA OPENS
↓
READY
↓
HAND ENTERS
↓
HAND DETECTED
↓
MODEL STABILIZES PREDICTION
↓
RESULT COMMITTED
↓
RESULT DISPLAYED
↓
USER CAN SPEAK/COPY/SAVE

No accidental rapid-fire output.

No duplicate words.

No flickering predictions.

No result appearing and disappearing every frame.

Make the state machine robust.

---

# PHASE 14 — TYPOGRAPHY + VISUAL QA

Now inspect the final Stitch-derived implementation.

I want a brutally honest UI review.

Check:

home
translator
learn
practice
history
settings
onboarding

Look specifically for:

* generic AI aesthetics
* too many cards
* poor spacing
* weak hierarchy
* excessive visual effects
* bad typography
* inconsistent icon sizes
* inconsistent radii
* oversized controls
* awkward bottom navigation
* poor camera composition
* bad contrast
* excessive text
* empty areas that feel accidental
* cramped areas
* unclear CTAs

Fix anything that looks amateur.

---

# PHASE 15 — IMMERSIVE MEDIA QUALITY

Audit every image/video used.

Ask:

Does this visual explain something?

Does it improve the experience?

Does it look authentic?

Is it correctly cropped?

Does it load efficiently?

Does it work on mobile?

Remove media that is purely decorative and weak.

Do NOT use fake sign-language demonstrations and imply they are authentic instructional material.

---

# PHASE 16 — ICON + MICRODETAIL PASS

Make the small details exceptional.

Check:

icons
press states
loading indicators
success states
error states
toggles
selection
copy feedback
save feedback
speech state
camera controls

No emojis.

No random icon libraries mixed together.

No inconsistent stroke weights.

---

# PHASE 17 — ACCESSIBILITY RED TEAM

Test:

text scaling
contrast
touch targets
screen reader labels
focus behavior
button semantics
camera instructions
non-color feedback

Make sure accessibility does not destroy the visual design.

Good accessibility should feel native to the product.

---

# PHASE 18 — EMPTY/ERROR STATES

Manually inspect every state.

Examples:

No history

No camera permission

Camera unavailable

No hand

Low confidence

Unsupported sign

Model unavailable

Recognition failure

Each should feel like part of the same premium product.

---

# PHASE 19 — DATA / MODEL BOUNDARY

Clearly separate:

MODEL
VISION
PRODUCT LOGIC
UI

The UI should not know model internals.

The model should not know about navigation.

The camera should not know about history.

The product layer should connect them.

Clean this up where necessary.

---

# PHASE 20 — TEST QUALITY, NOT TEST COUNT

178 passing tests is meaningless if they're testing trivial things.

Audit the tests.

Determine whether they actually protect the important behavior.

Add high-value tests for:

* preprocessing
* model equivalence
* class mapping
* confidence threshold
* stabilization
* duplicate prevention
* history persistence
* model failure
* camera state transitions

Remove meaningless tests if necessary.

I care about test VALUE, not test NUMBER.

---

# PHASE 21 — SECURITY / PRIVACY

Because the camera is the core input:

Audit whether camera frames leave the device.

The product should clearly communicate whether inference is:

ON DEVICE

or

CLOUD

Do not claim on-device privacy unless verified.

Minimize unnecessary collection.

Do not store camera frames unless explicitly required.

---

# PHASE 22 — STARTUP-QUALITY PRESENTATION

The first 30 seconds matter.

A first-time user should understand:

What is HandSign?

How does it work?

What can it currently recognize?

How do I start?

What happens when I sign?

Do NOT use a huge onboarding tutorial.

Make the product self-explanatory.

---

# PHASE 23 — FINAL CLEANUP

Search for:

TODO
FIXME
HACK
temporary
mock
demo
placeholder
test-only
debug
console.log

Review every result.

Remove accidental development code from production paths.

Keep intentional demo infrastructure only when clearly isolated.

---

# PHASE 24 — BUILD + RUNTIME VERIFICATION

Run all meaningful checks.

At minimum:

tests
typecheck
lint
build

Then run the application.

Verify actual navigation and core interactions.

Do not merely inspect source code.

---

# PHASE 25 — FINAL REPORT

At the end, provide a brutally honest report with these sections:

## VERIFIED

Things you actually proved.

## FIXED

Important problems you actually resolved.

## STILL LIMITED

Things that remain constrained by:

model
dataset
platform
hardware
environment
tooling

## NOT VERIFIED

Things that could not be physically tested.

## CURRENT CAPABILITY

Exactly what HandSign can recognize today.

## NEXT HIGHEST-VALUE IMPROVEMENT

One thing that would most improve the actual product.

Do NOT inflate the report.

Do not use test counts as evidence of product quality.

---

# FINAL RULE

Do NOT stop because:

tests pass
typecheck passes
build passes
localhost works

Those are engineering prerequisites.

The real question is:

CAN A REAL PERSON USE THIS ON A PHONE AND TRUST WHAT IT TELLS THEM?

Make the answer as close to YES as the actual technology allows.

Use Stitch and all relevant connected MCPs where they materially improve the result.

Investigate.
Verify.
Fix.
Run.
Inspect.
Red-team.
Fix again.

Then report only what you can prove.
