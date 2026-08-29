import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Label } from '../vision/contract.generated.ts';
import { SpellingBuffer } from './spelling-buffer.ts';
import { matchTail, suggest } from './translator.ts';

/** Spell a string, using `_` for a space and `<` for a backspace. */
function spell(script: string): SpellingBuffer {
  const buffer = new SpellingBuffer();
  for (const c of script) {
    const label: Label = c === '_' ? 'space' : c === '<' ? 'del' : (c as Label);
    buffer.accept(label);
  }
  return buffer;
}

describe('SpellingBuffer', () => {
  it('starts empty', () => {
    const b = new SpellingBuffer();
    assert.equal(b.text, '');
    assert.equal(b.currentWord, '');
    assert.deepEqual(b.words, []);
    assert.ok(b.isEmpty);
  });

  it('appends letters in order', () => {
    assert.equal(spell('WATER').text, 'WATER');
  });

  it('handles del as a backspace', () => {
    assert.equal(spell('WATERR<').text, 'WATER');
  });

  it('ignores a backspace on an empty buffer', () => {
    // Over-deleting is normal; it must not throw or go negative.
    const b = spell('<<<');
    assert.equal(b.text, '');
    assert.ok(b.isEmpty);
  });

  it('separates words with a space', () => {
    const b = spell('THANK_YOU');
    assert.equal(b.text, 'THANK YOU');
    assert.deepEqual(b.words, ['THANK', 'YOU']);
  });

  it('refuses a leading space', () => {
    assert.equal(spell('_A').text, 'A');
  });

  it('refuses a doubled space', () => {
    // The model emits `space` per frame group; a stutter must not open a gap.
    assert.equal(spell('A___B').text, 'A B');
  });

  it('tracks the word currently being spelled', () => {
    assert.equal(spell('THANK_YO').currentWord, 'YO');
    assert.equal(spell('THANK_').currentWord, '');
    assert.equal(spell('WAT').currentWord, 'WAT');
  });

  it('backspaces across a space', () => {
    const b = spell('AB_C<<');
    assert.equal(b.text, 'AB');
    assert.equal(b.currentWord, 'AB');
  });

  it('clear empties everything', () => {
    const b = spell('HELLO_THERE');
    b.clear();
    assert.ok(b.isEmpty);
    assert.deepEqual(b.words, []);
  });
});

describe('matchTail', () => {
  it('translates a spelled word into all three languages', () => {
    const m = matchTail(spell('WATER').text);
    assert.equal(m?.entry.amharic, 'ውሃ');
    assert.equal(m?.entry.oromo, 'Bishaan');
    assert.equal(m?.entry.transliteration, 'wuha');
    assert.equal(m?.matched, 'WATER');
  });

  it('translates only the last word, so earlier words do not shadow it', () => {
    const m = matchTail(spell('WATER_MILK').text);
    assert.equal(m?.entry.label, 'milk');
  });

  it('matches a two-word entry ahead of its last word alone', () => {
    // 'thankyou' is one vocabulary entry but two spelled words.
    const m = matchTail('THANK YOU');
    assert.equal(m?.entry.label, 'thankyou');
    assert.equal(m?.matched, 'THANK YOU');
  });

  it('matches whether or not the user spaced it', () => {
    assert.equal(matchTail('THANKYOU')?.entry.label, 'thankyou');
  });

  it('returns null for a word outside the 40 rather than guessing', () => {
    // Showing a confident wrong translation to someone who cannot read the
    // source language is worse than showing none.
    assert.equal(matchTail('QQQQ'), null);
    assert.equal(matchTail('WATERS'), null);
  });

  it('returns null for empty or blank text', () => {
    assert.equal(matchTail(''), null);
    assert.equal(matchTail('   '), null);
  });

  it('is case insensitive', () => {
    assert.equal(matchTail('water')?.entry.label, 'water');
  });
});

describe('suggest', () => {
  it('offers words that start with what is being spelled', () => {
    const s = suggest('SL').map((e) => e.label);
    assert.deepEqual(s.sort(), ['sleep', 'sleepy']);
  });

  it('excludes the exact match, which is shown as the translation', () => {
    assert.ok(!suggest('WATER').some((e) => e.label === 'water'));
  });

  it('still suggests longer words that extend an exact match', () => {
    assert.ok(suggest('SLEEP').some((e) => e.label === 'sleepy'));
  });

  it('stays quiet on a single letter, where everything matches', () => {
    assert.deepEqual(suggest('S'), []);
    assert.deepEqual(suggest(''), []);
  });

  it('respects the limit', () => {
    assert.ok(suggest('S', 2).length <= 2);
    assert.ok(suggest('SL', 1).length <= 1);
  });

  it('returns nothing for a prefix no word has', () => {
    assert.deepEqual(suggest('QZ'), []);
  });
});
