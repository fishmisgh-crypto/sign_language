import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { VOCABULARY } from '../data/content.ts';
import type { Utterance } from '../vision/session.ts';
import {
  NO_VOICES,
  availabilityFrom,
  pickLanguage,
  planSpeech,
  textFor,
  type VoiceAvailability,
} from './policy.ts';

const water = VOCABULARY.find((e) => e.label === 'water')!;

const known: Utterance = {
  text: 'WATER',
  match: { entry: water, matched: 'WATER' },
};
const unknown: Utterance = { text: 'QWXZ', match: null };

const voices = (partial: Partial<VoiceAvailability>): VoiceAvailability => ({
  ...NO_VOICES,
  ...partial,
});

describe('availabilityFrom', () => {
  it('reads the device voice list', () => {
    const a = availabilityFrom(['en-US', 'am-ET', 'fr-FR']);
    assert.equal(a.am, true);
    assert.equal(a.en, true);
    assert.equal(a.om, false);
  });

  it('accepts any region of a language', () => {
    // Refusing en-AU because it is not en-US would silence the app for no
    // reason at all.
    assert.equal(availabilityFrom(['en-AU']).en, true);
    assert.equal(availabilityFrom(['en_IN']).en, true);
  });

  it('is case insensitive', () => {
    assert.equal(availabilityFrom(['AM-ET']).am, true);
  });

  it('reports nothing available for an empty list', () => {
    assert.deepEqual(availabilityFrom([]), NO_VOICES);
  });

  it('does not mistake a different language for Amharic', () => {
    assert.equal(availabilityFrom(['ar-SA', 'hy-AM']).am, false);
  });
});

describe('pickLanguage', () => {
  it('uses the requested language when the device has it', () => {
    assert.equal(pickLanguage('am', voices({ am: true, en: true })), 'am');
  });

  it('falls back to English when the requested voice is missing', () => {
    // The common case on real phones: no Amharic voice exists.
    assert.equal(pickLanguage('am', voices({ en: true })), 'en');
  });

  it('returns null when the device can speak nothing', () => {
    // A real state on a phone with no TTS engine, and it must be
    // distinguishable from a bug that produces silence.
    assert.equal(pickLanguage('am', NO_VOICES), null);
  });
});

describe('textFor', () => {
  it('gives the Amharic for a known word', () => {
    assert.equal(textFor(known, 'am'), 'ውሃ');
  });

  it('gives the Afaan Oromo for a known word', () => {
    assert.equal(textFor(known, 'om'), 'Bishaan');
  });

  it('has no Amharic for a word outside the dictionary', () => {
    // Inventing one would be worse than staying quiet.
    assert.equal(textFor(unknown, 'am'), null);
    assert.equal(textFor(unknown, 'om'), null);
  });

  it('falls back to the spelled letters in English', () => {
    assert.equal(textFor(unknown, 'en'), 'qwxz');
  });

  it('says nothing for an empty utterance', () => {
    assert.equal(textFor({ text: '   ', match: null }, 'en'), null);
  });
});

describe('planSpeech', () => {
  it('speaks Amharic when the device can', () => {
    const plan = planSpeech(known, 'am', voices({ am: true, en: true }));
    assert.deepEqual(plan, { language: 'am', text: 'ውሃ', substituted: false });
  });

  it('substitutes English and flags it, rather than going silent', () => {
    // The user must be told which language actually came out of the speaker,
    // or a listener hears English while the screen shows Amharic and nobody
    // knows why.
    const plan = planSpeech(known, 'am', voices({ en: true }));
    assert.equal(plan?.language, 'en');
    assert.equal(plan?.text, 'water');
    assert.equal(plan?.substituted, true);
  });

  it('speaks an unknown word in English even when Amharic is available', () => {
    // Amharic has a voice, but there is no Amharic for this word. Saying the
    // spelled word in English beats saying nothing.
    const plan = planSpeech(unknown, 'am', voices({ am: true, en: true }));
    assert.equal(plan?.language, 'en');
    assert.equal(plan?.substituted, true);
  });

  it('stays silent when there is nothing sayable', () => {
    assert.equal(planSpeech(unknown, 'am', voices({ am: true })), null);
    assert.equal(planSpeech(known, 'am', NO_VOICES), null);
  });

  it('does not flag a substitution when English was what was asked for', () => {
    const plan = planSpeech(known, 'en', voices({ en: true }));
    assert.equal(plan?.substituted, false);
  });
});
