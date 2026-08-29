Now I want a SECOND-PASS PRODUCT QUALITY REBUILD.

The core functionality and architecture are much closer, but do NOT assume the current UI is good enough just because tests pass.

I want you to critically inspect the actual application and raise the visual/product quality substantially.

# IMPORTANT: USE MY CONNECTED MCPs

You have access to the MCPs/tools I connected to this environment.

YOU ARE AUTHORIZED TO USE THEM.

When an MCP can materially improve the result, USE IT.

Especially use connected MCPs for things such as:

* UI/UX research
* design references
* component/documentation lookup
* current framework documentation
* icon/asset discovery
* accessibility guidance
* mobile design patterns
* implementation assistance
* testing/browser inspection
* debugging
* code analysis
* visual QA

Do NOT limit yourself to the tools you already used.

Do NOT say “I can't access the MCPs” unless you actually verified that.

First inspect which connected MCPs are available and determine which ones are useful for this project.

Use the appropriate MCP rather than reinventing something poorly.

However:

DO NOT blindly copy external designs.

Use references for design quality and engineering guidance, then create an original HandSign interface.

---

# HARD RESET THE UI STANDARD

I do NOT want:

“technically correct but ugly”

I do NOT want:

“developer dashboard”

I do NOT want:

“AI-generated collection of cards”

I do NOT want:

“looks like a beginner made it”

I want:

A coherent, premium, modern mobile product.

The current implementation should be treated as a starting point, NOT the final design.

---

# FIRST: VISUAL AUDIT

Before modifying the UI, inspect the application screen-by-screen.

Review:

HOME
TRANSLATOR
LEARN
PRACTICE
HISTORY
SETTINGS
ONBOARDING

Also inspect:

navigation
buttons
cards
typography
icons
spacing
camera overlays
empty states
loading states
error states
animations
dark/light behavior
safe areas

Look for:

* visual clutter
* excessive cards
* inconsistent spacing
* inconsistent corner radii
* weak hierarchy
* bad typography
* excessive text
* unnecessary controls
* cheap-looking gradients
* inconsistent iconography
* awkward navigation
* poor camera composition
* poor information density
* redundant UI
* placeholder-looking components
* desktop-style layouts
* generic AI aesthetics

Be brutally critical.

Do not praise your own previous implementation.

---

# DESIGN DIRECTION

HandSign is a COMPUTER-VISION PRODUCT.

The camera and hand should be the visual identity of the app.

The design should communicate:

technology
clarity
trust
accessibility
human interaction
simplicity

The UI should NOT scream:

“AI TEMPLATE”

The app should feel like a focused consumer technology product.

Think product design first, engineering second.

---

# CREATE A REAL DESIGN SYSTEM

Before doing another large UI pass, establish a coherent design system.

Define and consistently apply:

## Typography

Create a clear hierarchy:

Display
Heading
Subheading
Body
Caption
Labels

Choose appropriate system/mobile fonts unless a better already-installed option exists.

Typography should create hierarchy without requiring huge font sizes.

---

## SPACING

Use a consistent spacing scale.

No arbitrary values scattered through every component.

---

## CORNERS

Choose a small set of corner radii.

Do not make every element a different shape.

---

## SURFACES

Use a clear hierarchy between:

background
primary surface
secondary surface
interactive surface
selected surface

Avoid making everything into a card.

---

## ICONOGRAPHY

Use one coherent icon system.

Do NOT mix random Unicode symbols, emojis, platform icons, and unrelated icon styles.

Buttons should have intentional icons.

---

# HOME SCREEN REDESIGN

The Home screen should be dramatically simplified.

Primary objective:

GET THE USER INTO TRANSLATION.

A possible hierarchy:

HANDSIGN

“Sign language,
through your camera.”

Large, visually important translation entry point.

[ Start translating ]

Then perhaps:

Recent translation

Daily sign

Learn

But only if these genuinely improve the experience.

Do NOT overcrowd the home screen.

Do NOT add fake statistics.

Do NOT add meaningless “AI insights”.

---

# TRANSLATOR SCREEN — HIGHEST PRIORITY

Spend the most design effort here.

This is the product.

The camera should occupy most of the screen.

The user should immediately understand:

Where to put their hand
Whether the hand is detected
Whether recognition is occurring
What the recognized sign is

The interface should feel sophisticated without being complicated.

Consider:

subtle reticle
soft edge treatment
minimal camera controls
clear recognition state
well-positioned result panel
strong hierarchy
small but meaningful status indicators

The hand skeleton should look intentional and polished.

Do not make the landmark visualization look like debugging software.

---

# TRANSLATOR INTERACTION

Design the states carefully.

STATE 1:

No hand.

Visual:

simple guidance.

Text:

“Place your hand inside the frame.”

STATE 2:

Hand detected.

Text:

“Hold steady.”

STATE 3:

Recognition.

Text:

“Recognizing…”

STATE 4:

Successful recognition.

Show:

HELLO

Then:

Speak
Copy
Save

STATE 5:

Low confidence.

Give useful guidance.

Do NOT dump technical ML information on the user.

---

# RESULT PANEL

The translated result should feel important.

