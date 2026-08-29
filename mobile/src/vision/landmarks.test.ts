import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  HAND_FEATURES,
  NUM_LANDMARKS,
  canonicalize,
  flipX,
  normalizeHand,
  shouldFlipX,
} from './landmarks.ts';
import { NORMALIZE_FIXTURES } from './normalize.fixtures.generated.ts';

/** A plausible hand: fingers fanning out from a wrist at the origin. */
function hand(seed = 1): number[] {
  const p: number[] = [];
  let s = seed;
  const next = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = 0; i < NUM_LANDMARKS; i += 1) {
    p.push(0.3 + next() * 0.4, 0.2 + next() * 0.6, (next() - 0.5) * 0.2);
  }
  return p;
}

describe('normalizeHand agrees with the Python that trained the model', () => {
  // Both sides compute in double and store float32, so this is exact, not
  // approximate. A tolerance here would hide precisely the kind of drift the
  // fixtures exist to catch.
  for (const f of NORMALIZE_FIXTURES) {
    it(f.name, () => {
      const got = normalizeHand(f.input);
      assert.equal(got.length, HAND_FEATURES);
      for (let i = 0; i < HAND_FEATURES; i += 1) {
        assert.equal(got[i], f.expected[i], `coord ${i}`);
      }
    });
  }

  it('covers the degenerate cases, not just the happy path', () => {
    const zeroed = NORMALIZE_FIXTURES.filter((f) =>
      f.expected.every((v) => v === 0),
    );
    // identical landmarks, sub-epsilon scale, three non-finite cases, and a
    // non-finite wrist. The just-over-epsilon hand must NOT be zeroed.
    assert.equal(zeroed.length, 6);
  });
});

describe('normalizeHand invariants', () => {
  it('puts the wrist at the origin', () => {
    const n = normalizeHand(hand());
    assert.equal(n[0], 0);
    assert.equal(n[1], 0);
    assert.equal(n[2], 0);
  });

  it('scales the farthest landmark to exactly 1', () => {
    const n = normalizeHand(hand(9));
    let max = 0;
    for (let i = 0; i < NUM_LANDMARKS; i += 1) {
      const j = i * 3;
      max = Math.max(max, Math.hypot(n[j], n[j + 1], n[j + 2]));
    }
    assert.ok(Math.abs(max - 1) < 1e-6, `farthest landmark at ${max}`);
  });

  it('is invariant to translation and to uniform scale', () => {
    const base = hand(3);
    const moved = base.map((v, i) => v + (i % 3 === 0 ? 12 : i % 3 === 1 ? -7 : 0.5));
    const scaled = base.map((v) => v * 37.5);
    const a = normalizeHand(base);
    const b = normalizeHand(moved);
    const c = normalizeHand(scaled);
    for (let i = 0; i < HAND_FEATURES; i += 1) {
      assert.ok(Math.abs(a[i] - b[i]) < 1e-6, `translation, coord ${i}`);
      assert.ok(Math.abs(a[i] - c[i]) < 1e-6, `scale, coord ${i}`);
    }
  });

  it('keeps z rather than flattening the hand', () => {
    const n = normalizeHand(hand(5));
    let nonZeroZ = 0;
    for (let i = 1; i < NUM_LANDMARKS; i += 1) {
      if (n[i * 3 + 2] !== 0) nonZeroZ += 1;
    }
    assert.ok(nonZeroZ > 10, `only ${nonZeroZ} landmarks kept a depth`);
  });

  it('returns zeros rather than throwing on a wrong-length input', () => {
    // A truncated tensor read is a bug, but crashing the frame loop over it
    // would take the whole camera down.
    for (const bad of [[], hand().slice(0, 60), [...hand(), 0]]) {
      const n = normalizeHand(bad);
      assert.equal(n.length, HAND_FEATURES);
      assert.ok(n.every((v) => v === 0));
    }
    assert.ok(normalizeHand(null).every((v) => v === 0));
  });
});

describe('shouldFlipX — the chirality truth table', () => {
  // The model learned right hands as photographed. Mirroring the buffer and
  // using the left hand are two independent mirrors, so they cancel.
  const table: [boolean, 'left' | 'right', boolean][] = [
    [false, 'right', false], // back camera, right hand — already canonical
    [false, 'left', true], //  back camera, left hand  — mirror it
    [true, 'right', true], //  front camera, right hand — undo the preview mirror
    [true, 'left', false], //  front camera, left hand  — the two mirrors cancel
  ];

  for (const [mirrored, handedness, expected] of table) {
    it(`${mirrored ? 'front' : 'back'} camera + ${handedness} hand -> ${expected ? 'flip' : 'no flip'}`, () => {
      assert.equal(shouldFlipX(mirrored, handedness), expected);
    });
  }

  it('is exclusive-or, so flipping twice is not flipping', () => {
    assert.equal(
      shouldFlipX(true, 'left'),
      shouldFlipX(false, 'right'),
    );
  });
});

describe('flipX', () => {
  it('negates x and leaves y and z alone', () => {
    const p = hand(2);
    const f = flipX(p);
    for (let i = 0; i < HAND_FEATURES; i += 1) {
      assert.equal(f[i], i % 3 === 0 ? -p[i] : p[i]);
    }
  });

  it('mirroring about any vertical axis normalises identically', () => {
    // Why the implementation can negate x without knowing the frame width:
    // the two mirrors differ by a translation, which normalisation removes.
    const p = hand(4);
    const aboutZero = normalizeHand(flipX(p));
    const aboutWidth = normalizeHand(p.map((v, i) => (i % 3 === 0 ? 224 - v : v)));
    for (let i = 0; i < HAND_FEATURES; i += 1) {
      assert.ok(Math.abs(aboutZero[i] - aboutWidth[i]) < 1e-6, `coord ${i}`);
    }
  });

  it('is its own inverse', () => {
    const p = hand(6);
    const back = flipX(flipX(p));
    for (let i = 0; i < HAND_FEATURES; i += 1) {
      assert.equal(back[i], p[i], `coord ${i}`);
    }
  });
});

describe('canonicalize', () => {
  it('gives a left hand on the front camera the same answer as a right hand on the back', () => {
    // The same physical handshape, seen two ways, must reach the classifier as
    // the same 63 floats. This is the property whose absence produced a wall
    // of J's in the previous build.
    const p = hand(8);
    const back = canonicalize(p, false, 'right');
    const front = canonicalize(p, true, 'left');
    for (let i = 0; i < HAND_FEATURES; i += 1) {
      assert.equal(front[i], back[i], `coord ${i}`);
    }
  });

  it('actually mirrors when the rule says to', () => {
    const p = hand(10);
    const plain = canonicalize(p, false, 'right');
    const flipped = canonicalize(p, false, 'left');
    let differing = 0;
    for (let i = 0; i < HAND_FEATURES; i += 3) {
      if (Math.abs(plain[i] - flipped[i]) > 1e-6) differing += 1;
    }
    assert.ok(differing > 15, `only ${differing} x-coords changed`);
  });

  it('returns zeros for a missing hand', () => {
    assert.ok(canonicalize(null, true, 'right').every((v) => v === 0));
  });
});
