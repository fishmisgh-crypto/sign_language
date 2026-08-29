You are rebuilding my project from scratch. Treat the existing implementation as unreliable and DO NOT assume that its folders, architecture, components, APIs, models, or previous output are correct.

## PROJECT

Build a REAL, modern MOBILE APP for:

# HANDSIGN — Hardware-Free Sign Language Translator

The core idea is to eliminate the need for physical sign-language sensing hardware such as flex sensors, sensor gloves, or external controllers.

Instead, the phone's camera should observe the user's hands and use computer vision / machine learning to recognize signs and translate them into text and, where appropriate, speech.

The result should feel like a serious startup-quality product, NOT a student CRUD app, demo website, generic AI dashboard, or template.

---

# FIRST: STOP AND AUDIT

Before writing significant new code:

1. Inspect the ENTIRE repository.
2. Show the actual existing directory tree.
3. Identify which files are useful and which are broken, irrelevant, duplicated, generated incorrectly, or architecturally wrong.
4. Identify the current mobile framework and verify that it is actually configured correctly.
5. Inspect package/config files.
6. Inspect the existing navigation.
7. Inspect every major screen/component.
8. Inspect the ML/CV implementation.
9. Inspect assets.
10. Check whether the existing code actually runs.
11. Check whether folders and imports correspond to real files.
12. Check whether dependencies are actually installed/compatible.
13. Check for placeholder implementations pretending to be functional.

Do NOT blindly preserve the existing architecture.

If the current structure is bad, DELETE/REORGANIZE it and create a clean architecture.

Do not create duplicate folders just because a previous implementation did.

After auditing, establish ONE canonical project structure and use it consistently.

---

# NON-NEGOTIABLE PRODUCT REQUIREMENT

This is a MOBILE APPLICATION.

Do not design this as a web dashboard and then squeeze it into mobile.

The UI must be designed specifically for phones.

The primary interaction is:

Camera → Hand detection → Landmark extraction → Sign recognition → Translation → Text/Speech

The user should NOT need:

* flex sensors
* sensor gloves
* Arduino
* Raspberry Pi
* external cameras
* wearable hardware
* physical controllers

The phone camera is the primary input.

---

# PRODUCT EXPERIENCE

The app should have a polished, modern, minimal interface comparable to a professionally designed consumer AI application.

Think:

* premium
* clean
* calm
* intuitive
* accessible
* modern
* purposeful
* excellent typography
* excellent spacing
* subtle motion
* strong visual hierarchy
* large touch targets
* clear feedback

Absolutely NO:

* random cards everywhere
* cluttered dashboards
* childish gradients
* giant meaningless buttons
* excessive borders
* inconsistent spacing
* default template screens
* fake statistics
* unnecessary UI elements
* generic “AI” decorations
* desktop-looking layouts
* 2010-era mobile design
* placeholder lorem ipsum
* screens that exist only because an AI generated them

Every screen must have a reason to exist.

---

# CORE USER FLOW

The primary flow should be extremely simple:

OPEN APP
↓
HOME
↓
START TRANSLATION
↓
CAMERA OPENS
↓
USER POSITIONS HAND IN FRAME
↓
APP DETECTS HAND
↓
APP SHOWS VISUAL FEEDBACK
↓
SIGN IS RECOGNIZED
↓
TRANSLATED TEXT APPEARS
↓
USER CAN SPEAK / COPY / CLEAR / SAVE

The user should understand how to use the app without reading a manual.

---

# REQUIRED SCREENS

## 1. Splash / Launch

Very short, polished launch screen.

Do not make it unnecessarily long.

---

## 2. Onboarding

Only if genuinely useful.

Explain the central value proposition:

“Translate sign language using your phone camera — no special hardware required.”

Show the basic process visually:

Camera → Recognize → Translate

Do not make onboarding a 10-page slideshow.

---

## 3. Home

The home screen should immediately communicate the primary action.

Example conceptual hierarchy:

HANDSIGN

“Translate sign language with your camera.”

[ Start Translating ]

Secondary actions can include:

History
Learn
Settings

But the translation action must dominate.

---

# 4. TRANSLATOR — MOST IMPORTANT SCREEN

This is the centerpiece of the application.

The camera interface needs to feel like a real computer-vision product.

Requirements:

* live camera preview
* hand-position guidance
* visible detection state
* landmark visualization when useful
* recognition status
* translated output
* confidence indicator
* clear feedback when no hand is detected
* clear feedback when the hand is incorrectly positioned
* capture/recognition state
* ability to pause
* clear translation
* text-to-speech
* copy result
* save translation

