import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { coverage, fingerspell } from './fingerspell.ts';

describe('fingerspell', () => {
  it('turns a word into one handshape per letter', () => {
    const tokens = fingerspell('cat');
    assert.deepEqual(
      tokens.map((t) => (t.kind === 'letter' ? t.letter : t.kind)),
      ['C', 'A', 'T'],
    );
  });

  it('names an illustration that exists for every letter', () => {
    // The names must match the generated illustration map, or the Listen screen
    // renders empty frames.
    for (const t of fingerspell('abcdefghijklmnopqrstuvwxyz')) {
      assert.equal(t.kind, 'letter');
      if (t.kind === 'letter') {
        assert.match(t.illustration, /^sign_[a-z]$/);
      }
    }
  });

  it('uppercases, because the alphabet has one case', () => {
    const [t] = fingerspell('q');
    assert.equal(t.kind === 'letter' && t.letter, 'Q');
  });

  it('marks J and Z as moving, and nothing else', () => {
    const moving = fingerspell('abcdefghijklmnopqrstuvwxyz')
      .filter((t) => t.kind === 'letter' && t.isMotion)
      .map((t) => (t.kind === 'letter' ? t.letter : ''));
    assert.deepEqual(moving, ['J', 'Z']);
  });

  it('separates words with a single break', () => {
    const kinds = fingerspell('hi  there').map((t) => t.kind);
    assert.equal(kinds.filter((k) => k === 'space').length, 1);
  });

  it('ignores leading and trailing whitespace', () => {
    const tokens = fingerspell('  hi  ');
    assert.equal(tokens.length, 2);
    assert.ok(tokens.every((t) => t.kind === 'letter'));
  });

  it('keeps characters it cannot spell instead of dropping them', () => {
    // Silently deleting half a sentence is worse than showing the gap.
    const tokens = fingerspell('a1?');
    assert.deepEqual(
      tokens.map((t) => (t.kind === 'unsupported' ? t.char : t.kind)),
      ['letter', '1', '?'],
    );
  });

  it('handles empty and whitespace-only text', () => {
    assert.deepEqual(fingerspell(''), []);
    assert.deepEqual(fingerspell('   '), []);
  });
});

describe('coverage', () => {
  it('counts what can and cannot be spelled', () => {
    const c = coverage(fingerspell('ok 123'));
    assert.equal(c.letters, 2);
    assert.equal(c.unsupported, 3);
  });

  it('does not count spaces as either', () => {
    const c = coverage(fingerspell('a b'));
    assert.equal(c.letters, 2);
    assert.equal(c.unsupported, 0);
  });
});
