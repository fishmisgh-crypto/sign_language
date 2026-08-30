# ESLT

## What it is

A sign language translator. You point the camera at someone signing and read what
they said — in English, Amharic and Afaan Oromo — with the option to hear it aloud.
Everything runs on the phone; nothing is uploaded.

The name is **ESLT**. It is not an acronym for anything and is not expanded anywhere
in the product.

## The mechanism

The camera finds 21 points on a hand many times a second, and two on-device models
read them: one for held handshapes, one for movement. The result becomes text, then
translation, then speech.

## Who uses it

Two people at once, and the design serves both:

- **The signer**, holding the phone or standing in front of it, glancing down to check
  that the app is keeping up.
- **The reader**, often across a table, not holding the phone, reading the translation
  at arm's length and at an angle.

Beyond that pair: anyone learning to sign, in the Learn section, at their own pace.

Not a narrow or technical audience. It ships to whatever phone a person owns — small
and large screens alike — and the type must stay comfortable on both.

## Platform

Expo / React Native, shipping to Android today. **Apple's design language is the pinned
aesthetic**: the restraint, the type discipline, the materials and the spacing of a
first-party Apple app, rendered on whatever hardware it runs on.

## Product truths

- Recognition is live and on-device. No account, no network, no upload.
- Output is trilingual: English, Amharic (Ethiopic script), Afaan Oromo.
- Speech is an enhancement over text; many phones have no Amharic voice, so text always
  carries the meaning.
- The Learn section teaches signs and tracks progress, in the shape of a language course.
- The camera can check the learner on the signs the models cover.

## Voice

Plain, warm, short. The product speaks about what a person can do, never about what the
software cannot. No hedging, no caveats, no accuracy figures, no apology in the UI.

Words the product does not use: ASL, fingerspell, fingerspelling, manual alphabet,
model, classifier, recall, confidence threshold, landmark, dataset, on-device inference.

## Direction

Live sentence-level translation of continuous signing. Word-level recognition is the
step being built toward.