Example states:

“No hand detected”

“Move your hand into the frame”

“Hand detected”

“Recognizing…”

“Sign recognized”

“Low confidence — try again”

Do not fake these states with random animations. They must correspond to actual application state.

---

# 5. TRANSLATION RESULT

The recognized sign should appear in a prominent, readable area.

Example conceptual UI:

Recognized sign

HELLO

Confidence
92%

Then actions:

Speak
Copy
Save
Clear

The UI should remain usable while the camera is active.

---

# 6. HISTORY

Store previous translations locally.

Each record can contain:

* recognized sign/phrase
* translated text
* timestamp

Keep this simple and useful.

Do not create an overengineered backend unless genuinely necessary.

---

# 7. LEARN / PRACTICE

Create a learning area where users can see supported signs.

For each supported sign:

* sign name
* visual reference
* short explanation
* practice option

This is especially useful because the MVP will initially support a defined vocabulary rather than pretending to understand every possible sentence.

---

# 8. SETTINGS

Include useful settings only.

Examples:

* speech on/off
* speech speed
* detection confidence threshold
* camera preferences
* language
* accessibility settings
* clear history

Do NOT create meaningless settings.

---

# MACHINE LEARNING / COMPUTER VISION

This is NOT supposed to be a fake frontend.

The computer-vision architecture must be real.

Design the ML pipeline as:

Camera frame
↓
Hand detection
↓
Hand landmark extraction
↓
Feature preprocessing
↓
Sign classification
↓
Temporal smoothing / prediction stabilization
↓
Translation result

Use an appropriate mobile-friendly hand tracking / landmark solution.

The model should be capable of operating efficiently on a phone.

Do NOT pretend that a classifier trained on arbitrary fake data is production-ready.

---

# VERY IMPORTANT: DATASET HONESTY

Do NOT invent a dataset.

Do NOT claim that a model supports signs that it has never been trained to recognize.

Do NOT hard-code fake predictions and present them as machine learning.

Do NOT create fake confidence values.

Do NOT create a fake “AI translation” button that randomly returns words.

If a real trained model is unavailable, build the architecture so a real model can be inserted cleanly and create a clearly labeled development/demo mode.

The app must ALWAYS distinguish between:

DEMO / MOCK MODE

and

REAL MODEL MODE

Never deceive the user.

---

# MVP STRATEGY

Do NOT try to solve unrestricted natural-language sign-language translation immediately.

Create a strong MVP using a clearly defined vocabulary.

For example, support a limited number of signs initially, such as:

HELLO
THANK YOU
YES
NO
PLEASE
HELP
GOOD
BAD
STOP
COME
GO
WATER
FOOD
LOVE
SORRY

Choose the vocabulary based on what can actually be trained and validated.

The architecture must allow the vocabulary to expand later.

The system should eventually support:

single signs
→ sequences
→ phrases
→ continuous signing

But do not pretend the MVP already solves all three.

---

# MODEL DESIGN

Evaluate reasonable approaches rather than blindly selecting one.

Potential architecture:

MediaPipe-style hand landmarks
+
ML classifier

Possible classifiers:

* Random Forest
* XGBoost
* SVM
* small neural network
* temporal neural model for sequences

Choose based on:

* mobile performance
* latency
* dataset size
* accuracy
* inference cost
* implementation complexity

Explain the decision briefly in the project documentation.

For continuous sign recognition, consider temporal modeling instead of treating every frame independently.

Use temporal smoothing/debouncing so the same gesture isn't repeatedly translated every frame.

Example:

HELLO
HELLO
HELLO
HELLO

should become:

HELLO

not four separate translations.

---

# ARCHITECTURE

Create a clean separation between:

UI
Navigation
Camera
Vision
ML inference
Translation
Storage
Text-to-speech
Settings

Do not put everything in one giant screen.

Use reusable components.

Use meaningful file names.

Use one source of truth for application state.

Avoid unnecessary abstraction.

Do not create 50 files to implement a simple screen.

---

# PROJECT STRUCTURE

Choose the appropriate structure based on the actual framework already present.

DO NOT fabricate a structure before inspecting the repository.

The final structure should clearly separate concepts such as:

app/
features/
components/
services/
vision/
ml/
storage/
assets/
utils/

The exact folders should reflect the chosen framework and architecture rather than blindly copying this example.

Every imported file must actually exist.

Every dependency must actually be installed.

