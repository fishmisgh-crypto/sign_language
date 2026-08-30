import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LABELS } from './contract.generated.ts';
import type { Label } from './contract.generated.ts';
import { DEFAULT_GATE_CONFIG, LetterGate, UNSURE_AFTER_FRAMES } from './letter-gate.ts';
import type { GateDecision } from './letter-gate.ts';

/** A softmax that is `confidence` sure of `label`, spreading the rest evenly. */
function probs(label: Label, confidence: number): number[] {
  const rest = (1 - confidence) / (LABELS.length - 1);
  return LABELS.map((l) => (l === label ? confidence : rest));
}

/** Push the same prediction n times, returning every decision. */
function pushN(
  gate: LetterGate,
  label: Label,
  confidence: number,
  n: number,
  startMs = 0,
  stepMs = 33,
): GateDecision[] {
  const out: GateDecision[] = [];
  for (let i = 0; i < n; i += 1) {
    out.push(gate.push(probs(label, confidence), startMs + i * stepMs));
  }
  return out;
}

const commits = (ds: GateDecision[]) => ds.filter((d) => d.kind === 'commit');

/**
 * The number of agreeing frames a commit needs, read from the config rather than
 * written down. Hard-coding it means every test breaks the day the hold gets longer
 * for a good product reason, and says nothing about what the gate promises.
 */
const HOLD = DEFAULT_GATE_CONFIG.framesToCommit;

describe('LetterGate commits a held letter', () => {
  it('holds until the shape has been steady, then commits exactly once', () => {
    const gate = new LetterGate();
    const ds = pushN(gate, 'A', 0.95, HOLD);

    assert.deepEqual(
      ds.map((d) => d.kind),
      [...Array(HOLD - 1).fill('holding'), 'commit'],
    );
    assert.equal(commits(ds).length, 1);
    assert.equal(commits(ds)[0].label, 'A');
  });

  it('reports progress while holding, so the ring can fill', () => {
    const gate = new LetterGate();
    const [first, second] = pushN(gate, 'B', 0.9, 2);
    assert.equal(first.kind === 'holding' && first.progress, 1 / HOLD);
    assert.equal(second.kind === 'holding' && second.progress, 2 / HOLD);
  });

  it('does not commit a flickering label', () => {
    // The failure this prevents: argmax jitter between two similar handshapes
    // spraying letters into the readout.
    const gate = new LetterGate();
    const ds: GateDecision[] = [];
    for (let i = 0; i < 12; i += 1) {
      const label: Label = i % 2 === 0 ? 'M' : 'N';
      ds.push(gate.push(probs(label, 0.95), i * 33));
    }
    assert.equal(commits(ds).length, 0);
  });

  it('rejects a confident-looking frame below threshold', () => {
    const gate = new LetterGate();
    const ds = pushN(gate, 'C', DEFAULT_GATE_CONFIG.minConfidence - 0.01, 5);
    assert.equal(commits(ds).length, 0);
  });

  it('accepts exactly at the threshold', () => {
    const gate = new LetterGate();
    const ds = pushN(gate, 'C', DEFAULT_GATE_CONFIG.minConfidence, HOLD);
    assert.equal(commits(ds).length, 1);
  });
});

describe('LetterGate does not repeat a letter the user is merely holding', () => {
  it('commits once however long the pose is held', () => {
    // Holding still is the natural thing to do while reading the screen. It
    // must not spell AAAAAA.
    const gate = new LetterGate();
    const ds = pushN(gate, 'A', 0.98, 90); // ~3 seconds at 30fps
    assert.equal(commits(ds).length, 1);
  });

  it('allows a genuine double letter after the hand drops', () => {
    const gate = new LetterGate();
    assert.equal(commits(pushN(gate, 'L', 0.98, HOLD, 0)).length, 1);
    gate.absent(); // the hand leaves the frame
    assert.equal(commits(pushN(gate, 'L', 0.98, HOLD, 1000)).length, 1);
  });

  it('allows a double letter after merely easing off the pose', () => {
    // Fully dropping the hand between the two Ls of HELLO is unnatural; a dip
    // in confidence is what actually happens.
    const gate = new LetterGate();
    assert.equal(commits(pushN(gate, 'L', 0.98, HOLD, 0)).length, 1);
    pushN(gate, 'L', 0.3, 2, 700);
    assert.equal(commits(pushN(gate, 'L', 0.98, HOLD, 1400)).length, 1);
  });

  it('holds off a different letter during the refractory window', () => {
    const gate = new LetterGate();
    pushN(gate, 'A', 0.98, HOLD, 0);
    // 'B' is confident and stable, but arrives 100ms after the commit.
    // 'B' is confident and steady, but arrives inside the quiet window.
    const tooSoon = pushN(gate, 'B', 0.98, HOLD, 100, 10);
    assert.equal(commits(tooSoon).length, 0);

    const after = DEFAULT_GATE_CONFIG.refractoryMs + 100;
    const later = pushN(gate, 'B', 0.98, HOLD, after);
    assert.equal(commits(later).length, 1);
  });
});