Do not make it look like a generic card.

Consider a strong bottom-sheet/result-surface interaction.

The result should appear smoothly.

The result must not unnecessarily obscure the hand/camera.

---

# LEARN EXPERIENCE

Redesign Learn as a genuine learning experience.

Not:

grid of random cards.

Think:

supported signs
categories
search
clear sign previews
practice CTA

Make discovering signs easy.

Use meaningful visual grouping.

---

# PRACTICE MODE

Make Practice feel like an actual feature.

Possible flow:

Choose sign
↓
Camera opens
↓
Show target
↓
User performs sign
↓
Model evaluates
↓
Feedback
↓
Success / retry

The user should know:

What sign they are practicing
What they should do
How well they did

Avoid fake gamification.

Do not add pointless streaks, XP, badges, or leaderboards.

---

# HISTORY

Keep it minimal.

The purpose is:

remember translations.

Use:

date/time
translated result
quick actions

Do not turn it into a dashboard.

---

# SETTINGS

Make Settings feel native and simple.

Group related options logically.

Avoid huge custom cards for every setting.

Use appropriate mobile patterns:

toggles
segmented controls
sliders
navigation rows

---

# NAVIGATION

Critically evaluate whether five tabs are actually necessary.

Do NOT keep a navigation element merely because a previous plan said five tabs.

Use the architecture that provides the best experience.

However, do not remove important functionality merely to make the UI smaller.

Navigation should feel intentional and balanced.

---

# MOTION

Add subtle motion where it improves comprehension.

Examples:

camera state transitions
recognition result appearance
navigation transitions
practice feedback
button feedback

Do NOT animate everything.

Motion must communicate state, not decoration.

---

# MICROINTERACTIONS

Polish:

pressed states
loading
success
failure
selection
copy feedback
save feedback
speech feedback

Small details matter.

---

# EMPTY / LOADING / ERROR STATES

These must look designed, not like raw engineering states.

For example:

No history yet

should look intentional and guide the user toward translation.

Same for:

No camera permission
No model
No supported sign
No saved signs

---

# ACCESSIBILITY PASS

Perform a real accessibility pass.

Check:

touch target sizes
contrast
text scaling
semantic labels
screen reader meaning
focus behavior where relevant
color-independent status
camera feedback clarity

Use connected MCP/reference tools where useful.

---

# REAL DEVICE THINKING

Do NOT design only for a desktop browser.

Think about:

one-handed use
thumb reach
camera safe areas
notches
status bar
bottom gesture area
small phones
large phones

Controls should be positioned naturally for a phone.

---

# REMOVE GENERIC AI UI

Aggressively remove anything that exists simply because an AI commonly generates it.

Delete/rework:

unnecessary cards
fake metrics
decorative charts
meaningless badges
unnecessary pills
random gradients
excessive glass
redundant labels
visual noise
fake personalization
fake system status
fake analytics

When in doubt:

REMOVE IT.

---

# REAL ASSETS

Inspect the project's existing visual assets before replacing anything.

Reuse assets that genuinely improve the product.

If the project needs better icons, illustrations, or references and an MCP can provide them, use it appropriately.

Do NOT use random stock imagery just to fill empty space.

---

# DO NOT BREAK FUNCTIONALITY

During the visual redesign:

KEEP:

camera functionality
hand detection
landmarks
classifier
prediction smoothing
TTS
history
practice
settings
model integration

Do not sacrifice functionality for screenshots.

---

# VERIFY EVERY SCREEN

After redesigning:

run the application.

Inspect every major screen.

Do not assume compilation = good UI.

Verify:

Home
→ Translate
→ Camera
→ Recognition
→ Result
→ Save
→ History

and:

Learn
→ Practice
→ Camera
→ Feedback

and:

Settings

---

# USE VISUAL QA

Use any connected browser/UI/testing MCP that is available to inspect the running application visually.

Look for:

overflow
clipping
misalignment
bad spacing
broken navigation
unexpected scroll
buttons too small
text wrapping
camera layout problems
dark-mode problems

Fix what you find.

---

# ENGINEERING QUALITY

Keep the code clean while redesigning.

Do not create a giant component.

Do not create hundreds of tiny pointless components.

Extract components where reuse or clarity genuinely benefits the architecture.

Remove dead code after the redesign.

Do not leave abandoned old UI implementations in the repository.

---

# NO FAKE CLAIMS

Again:

Do not claim a feature is working unless you verified it.

Do not claim visual QA happened unless you actually inspected the running application.

Do not invent performance numbers.

Do not invent model accuracy.

Do not claim universal sign-language translation.

Be exact.

---

# FINAL STANDARD

Before finishing, compare the result against this question:

“If I showed this application to a professional product designer, would they immediately see intentional product design, or would they see AI-generated UI scaffolding?”

If they would see scaffolding:

REDESIGN IT.

Do another pass.

Do not stop at “good enough.”

The most important thing is that the final product feels like one coherent application rather than a collection of generated screens.

Use the MCPs available to you when they materially help.

Inspect.
Research where useful.
Implement.
Run.
Visually inspect.
Fix.
Repeat until the result is genuinely polished.
