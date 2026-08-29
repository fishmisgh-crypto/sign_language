STOP CODING FOR A MOMENT.

The current implementation is technically progressing, but the visual design is not at the quality level I want.

I want you to treat this as a PRODUCT DESIGN REBUILD, not another UI polish pass.

# USE GOOGLE STITCH

You have access to the Stitch MCP / connected tooling where available.

USE IT.

Do not merely mention Stitch.

Use Stitch to explore and develop the visual direction for HandSign before implementing the redesign.

Use the available Stitch integration/MCP to:

1. Generate multiple high-fidelity mobile design directions.
2. Explore different visual compositions.
3. Iterate on the designs.
4. Compare the resulting directions.
5. Select the strongest direction.
6. Extract/establish the design system.
7. Implement that design into the actual application.

Do not blindly copy the Stitch output.

The goal is to use Stitch as the DESIGNER and the coding environment as the ENGINEERING IMPLEMENTATION.

---

# DESIGN GOAL

HANDSIGN should look like a top-tier modern mobile application.

Not:

* a school project
* a developer dashboard
* an AI-generated CRUD app
* a generic SaaS dashboard
* a collection of cards
* a template
* a “glassmorphism everywhere” experiment

I want an interface that looks intentionally art-directed.

Think:

premium consumer app
+
computer vision
+
accessibility
+
human-centered technology

The visual identity should be recognizable even before the user reads the name.

---

# IMPORTANT: EXPLORE FIRST

Use Stitch to create at least 3 genuinely different visual directions.

For example:

DIRECTION A
Editorial / cinematic / minimal

DIRECTION B
Futuristic computer-vision / spatial

DIRECTION C
Warm human-centered accessibility / premium

These are examples only.

Create your own directions based on what makes sense for HandSign.

Do NOT make three slightly different versions of the same card layout.

The compositions should actually differ.

Then critically evaluate them.

Choose the strongest one.

Do not choose based on which one is easiest to code.

Choose based on:

* product clarity
* visual quality
* originality
* mobile usability
* emotional impact
* accessibility
* suitability for camera-based interaction
* startup/presentation quality

---

# USE VISUAL REFERENCES INTELLIGENTLY

Research current high-quality mobile product design patterns using the connected MCPs/tools available to you.

Look at what makes exceptional modern apps feel exceptional:

* typography
* composition
* motion
* imagery
* navigation
* information hierarchy
* interaction patterns
* depth
* responsive surfaces
* microinteractions

Do not copy any one app.

Extract principles.

Then create an ORIGINAL HandSign visual language.

---

# IMMERSIVE VISUALS

I specifically want the application to make better use of imagery/video where it improves the experience.

But do NOT randomly add images everywhere.

Use immersive visuals strategically.

Potential examples:

HOME:

A cinematic visual showing hands performing a sign, integrated naturally into the hero.

LEARN:

Large visual sign demonstrations rather than tiny generic thumbnails.

ONBOARDING:

Immersive visual storytelling showing:

hand
→ camera
→ recognition
→ translation

PRACTICE:

Visual reference for the target sign.

The imagery should feel integrated into the UI rather than pasted into cards.

---

# VIDEO

Where supported by the application/platform, investigate using short looping visual demonstrations for sign examples.

The goal is NOT to create a video-heavy app.

The goal is:

show the user what a sign looks like naturally.

For example:

Learn → HELLO

could present an elegant visual demonstration rather than a static placeholder image.

If actual sign-language video assets are not available, DO NOT fabricate real-world sign demonstrations and label them as authentic.

Use clearly appropriate/generated visual assets only where you can do so honestly.

---

# HOME SCREEN — REINVENT IT

Do not keep the current generic home layout simply because it exists.

Design the home screen from scratch.

The first impression should be memorable.

Possible conceptual structure:

HANDSIGN

A powerful one-line value proposition.

Then an immersive visual.

Then the primary CTA:

START TRANSLATING

Below that, intelligently introduce:

recent translation
learn
practice

Only where those elements genuinely improve the experience.

The screen should breathe.

Do not cram it.

---

# TRANSLATOR — MAKE THIS THE HERO

This screen deserves the highest design investment.

The camera should feel immersive.

Do NOT put a camera inside a boring rectangular card surrounded by six other cards.

Think:

full-bleed camera
+
precise computer-vision overlay
+
minimal controls
+
beautiful result transition

The experience should feel almost spatial.

The hand is the central object.

The UI should respond to the hand.

---

# CAMERA UI

Design a sophisticated visual system for:

NO HAND
HAND DETECTED
TRACKING
RECOGNIZING
RECOGNIZED
LOW CONFIDENCE

Instead of changing random text on a card, let the interface itself communicate state.

Examples:

subtle reticle transformation
landmark glow
edge/outline changes
small motion cues
result surface emergence
tactile feedback where appropriate

Keep it restrained.

---

# RESULT EXPERIENCE

When the model recognizes:

HELLO

the result should feel like a moment.

Not:

“Prediction: HELLO”

Create a beautiful transition from:

camera
→ recognition
→ translated result.

Then provide:

Speak
Copy
Save

The result should remain connected visually to the live camera context.

---

# LEARN — MAKE IT VISUAL

The learning experience should not be a boring grid.

Use:

large visual previews
categories
search
progressive disclosure
clear sign names
practice CTA

