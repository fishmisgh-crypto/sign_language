# ESLT — design system

Recorded from the built app, not from intention. Where this document and the code
disagree, the code is right and this is stale.

Tokens live in [`src/constants/theme.ts`](src/constants/theme.ts). Nothing outside
that file defines a colour, a size, or a spacing value.

## The world

Apple's app language, pinned by the brief: semantic colour, the iOS type scale with
its real tracking, inset grouped lists, a 4pt grid, continuous corner radii, and
platform navigation. What Apple leaves open — the tint, the motion, the one signature
surface — is where the product has a voice.

**The thesis**: a translator whose interface *is* the camera and whose chrome is a
single panel beneath it. It refuses the arrangement a multi-feature app reaches for by
default — a grid of feature cards above a boxed preview.

## Appearance

Dark, and not by category habit. The scene decides it: two people talking with a live
camera between them, often indoors. Bright chrome beside a video feed competes with
the only thing on screen that matters.

A light palette exists and is complete, so the app is correct if the system flips, but
dark is the appearance that was designed and tested.

## Colour

| Role | Dark | Light |
|---|---|---|
| `background` | `#000000` | `#FFFFFF` |
| `surface` | `#1C1C1E` | `#F2F2F7` |
| `surfaceRaised` | `#2C2C2E` | `#FFFFFF` |
| `surfaceActive` | `#3A3A3C` | `#E5E5EA` |
| `text` | `#FFFFFF` | `#000000` |
| `textSecondary` | `rgba(235,235,245,.62)` | `rgba(60,60,67,.62)` |
| `textTertiary` | `rgba(235,235,245,.32)` | `rgba(60,60,67,.32)` |
| `tint` | `#6E6BFF` | `#4F4CD9` |
| `live` | `#30D158` | `#248A3D` |

**One tint.** Indigo rather than the reflex blue, and it means exactly one thing:
this is interactive. It is never decoration.

**Green is semantic.** `live` marks the camera reading right now, and a completed
practice sign. Nothing else uses it.

**Depth comes from lightness, not shadow.** On a true-black ground a shadow does
nothing, so surfaces separate by stepping up the background stack. `Shadow` exists for
the light appearance and for iOS.

Secondary text is a tinted white at 62% rather than a grey, so it stays in the same
colour family as the label above it.

## Type

The iOS text styles, carrying Apple's tracking. Tracking is the half of a type scale
that usually gets dropped, and dropping it is most of why a careful layout still reads
as generic.

| Style | Size / leading | Tracking | Used for |
|---|---|---|---|
| `largeTitle` | 34 / 41 | +0.37 | Screen titles |
| `title1` | 28 / 34 | +0.36 | A sign's name |
| `title2` | 22 / 28 | −0.26 | Section titles, sheet headers |
| `title3` | 20 / 25 | −0.45 | Card titles, the line being read |
| `headline` | 17 / 22 | −0.43 | Emphasis — reached for before colour |
| `body` | 17 / 22 | −0.43 | List rows |
| `callout` | 16 / 21 | −0.31 | Supporting paragraphs |
| `subhead` | 15 / 20 | −0.23 | Secondary row text |
| `footnote` | 13 / 18 | −0.08 | Captions, timestamps |
| `caption2` | 11 / 14 | +0.34 | Group headers, in caps |
| `display` | 40 / 47 | −1.10 | **The translation** |

`display` is the largest thing in the product because the translation is the one part
a stranger across a table has to read.

**Scaling has a ceiling, not a switch.** Every `ThemedText` respects the reader's
system text size, capped per style — 1.15× at display sizes, 1.4× at caption. Body
text at 17pt can reach 22 and still sit in its row; a 40pt translation growing by the
same proportion stops being a translation and becomes two clipped words.

**Amharic needs its own face.** `NotoSansEthiopic`, opted into with `ethiopic`, with
leading multiplied by 1.18 because Fidel glyphs are taller than Latin at the same
size. Without the face every Amharic character renders as an empty box.

## Space

4pt grid: `xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 20`, `xxl 24`, `xxxl 32`, `huge 44`.

Radii by the size of the thing rounded, not one value everywhere: `chip 8`,
`control 12`, `card 16`, `sheet 20`, `panel 28`, `pill`.

`HIT = 44`. Nothing tappable goes under it.

**Margins grow with the screen; type does not.** `screenMargin()` steps 16 → 20 → 24
across phone widths. A 320pt phone and a 430pt phone want the same reading size and
very different gutters. Reading width is capped at 620pt so an unfolded phone never
stretches a line to 120 characters.

## Components

- **`Screen`** — large title collapsing into a bar on scroll, one optional trailing
  action. **`DetailScreen`** — inline title, back affordance, optional pinned footer.
- **`Section` / `Row` / `RowDivider`** — the inset grouped list. Separators inset to
  the text column, which is what makes a list read as one object with divisions
  rather than a stack of strips.
- **`Button`** — `filled`, `tinted`, `plain`, `destructive`. One filled button per
  screen; two means the screen has not decided what it wants.
- **`Icon`** — one 24pt grid, one stroke language, round caps. No second library, and
  no emoji standing in for a missing glyph.
- **`Empty`** — a composed state, not a blank area.

## Motion

One authored moment: a finished translation rises 10pt and fades in over 280ms on an
exponential ease-out, from an already-visible default so a dropped frame leaves
readable text. Everything else is instant.

Durations: `instant 120`, `quick 200`, `base 280`, `sheet 380`.

## The camera surface

The centre of the frame stays empty. The person is watching a hand, not a phone, and
anything drawn in the middle covers the exact thing the app is asking them to aim.

State arrives as colour on four corner brackets — resting white at 22%, tint while a
shape is being held, green when it lands, amber when it is offered for a tap — so it
is readable in peripheral vision without a word.

## Language

Choosing a language changes what is **seen**, not only what is heard. The chosen
language leads every surface — translation panel, history, phrase sheet — at
`display` size, with the other two beneath it in a fixed order so the layout never
reshuffles between words. `present()` in `src/text/present.ts` is the single place
that decides this.

Languages are named in their own script in every picker: someone looking for Amharic
is looking for አማርኛ.

Most phones ship no Amharic voice. Rather than substituting English, the app speaks
the **transliteration** through an English voice — `selam`, not "hello". Afaan Oromo
is written in Latin script and needs no such help. A `SpeechPlan` therefore carries a
`language` and a `voice` separately, and only reports a substitution when the language
itself actually changed.

## Copy

Plain, short, and about what a person can do. The product never describes its own
machinery or its limits in the interface.

Words the product does not use: ASL, fingerspell, manual alphabet, model, classifier,
recall, accuracy, confidence threshold, landmark, dataset.
