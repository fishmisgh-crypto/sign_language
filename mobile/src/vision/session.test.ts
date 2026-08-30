import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MockRecognizer, SCRIPT_GAP_MS, scriptFrom, type ScriptStep } from './mock-recognizer.ts';
import { RecognizerUnavailableError, createRecognizer } from './recognizer.ts';
import { RecognitionSession } from './session.ts';
import type { SessionConfig, SessionState, Utterance } from './session.ts';

const FRAME_MS = 33;

/** Frames of empty view, long enough to be a deliberate pause. */
function pause(ms: number): ScriptStep {
  return { label: null, confidence: 0, frames: Math.ceil(ms / FRAME_MS) };
}

const total = (steps: ScriptStep[]) => steps.reduce((n, s) => n + s.frames, 0);

/** Run a script to completion, collecting everything the session emitted. */
async function play(steps: ScriptStep[], config: Partial<SessionConfig> = {}) {
  const mock = new MockRecognizer(steps, { loop: false });
  const session = new RecognitionSession(mock, config);
  const utterances: Utterance[] = [];
  const states: SessionState[] = [];
  session.onUtterance((u) => utterances.push(u));
  session.subscribe((s) => states.push(s));
  await session.start();
  mock.advance(total(steps));
  return { session, utterances, states, state: session.state };
}

describe('the production recognizer is never a mock', () => {
  it('throws rather than silently substituting a stand-in', () => {
    // The failure this guards against: an app that looks like it is reading
    // signs while nothing is looking at the camera.
    assert.throws(() => createRecognizer(), RecognizerUnavailableError);
    assert.throws(() => createRecognizer('back'), RecognizerUnavailableError);
  });

  it('marks the mock as not live', () => {
    const mock = new MockRecognizer([]);
    assert.equal(mock.isLive, false);
    assert.equal(mock.id, 'mock');
  });
});

describe('spelling a word', () => {
  it('spells WATER and translates it into all three languages', async () => {
    const { state } = await play(scriptFrom('WATER'));
    assert.equal(state.text, 'WATER');
    assert.equal(state.match?.entry.amharic, 'ውሃ');
    assert.equal(state.match?.entry.oromo, 'Bishaan');
  });

  it('deletes a mistaken letter', async () => {
    const { state } = await play(scriptFrom('MILKX<'));
    assert.equal(state.text, 'MILK');
  });

  it('commits nothing when every frame is low confidence', async () => {
    const { state } = await play(scriptFrom('WATER', 0.4));
    assert.equal(state.text, '');
  });
});

describe('a missing detector is reported, never papered over', () => {
  it('refuses to start when the native hand tracker is not linked', async () => {
    // The previous build fell back to a recognizer that emitted `hand: null`
    // forever. On screen that is indistinguishable from a working camera aimed at
    // an empty room, so a missing plugin presented itself as "the model cannot
    // read your signing". Failing loudly is the whole point of this test.
    const { NativeRecognizer } = await import('./android-native-recognizer.ts');
    const rec = new NativeRecognizer('front');
    assert.equal(rec.isLive, true);
    await assert.rejects(() => rec.start(), RecognizerUnavailableError);
  });

  it('emits nothing at all before start succeeds', async () => {
    const { NativeRecognizer } = await import('./android-native-recognizer.ts');
    const rec = new NativeRecognizer('front');
    const seen: unknown[] = [];
    rec.onPrediction((p) => seen.push(p));
    rec.onLandmarks(
      { landmarks: new Array(63).fill(0.5), handedness: 'Right', score: 1, mirrored: false },
      1000,
    );
    assert.equal(seen.length, 0);
  });
});

describe('a dropped hand ends the word — this is what replaces the buttons', () => {
  it('speaks the word after the hand leaves', async () => {
    const { utterances } = await play([...scriptFrom('WATER'), pause(2000)]);
    assert.equal(utterances.length, 1);
    assert.equal(utterances[0].text, 'WATER');
    assert.equal(utterances[0].match?.entry.amharic, 'ውሃ');
  });

  it('does not split a word on the gaps between letters', async () => {
    // A hand leaves the frame between every handshape. Speaking on those gaps
    // would turn one word into five, which is the obvious way to get this
    // wrong.
    const { utterances } = await play([...scriptFrom('WATER'), pause(2000)]);
    assert.deepEqual(
      utterances.map((u) => u.text),
      ['WATER'],
    );
  });

  it('speaks each word of a sentence as it is finished', async () => {
    const steps = [
      ...scriptFrom('HI'),
      pause(2000),
      ...scriptFrom('MOM'),
      pause(2000),
    ];
    const { utterances, state } = await play(steps);
    assert.deepEqual(
      utterances.map((u) => u.text),
      ['HI', 'MOM'],
    );
    // Both words stay on the line so the whole sentence is readable.
    assert.equal(state.text.trim(), 'HI MOM');
  });

  it('speaks a word only once, however long the hand stays down', async () => {
    const { utterances } = await play([...scriptFrom('HI'), pause(6000)]);
    assert.equal(utterances.length, 1);
  });

  it('says nothing when nothing was spelled', async () => {
    const { utterances } = await play([pause(9000)]);
    assert.equal(utterances.length, 0);
  });

  it('reports the finished word in the state, for the screen to show', async () => {
    const { state } = await play([...scriptFrom('FOOD'), pause(2000)]);
    assert.equal(state.lastUtterance?.text, 'FOOD');
  });

  it('respects a configured pause length', async () => {
    // Both pauses are measured against the script's own gap between letters. A
    // word pause shorter than that gap would end the word mid-spelling, which is
    // correct behaviour and a useless fixture.
    const shortPause = SCRIPT_GAP_MS * 2;
    const longPause = SCRIPT_GAP_MS * 8;

    const slow = await play([...scriptFrom('HI'), pause(shortPause)], {
      wordPauseMs: longPause,
    });
    assert.equal(slow.utterances.length, 0, 'should not have spoken yet');

    const quick = await play([...scriptFrom('HI'), pause(shortPause)], {
      wordPauseMs: SCRIPT_GAP_MS + 100,
    });
    assert.equal(quick.utterances.length, 1);
  });
});