Every path must be verified.

---

# MOBILE ENGINEERING

The application must:

* handle camera permissions correctly
* handle permission denial
* handle camera lifecycle
* avoid memory leaks
* avoid unnecessary frame processing
* avoid freezing the UI
* maintain responsive interaction
* handle different phone aspect ratios
* work in portrait mode properly
* provide useful loading/error states
* gracefully handle missing model files
* gracefully handle unsupported devices where applicable

Camera processing should NOT block the UI thread.

Do not process every camera frame if the model cannot handle it.

Use appropriate throttling/frame sampling.

---

# ACCESSIBILITY

The application should be usable by a wide range of users.

Include:

* readable typography
* sufficient contrast
* meaningful labels
* large touch targets
* visual + textual feedback
* screen-reader-friendly labels where supported

Do not rely only on color to communicate status.

---

# VISUAL DESIGN SYSTEM

Create a coherent design system BEFORE building all screens.

Define:

Typography
Spacing
Corner radius
Buttons
Cards
Inputs
Icons
Bottom navigation
Camera overlays
Status indicators
Modal/dialog behavior

Use a small consistent visual language.

Do not randomly style every screen.

The result must feel like ONE product.

---

# ANIMATIONS

Use motion deliberately.

Examples:

* subtle camera detection animation
* recognition transition
* result appearance
* navigation transitions
* loading states

Animations should communicate state.

Do not animate everything.

---

# ERROR HANDLING

Handle real situations such as:

No camera permission
No camera available
No hand detected
Multiple hands detected
Hand outside frame
Low confidence
Model unavailable
Unsupported sign
Processing failure
Storage failure

Use useful human-readable messages.

Never show raw stack traces to the user.

---

# TESTING

Do not stop after writing code.

Run:

* dependency validation
* type checking
* linting
* unit tests where appropriate
* build
* platform-specific checks
* import/path verification

Test the main user flow.

Fix errors instead of merely reporting them.

Do not say “works” unless you actually verified it.

---

# DESIGN QUALITY BAR

Before considering the project complete, compare the result against this standard:

Could this reasonably be shown as an early startup prototype?

Does the first screen immediately communicate what the app does?

Does the translator screen look like a real computer-vision product?

Is the camera interaction intuitive?

Does the app feel coherent?

Are spacing and typography consistent?

Does every button actually do something?

Is the ML functionality real or explicitly marked as demo mode?

Are there obvious AI-generated/template-looking screens?

Would a professional mobile developer be embarrassed by the UI?

If the answer to any of these is yes, keep improving it.

---

# CRITICAL RULE: DO NOT HALLUCINATE IMPLEMENTATION

Never claim:

“implemented”

“working”

“trained”

“integrated”

“tested”

unless you actually performed and verified that work.

Never invent:

* files
* folders
* APIs
* models
* datasets
* dependencies
* test results
* performance metrics

When something cannot currently be implemented because a required model/dataset/API is missing, say exactly what is missing and build the cleanest real integration point for it.

---

# DEVELOPMENT PROCESS

Work in this order:

PHASE 1
Repository audit and architecture decision.

PHASE 2
Clean project structure.

PHASE 3
Design system.

PHASE 4
Navigation and core screens.

PHASE 5
Camera integration.

PHASE 6
Hand detection / landmark pipeline.

PHASE 7
Real ML integration.

PHASE 8
Translation result + text-to-speech.

PHASE 9
History + learning.

PHASE 10
Testing, optimization, polish.

Do not build everything simultaneously and leave half-finished code everywhere.

---

# IMPORTANT: DO NOT ASK ME TO FIX THE PROJECT FOR YOU

You are the implementation agent.

Inspect the repo, reason about it, make the architectural decisions, write the code, test it, and fix it.

Do not repeatedly stop and ask me questions that you can resolve from the repository or reasonable engineering judgment.

When a decision genuinely requires user input, choose the most sensible default and continue.

---

# OUTPUT DISCIPLINE

Do not dump massive explanations after every file.

Keep commentary focused on:

1. What you discovered.
2. What is wrong.
3. What you changed.
4. What is verified.
5. What remains genuinely blocked.

The actual product quality matters more than verbose explanations.

---

# FINAL REQUIREMENT

I would rather have:

A polished, genuinely functional MVP supporting 10–20 well-defined signs

than:

A huge fake system claiming to translate all sign language.

Build something REAL.

Start by auditing the repository now.

Do NOT start generating random replacement files until you understand the actual project structure.