Consider editorial-style layouts where appropriate.

The visual hierarchy should encourage exploration.

---

# PRACTICE — MAKE IT FEEL LIKE A REAL FEATURE

Target sign:

HELLO

Visual reference

↓
User performs sign
↓
Camera detects hand
↓
Model evaluates
↓
Feedback

Feedback should be elegant.

Do NOT use cheesy:

“+10 XP”
“🔥 STREAK”
“LEVEL UP!”

unless there is a genuine product reason.

Keep it mature.

---

# HISTORY

Make History feel like a polished timeline, not a database.

Focus on:

recognized phrase
time
quick actions

Good empty state.

Minimal UI.

---

# NAVIGATION

Use the minimum navigation necessary.

Do not automatically preserve a five-tab bar.

Ask:

“What are the 3–4 destinations a user genuinely needs?”

Navigation should be visually quiet.

The Translator should remain the primary action.

---

# DESIGN SYSTEM

After selecting the Stitch direction, establish the actual design system.

Create a coherent DESIGN.md or equivalent design-system specification if appropriate.

Include:

brand concept
color roles
typography
spacing
surface hierarchy
corner radii
elevation
iconography
motion
accessibility
component rules
camera-state rules
image/video rules

The design system should explain WHY each choice exists, not merely list hex codes.

Then implement it consistently.

---

# COLOR

Do not default to generic:

black + neon purple AI gradient.

Explore something more distinctive.

The palette needs to work with:

camera footage
skin/hand visibility
accessibility
dark environments
light environments

Make sure the interface never reduces hand visibility.

---

# TYPOGRAPHY

Typography should be a major part of the visual identity.

Use:

strong hierarchy
careful line lengths
intentional weights
generous spacing

Avoid oversized text simply to make the screen look “modern.”

---

# IMAGERY + UI COMPOSITION

I want more sophisticated compositions than:

headline
↓
card
↓
card
↓
card
↓
button

Use:

full-bleed media
layering
editorial composition
floating controls
overlapping surfaces
progressive disclosure
large visual moments
intentional whitespace

—but only where appropriate.

Do not turn everything into floating glass panels.

---

# MOTION DESIGN

Build a coherent motion language.

Examples:

camera entering translator
hand detection
recognition
result reveal
save confirmation
practice success

Animations should feel:

smooth
fast
purposeful
subtle

No excessive bouncing.

No random spinning loaders.

---

# MICROINTERACTIONS

Polish the details:

press feedback
swipe behavior
copy confirmation
save confirmation
speech state
navigation transition
permission state
camera initialization
recognition feedback

The difference between “AI-generated” and “professional” is often in these details.

---

# REAL CONTENT

Do not use placeholder content merely to make screens look full.

Use the actual HandSign concepts/data already present in the repository.

The app currently has an alphabet landmark model, sign vocabulary, illustrations, and related assets.

Inspect what is actually available before designing around it.

Do not invent capabilities.

The visual design must accurately represent the underlying system.

---

# CRITICAL: DESIGN FOR THE ACTUAL PRODUCT

This is NOT an arbitrary beauty contest.

The app's central concept is:

PHONE CAMERA
→ HAND LANDMARKS
→ ML CLASSIFICATION
→ SIGN
→ TRANSLATION

Every major design decision should reinforce that concept.

---

# IMPLEMENTATION

Once the Stitch design direction has been selected:

IMPLEMENT IT IN THE EXISTING MOBILE PROJECT.

Do not replace the project with a static mockup.

Do not build a separate fake frontend.

Do not create screenshots pretending they are the application.

The Stitch design must become the actual application.

Preserve the existing real:

camera pipeline
hand tracking
landmark processing
classifier
prediction smoothing
TTS
history
practice
settings

unless the audit reveals something is genuinely broken.

---

# VISUAL QA LOOP

Do not stop after implementation.

Use the best connected UI/browser/testing MCP available.

Run the application.

Inspect screenshots/actual rendered screens.

Then compare:

STITCH DESIGN
vs
ACTUAL IMPLEMENTATION

Look for:

spacing drift
wrong typography
wrong proportions
missing imagery
bad cropping
camera layout problems
inconsistent components
weak hierarchy
bad mobile positioning
overflow
clipping
unintentional blank space

Fix the mismatches.

Repeat.

---

# VERY IMPORTANT

Do not optimize for “finished quickly.”

Optimize for:

“I would confidently put this in a pitch deck.”

I want HandSign to look like a serious product someone could believe in.

---

# QUALITY BAR

Before you declare the redesign complete, answer honestly:

1. Does this look designed by a professional product designer?
2. Is the visual identity distinctive?
3. Does the home screen make me want to try it?
4. Does the translator screen feel special?
5. Does the camera feel like the heart of the product?
6. Do imagery and motion add meaning?
7. Does it look excellent on a real phone?
8. Does it feel cohesive across every screen?
9. Does it avoid generic AI aesthetics?
10. Does the actual implementation faithfully reflect the strongest Stitch design?

If any answer is NO:

DO ANOTHER DESIGN PASS.

Do not stop because the code compiles.

Use Stitch.
Use the connected MCPs.
Research where useful.
Design.
Implement.
Render.
Critique.
Fix.
Repeat.

The final result should look like a real product, not an AI coding exercise.