describe('the line clears itself, so nobody has to reach for a button', () => {
  it('clears after a long silence', async () => {
    const { state } = await play([...scriptFrom('HI'), pause(4000)], {
      wordPauseMs: 400,
      clearPauseMs: 1500,
    });
    assert.equal(state.text, '');
    assert.equal(state.lastUtterance, null);
  });

  it('does not clear while the signer is still going', async () => {
    const between = SCRIPT_GAP_MS * 2;
    const steps = [...scriptFrom('HI'), pause(between), ...scriptFrom('MOM'), pause(between)];
    const { state } = await play(steps, {
      wordPauseMs: SCRIPT_GAP_MS + 100,
      // Comfortably longer than any silence in the script, so nothing is cleared
      // while there is still someone signing.
      clearPauseMs: between * 6,
    });
    assert.ok(state.text.includes('HI'));
    assert.ok(state.text.includes('MOM'));
  });

  it('the default pauses are far enough apart to be usable', async () => {
    // Speaking must happen long before clearing, or words vanish unspoken.
    const { utterances } = await play([...scriptFrom('HI'), pause(3000)]);
    assert.equal(utterances.length, 1);
  });
});

describe('J and Z can still be spelled', () => {
  it('never commits them on its own', async () => {
    const { state, states } = await play([...scriptFrom('J'), pause(2000)]);
    assert.equal(state.text, '');
    assert.ok(states.some((s) => s.decision.kind === 'unsure'));
  });

  it('accepts one when the user says so', async () => {
    // Without this escape hatch J and Z are unspellable, and a translator that
    // cannot write "Jimma" is not finished.
    const steps = scriptFrom('J');
    const mock = new MockRecognizer(steps, { loop: false });
    const session = new RecognitionSession(mock);
    await session.start();
    mock.advance(6);
    assert.equal(session.state.decision.kind, 'unsure');

    session.acceptUnsure();
    assert.equal(session.state.text, 'J');
  });

  it('ignores acceptUnsure when there is nothing unsure on screen', async () => {
    const session = new RecognitionSession(new MockRecognizer([]));
    session.acceptUnsure();
    assert.equal(session.state.text, '');
  });
});

describe('session plumbing', () => {
  it('does not wake the UI on every empty frame', async () => {
    // At 30fps an idle camera would otherwise re-render the screen thirty
    // times a second for no reason.
    const { states } = await play([pause(2000)]);
    assert.ok(states.length <= 3, `${states.length} updates from an idle camera`);
  });

  it('gives a subscriber the current state immediately', () => {
    const session = new RecognitionSession(new MockRecognizer([]));
    let state: SessionState | null = null;
    session.subscribe((s) => {
      state = s;
    });
    assert.equal(state!.running, false);
    assert.equal(state!.text, '');
  });

  it('unsubscribing stops the updates', async () => {
    const steps = scriptFrom('A');
    const mock = new MockRecognizer(steps, { loop: false });
    const session = new RecognitionSession(mock);
    let updates = 0;
    const off = session.subscribe(() => {
      updates += 1;
    });
    off();
    await session.start();
    mock.advance(total(steps));
    assert.equal(updates, 1); // only the immediate call
  });

  it('clear empties the line but leaves the session running', async () => {
    const { session } = await play(scriptFrom('WATER'));
    assert.equal(session.state.text, 'WATER');
    session.clear();
    assert.equal(session.state.text, '');
    assert.equal(session.state.match, null);
    assert.equal(session.state.running, true);
  });

  it('stopping resets the gate so the next session is not swallowed', async () => {
    const { session } = await play(scriptFrom('A'));
    await session.stop();
    assert.equal(session.state.running, false);
    assert.equal(session.state.decision.kind, 'idle');
  });

  it('start and stop are idempotent', async () => {
    const session = new RecognitionSession(new MockRecognizer([]));
    await session.start();
    await session.start();
    assert.equal(session.state.running, true);
    await session.stop();
    await session.stop();
    assert.equal(session.state.running, false);
  });
});
