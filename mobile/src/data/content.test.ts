import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PHRASES,
  SIGNS,
  VOCABULARY,
  illustrationName,
  isRecognizable,
  vocabularyFor,
} from './content.ts';

/**
 * This content survived a full rewrite by being lifted to JSON, and it was
 * silently damaged in the process: the extractor stopped at Dart's adjacent
 * string concatenation and dropped the final clause of the most important
 * sentence in the app. Nothing failed. Nothing warned.
 *
 * These tests are the guard against that whole class of loss.
 */

/** Ethiopic block, U+1200..U+137F. */
const ETHIOPIC = /[\u1200-\u137F]/;

describe('the content is all there', () => {
  it('has all 40 curated words, 7 phrases and 32 signs', () => {
    assert.equal(VOCABULARY.length, 40);
    assert.equal(PHRASES.length, 7);
    assert.equal(SIGNS.length, 32);
  });

  it('every word carries all three languages plus a transliteration', () => {
    for (const e of VOCABULARY) {
      assert.ok(e.english.trim(), `${e.label} english`);
      assert.ok(e.amharic.trim(), `${e.label} amharic`);
      assert.ok(e.transliteration.trim(), `${e.label} transliteration`);
      assert.ok(e.oromo.trim(), `${e.label} oromo`);
    }
  });

  it('every phrase carries all three languages', () => {
    for (const p of PHRASES) {
      assert.ok(p.english.trim(), `${p.id} english`);
      assert.ok(p.amharic.trim(), `${p.id} amharic`);
      assert.ok(p.oromo.trim(), `${p.id} oromo`);
    }
  });
});

describe('nothing is truncated', () => {
  // The truncation signature: a sentence that just stops. Every phrase is a
  // full sentence, so every one must end in terminal punctuation.
  const TERMINAL = ['.', '?', '!', '\u1362']; // '።' is the Ethiopic full stop

  it('no phrase ends mid-clause', () => {
    for (const p of PHRASES) {
      for (const key of ['english', 'amharic', 'oromo'] as const) {
        const v = p[key].trim();
        assert.ok(
          TERMINAL.includes(v.at(-1)!),
          `${p.id}.${key} looks truncated: ...${v.slice(-40)}`,
        );
      }
    }
  });

  it('the deaf-identification phrase is complete in all three languages', () => {
    // This exact string is the one that lost "Maaloo naaf barreessi." It is the
    // single most important sentence in the product, so it is asserted by name.
    const p = PHRASES.find((x) => x.id === 'deaf_id');
    assert.ok(p, 'deaf_id phrase must exist');
    assert.match(p!.english, /write to me\.$/);
    assert.match(p!.oromo, /barreessi\.$/);
    assert.ok(p!.amharic.includes('\u1362'), 'amharic should carry a full stop');
  });

  it('every sign has a cue and at least one breakdown step', () => {
    for (const s of SIGNS) {
      assert.ok(s.cue.trim(), `${s.id} cue`);
      assert.ok(s.breakdownSteps.length > 0, `${s.id} steps`);
    }
  });

  it('keeps the common-mistake notes, which are the most valuable part', () => {
    const withMistake = SIGNS.filter((s) => s.commonMistake?.trim()).length;
    assert.ok(withMistake >= 26, `expected >= 26, got ${withMistake}`);
  });
});

describe('scripts are not swapped between columns', () => {
  it('Amharic is in Ethiopic', () => {
    for (const e of VOCABULARY) {
      assert.match(e.amharic, ETHIOPIC, `${e.label} amharic should be Ethiopic`);
    }
  });

  it('Afaan Oromo is Qubee, never Ethiopic', () => {
    // Qubee is Latin. Ethiopic here means an Amharic string in the wrong
    // column, which renders as tofu on a device without the font and gets
    // blamed on the font rather than the data.
    for (const e of VOCABULARY) {
      assert.doesNotMatch(e.oromo, ETHIOPIC, `${e.label} oromo should be Latin`);
    }
    for (const p of PHRASES) {
      assert.doesNotMatch(p.oromo, ETHIOPIC, `${p.id} oromo should be Latin`);
    }
  });
});

describe('honesty about what the camera can check', () => {
  it('marks exactly the alphabet as recognizable', () => {
    for (const s of SIGNS) {
      assert.equal(isRecognizable(s), s.category === 'Alphabet', s.id);
    }
  });

  it('still teaches signs the camera cannot grade', () => {
    // If this ever drops to zero, the dictionary has been quietly reshaped to
    // fit the model's limitations rather than the language.
    const beyond = SIGNS.filter((s) => !isRecognizable(s));
    assert.ok(beyond.length > 0);
    assert.ok(beyond.some((s) => s.title === 'Hello'));
  });

  it('flags J and Z as motion signs and nothing else', () => {
    const motion = SIGNS.filter((s) => s.isMotionSign).map((s) => s.id).sort();
    assert.deepEqual(motion, ['J', 'Z']);
  });

  it('names an illustration only where artwork exists', () => {
    for (const s of SIGNS) {
      const name = illustrationName(s);
      if (s.category === 'Alphabet') {
        assert.equal(name, `sign_${s.id.toLowerCase()}`, s.id);
      } else {
        assert.equal(name, null, `${s.id} has no artwork and must not claim any`);
      }
    }
  });

  it('every phrase is still unverified, and says so', () => {
    assert.ok(PHRASES.every((p) => p.verified === false));
  });
});

describe('vocabularyFor', () => {
  it('finds a word by its slug, case-insensitively', () => {
    assert.equal(vocabularyFor('WATER')?.amharic, 'ውሃ');
    assert.equal(vocabularyFor('water')?.oromo, 'Bishaan');
  });

  it('returns undefined for an unknown word rather than throwing', () => {
    // Arbitrary spelling is legitimate input, not a defect.
    assert.equal(vocabularyFor('xqzbt'), undefined);
  });
});