describe('LetterGate is honest about J and Z', () => {
  for (const label of ['J', 'Z'] as Label[]) {
    it(`never commits ${label}, however confident`, () => {
      // These are traced through the air. A static classifier that says "J"
      // with 0.99 confidence is confidently guessing.
      const gate = new LetterGate();
      const ds = pushN(gate, label, 0.999, 30);
      assert.equal(commits(ds).length, 0);
      assert.ok(ds.every((d) => d.kind === 'unsure' || d.kind === 'idle'));
      const unsure = ds.find((d) => d.kind === 'unsure');
      assert.equal(unsure?.reason, 'motion');
    });
  }

  it('still shows the letter rather than going blank', () => {
    const gate = new LetterGate();
    const d = gate.push(probs('J', 0.9), 0);
    assert.equal(d.kind, 'unsure');
    assert.equal(d.kind === 'unsure' && d.label, 'J');
  });
});

describe('LetterGate surfaces what it cannot read', () => {
  it('says unsure after a sustained low-confidence hold', () => {
    // A shape the reader cannot place lands here. Silence would read as a broken
    // camera; offering it for a tap reads as what it is.
    const gate = new LetterGate();
    const ds = pushN(gate, 'N', 0.5, UNSURE_AFTER_FRAMES + 2);
    const unsure = ds.filter((d) => d.kind === 'unsure');
    assert.ok(unsure.length > 0);
    assert.equal(unsure[0].kind === 'unsure' && unsure[0].reason, 'low-confidence');
    assert.equal(commits(ds).length, 0);
  });

  it('stays idle for a brief low-confidence flicker', () => {
    const gate = new LetterGate();
    const ds = pushN(gate, 'N', 0.5, UNSURE_AFTER_FRAMES - 1);
    assert.ok(ds.every((d) => d.kind === 'idle'));
  });
});

describe('LetterGate lifecycle', () => {
  it('treats no hand as idle, not as an error', () => {
    // The contract has no "nothing" class on purpose: no landmarks IS idle.
    assert.equal(new LetterGate().absent().kind, 'idle');
    assert.equal(new LetterGate().push([], 0).kind, 'idle');
  });

  it('an absent frame interrupts a partial hold', () => {
    const gate = new LetterGate();
    pushN(gate, 'D', 0.98, 2);
    gate.absent();
    const ds = pushN(gate, 'D', 0.98, 2, 500);
    assert.equal(commits(ds).length, 0);
  });

  it('reset clears history, including the refractory window', () => {
    const gate = new LetterGate();
    pushN(gate, 'A', 0.98, HOLD, 0);
    gate.reset();
    // Same letter, immediately, at a timestamp inside the old refractory.
    assert.equal(commits(pushN(gate, 'A', 0.98, HOLD, 100)).length, 1);
  });

  it('commits the control labels like any other', () => {
    const gate = new LetterGate();
    assert.equal(commits(pushN(gate, 'space', 0.95, HOLD, 0))[0]?.label, 'space');
    gate.absent();
    assert.equal(commits(pushN(gate, 'del', 0.95, HOLD, 1000))[0]?.label, 'del');
  });

  it('honours an overridden config', () => {
    const gate = new LetterGate({ framesToCommit: 1, refractoryMs: 0 });
    assert.equal(pushN(gate, 'A', 0.98, 1)[0].kind, 'commit');
  });
});
