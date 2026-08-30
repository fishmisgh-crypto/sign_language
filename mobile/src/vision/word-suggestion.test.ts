import assert from 'node:assert/strict';
import test, { describe } from 'node:test';

import { BaseRecognizer, type Prediction } from './recognizer.ts';
import { RecognitionSession, WORD_SUGGESTION_TTL_MS } from './session.ts';
import { fakeProbabilities } from './mock-recognizer.ts';
import { DEFAULT_GATE_CONFIG } from './letter-gate.ts';
import { TEMPORAL_LABELS } from './temporal-contract.generated.ts';
import { TEMPORAL_MIN_CONFIDENCE, TEMPORAL_REFRACTORY_MS } from './temporal-gate.ts';

/** A recognizer whose frames the test writes by hand. */
class ScriptedRecognizer extends BaseRecognizer {
  readonly id = 'scripted';
  readonly isLive = false;
  async start(): Promise<void> {}
  async stop(): Promise<void> {}
  push(prediction: Prediction): void {
    this.emit(prediction);
  }
}

/** A temporal softmax that is `confidence` sure of `label`. */
function temporalProbabilities(label: string, confidence: number): Float32Array {
  const out = new Float32Array(TEMPORAL_LABELS.length);
  const rest = (1 - confidence) / (TEMPORAL_LABELS.length - 1);
  out.fill(rest);
  const i = TEMPORAL_LABELS.indexOf(label as (typeof TEMPORAL_LABELS)[number]);
  if (i >= 0) out[i] = confidence;
  return out;
}

function dynamicFrame(
  label: string,
  confidence: number,
  timestampMs: number,
): Prediction {
  return {
    timestampMs,
    hand: {
      // A plausible static reading runs alongside every dynamic one. It must not
      // be suppressed: fingerspelling continues while the hand happens to move.
      probabilities: fakeProbabilities('A', 0.3),
      temporalProbabilities: temporalProbabilities(label, confidence),
      motionMode: 'dynamic',
      motionVelocity: 0.05,
      handedness: 'right',
    },
  };
}

async function startedSession() {
  const recognizer = new ScriptedRecognizer();
  const session = new RecognitionSession(recognizer);
  const utterances: string[] = [];
  session.onUtterance((u) => utterances.push(u.text));
  await session.start();
  return { recognizer, session, utterances };
}

describe('a dynamic sign is offered, never inserted', () => {
  test('a confident reading becomes a suggestion and changes no text', async () => {
    const { recognizer, session, utterances } = await startedSession();

    recognizer.push(dynamicFrame('drink', 0.92, 1000));

    assert.equal(session.state.wordSuggestion?.word, 'DRINK');
    assert.equal(session.state.text, '', 'the line must not change on its own');
    assert.deepEqual(utterances, [], 'nothing may be spoken without a tap');
  });

  test('accepting the suggestion writes the word and speaks it once', async () => {
    const { recognizer, session, utterances } = await startedSession();

    recognizer.push(dynamicFrame('drink', 0.92, 1000));
    session.acceptWordSuggestion();

    assert.equal(session.state.text.trim(), 'DRINK');
    assert.deepEqual(utterances, ['DRINK']);
    assert.equal(session.state.wordSuggestion, null, 'the chip must clear on accept');
  });

  test('accepting twice does not write the word twice', async () => {
    const { recognizer, session, utterances } = await startedSession();

    recognizer.push(dynamicFrame('bye', 0.9, 1000));
    session.acceptWordSuggestion();
    session.acceptWordSuggestion();

    assert.equal(session.state.text.trim(), 'BYE');
    assert.deepEqual(utterances, ['BYE']);
  });

  test('dismissing throws the reading away', async () => {
    const { recognizer, session, utterances } = await startedSession();

    recognizer.push(dynamicFrame('finish', 0.88, 1000));
    assert.notEqual(session.state.wordSuggestion, null);

    session.dismissWordSuggestion();
    assert.equal(session.state.wordSuggestion, null);
    assert.equal(session.state.text, '');
    assert.deepEqual(utterances, []);
  });

  test('a reading below the confidence floor is never offered', async () => {
    const { recognizer, session } = await startedSession();

    recognizer.push(dynamicFrame('bye', TEMPORAL_MIN_CONFIDENCE - 0.05, 1000));
    assert.equal(session.state.wordSuggestion, null);
  });

  test('an ignored suggestion withdraws itself rather than lingering', async () => {
    const { recognizer, session } = await startedSession();

    recognizer.push(dynamicFrame('close', 0.9, 1000));
    assert.notEqual(session.state.wordSuggestion, null);

    // A later frame with no hand, past the time-to-live.
    recognizer.push({ timestampMs: 1000 + WORD_SUGGESTION_TTL_MS + 1, hand: null });
    assert.equal(session.state.wordSuggestion, null);
  });

  test('one movement cannot propose twice inside the refractory window', async () => {
    const { recognizer, session } = await startedSession();

    recognizer.push(dynamicFrame('dad', 0.9, 1000));
    session.acceptWordSuggestion();

    recognizer.push(dynamicFrame('boy', 0.95, 1000 + TEMPORAL_REFRACTORY_MS - 50));
    assert.equal(
      session.state.wordSuggestion,
      null,
      'a single sign must not fire a second proposal while the hand resettles',
    );
  });

  test('fingerspelling is not interrupted by a pending suggestion', async () => {
    const { recognizer, session } = await startedSession();

    recognizer.push(dynamicFrame('drink', 0.9, 1000));
    assert.notEqual(session.state.wordSuggestion, null);

    // A full hold of B, past the quiet window left by the dynamic reading.
    for (let i = 0; i < DEFAULT_GATE_CONFIG.framesToCommit; i += 1) {
      recognizer.push({
        timestampMs: 2000 + i * 33,
        hand: { probabilities: fakeProbabilities('B', 0.95), handedness: 'right' },
      });
    }

    assert.equal(session.state.text, 'B', 'the letter gate must keep working');
  });

  test('clearing the line clears a pending suggestion too', async () => {
    const { recognizer, session } = await startedSession();

    recognizer.push(dynamicFrame('boy', 0.9, 1000));
    session.clear();
    assert.equal(session.state.wordSuggestion, null);
  });
});
