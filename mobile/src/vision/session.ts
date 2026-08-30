/**
 * The conversation loop, with no buttons in it.
 *
 * Supports both static fingerspelling letter gate and real-time temporal sign recognition.
 */
import type { VocabularyEntry } from '../data/content.ts';
import { SpellingBuffer } from '../text/spelling-buffer.ts';
import { matchTail, suggest } from '../text/translator.ts';
import type { Match } from '../text/translator.ts';
import { LetterGate } from './letter-gate.ts';
import type { GateConfig, GateDecision } from './letter-gate.ts';
import { TemporalGate } from './temporal-gate.ts';
import type { Prediction, Recognizer } from './recognizer.ts';

export type SessionConfig = {
  /**
   * How long the hand must be out of view before the word counts as finished
   * and is spoken.
   */
  wordPauseMs: number;
  /** How long before the line clears itself, ready for a new sentence. */
  clearPauseMs: number;
};

export const DEFAULT_SESSION_CONFIG: SessionConfig = {
  wordPauseMs: 1200,
  clearPauseMs: 8000,
};

/** A finished word, ready to be spoken. */
export type Utterance = {
  /** As spelled, e.g. "WATER" or dynamic word "DRINK". */
  text: string;
  /** The translation, when the word is in the dictionary. */
  match: Match | null;
};

/**
 * A dynamic sign the temporal model believes it saw.
 *
 * Never entered automatically. See the note at the top of `temporal-gate.ts`:
 * at 78.8% on held-out signers, one reading in five is wrong, and an unasked-for
 * word in the middle of a sentence is worse than no word at all.
 */
export type WordSuggestion = {
  /** Upper-cased, as it would appear in the line. */
  word: string;
  confidence: number;
  /** When it was proposed, so a stale chip can expire on its own. */
  proposedAtMs: number;
};

/** How long a word suggestion stays on screen before it withdraws itself. */
export const WORD_SUGGESTION_TTL_MS = 4000;

export type SessionState = {
  /** Everything on the line, including words already spoken. */
  text: string;
  /** The word being spelled right now. */
  currentWord: string;
  /** What the camera is doing, for the overlay. */
  decision: GateDecision;
  /** The translation of the line's tail, or null. */
  match: Match | null;
  /** Vocabulary words the current spelling could still become. */
  suggestions: VocabularyEntry[];
  /** A dynamic sign awaiting a tap, or null. Never auto-accepted. */
  wordSuggestion: WordSuggestion | null;
  /** True while a movement is being collected, so the UI can say so. */
  readingMotion: boolean;
  /** The most recent finished word. */
  lastUtterance: Utterance | null;
  /** Raw 21 landmarks when available for skeleton rendering. */
  rawLandmarks: Array<{ x: number; y: number; z?: number }> | null;
  running: boolean;
};

export type SessionListener = (state: SessionState) => void;
export type UtteranceListener = (utterance: Utterance) => void;

/** What the screen shows before any recognizer has been started. */
export const IDLE_SESSION_STATE: SessionState = {
  text: '',
  currentWord: '',
  decision: { kind: 'idle' },
  match: null,
  suggestions: [],
  wordSuggestion: null,
  readingMotion: false,
  lastUtterance: null,
  rawLandmarks: null,
  running: false,
};

export class RecognitionSession {
  private readonly recognizer: Recognizer;
  private readonly config: SessionConfig;
  private readonly gate: LetterGate;
  private readonly temporalGate = new TemporalGate();
  private readonly buffer = new SpellingBuffer();

  private readonly listeners = new Set<SessionListener>();
  private readonly utteranceListeners = new Set<UtteranceListener>();

  private unsubscribe: (() => void) | null = null;
  private decision: GateDecision = { kind: 'idle' };
  private wordSuggestion: WordSuggestion | null = null;
  private readingMotion = false;
  private lastUtterance: Utterance | null = null;
  private rawLandmarks: Array<{ x: number; y: number; z?: number }> | null = null;
  private running = false;

  /** When the line last changed. Drives both the speak and the clear pause. */
  private lastActivityMs = 0;

  constructor(
    recognizer: Recognizer,
    config: Partial<SessionConfig> = {},
    gateConfig: Partial<GateConfig> = {},
  ) {
    this.recognizer = recognizer;
    this.config = { ...DEFAULT_SESSION_CONFIG, ...config };
    this.gate = new LetterGate(gateConfig);
  }

  get state(): SessionState {
    const currentWord = this.buffer.currentWord;
    return {
      text: this.buffer.text,
      currentWord,
      decision: this.decision,
      match: matchTail(this.buffer.text),
      suggestions: suggest(currentWord),
      wordSuggestion: this.wordSuggestion,
      readingMotion: this.readingMotion,
      lastUtterance: this.lastUtterance,
      rawLandmarks: this.rawLandmarks,
      running: this.running,
    };
  }

  subscribe(listener: SessionListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Fires when a word is finished and should be spoken aloud. */
  onUtterance(listener: UtteranceListener): () => void {
    this.utteranceListeners.add(listener);
    return () => {
      this.utteranceListeners.delete(listener);
    };
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.unsubscribe = this.recognizer.onPrediction((p) => this.handle(p));
    await this.recognizer.start();
    this.running = true;
    this.publish();
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    await this.recognizer.stop();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.gate.reset();
    this.temporalGate.reset();
    this.decision = { kind: 'idle' };
    this.wordSuggestion = null;
    this.readingMotion = false;
    this.rawLandmarks = null;
    this.running = false;
    this.publish();
  }

  /** Wipe the line. */
  clear(): void {
    this.buffer.clear();
    this.gate.reset();
    this.temporalGate.reset();
    this.decision = { kind: 'idle' };
    this.wordSuggestion = null;
    this.rawLandmarks = null;
    this.lastUtterance = null;
    this.publish();
  }

  /** Remove the last letter, for when the model gets one wrong. */
  backspace(): void {
    this.buffer.backspace();
    this.publish();
  }

  /**
   * Accept the letter on screen even though the gate would not.
   */
  acceptUnsure(): void {
    if (this.decision.kind !== 'unsure') return;
    this.buffer.accept(this.decision.label);
    this.decision = { kind: 'idle' };
    this.publish();
  }

  /**
   * Take the offered dynamic sign. Deliberately the only route by which a word
   * from the temporal model can reach the line.
   */
  acceptWordSuggestion(): void {
    const suggestion = this.wordSuggestion;
    if (suggestion === null) return;

    this.buffer.acceptWord(suggestion.word);
    this.wordSuggestion = null;
    this.gate.reset();
    this.decision = { kind: 'idle' };

    const utterance: Utterance = {
      text: suggestion.word,
      match: matchTail(suggestion.word),
    };
    this.lastUtterance = utterance;
    for (const listener of this.utteranceListeners) listener(utterance);

    this.publish();
  }

  /**
   * Replace the word being spelled with a dictionary completion.
   *
   * The 40-word vocabulary is already computed for every frame (`suggest`) and was
   * never shown. Offering it turns a 5-letter fingerspell into one tap, which
   * matters most on exactly the letters the model is worst at.
   */
  completeWord(word: string): void {
    const current = this.buffer.currentWord;
    for (let i = 0; i < current.length; i += 1) this.buffer.backspace();

    for (const character of word.trim().toUpperCase()) {
      this.buffer.accept(character as Parameters<SpellingBuffer['accept']>[0]);
    }

    this.gate.reset();
    this.decision = { kind: 'idle' };
    this.publish();
  }

  /** Wave off a wrong reading without waiting for it to time out. */
  dismissWordSuggestion(): void {
    if (this.wordSuggestion === null) return;
    this.wordSuggestion = null;
    this.publish();
  }

  private handle(prediction: Prediction): void {
    const hand = prediction.hand;
    const previous = this.decision;
    const previousSuggestion = this.wordSuggestion;
    this.rawLandmarks = hand?.rawLandmarks ?? null;
    this.readingMotion = hand?.motionMode === 'dynamic';

    // A suggestion nobody accepted withdraws itself rather than sitting there
    // implying the app is still waiting on the user.
    if (
      this.wordSuggestion !== null &&
      prediction.timestampMs - this.wordSuggestion.proposedAtMs > WORD_SUGGESTION_TTL_MS
    ) {
      this.wordSuggestion = null;
    }

    if (hand !== null) {
      this.lastActivityMs = prediction.timestampMs;

      // A dynamic reading only ever *offers* a word. See `temporal-gate.ts` for
      // why: at 78.8% on unseen signers, auto-inserting would corrupt roughly one
      // sentence in five with no way for the user to see it coming.
      if (hand.temporalProbabilities !== undefined) {
        const temporal = this.temporalGate.process(
          hand.temporalProbabilities,
          prediction.timestampMs,
        );
        if (temporal.kind === 'proposed') {
          this.wordSuggestion = {
            word: temporal.label.toUpperCase(),
            confidence: temporal.confidence,
            proposedAtMs: prediction.timestampMs,
          };
        }
      }
    }

    // Static letter gate. It runs regardless of any motion reading — fingerspelling
    // must never stall because the hand happened to move between letters.
    const next =
      hand === null
        ? this.gate.absent()
        : this.gate.push(hand.probabilities, prediction.timestampMs);
    this.decision = next;

    if (next.kind === 'commit') {
      this.buffer.accept(next.label);
      this.publish();
      return;
    }

    // A hand out of view is not nothing. It is the pause that ends a word.
    if (hand === null && this.onPause(prediction.timestampMs)) {
      this.publish();
      return;
    }

    const suggestionChanged = previousSuggestion !== this.wordSuggestion;
    if (previous.kind === 'idle' && next.kind === 'idle' && !suggestionChanged) return;
    this.publish();
  }

  /** Returns true when the pause changed something. */
  private onPause(nowMs: number): boolean {
    const word = this.buffer.currentWord;
    const idleMs = nowMs - this.lastActivityMs;

    if (word.length === 0) {
      if (this.buffer.text.length > 0 && idleMs >= this.config.clearPauseMs) {
        this.buffer.clear();
        this.gate.reset();
        this.temporalGate.reset();
        this.lastUtterance = null;
        return true;
      }
      return false;
    }

    if (idleMs < this.config.wordPauseMs) return false;

    const utterance: Utterance = { text: word, match: matchTail(word) };
    this.lastUtterance = utterance;
    this.buffer.space();
    this.lastActivityMs = nowMs;

    for (const listener of this.utteranceListeners) listener(utterance);
    return true;
  }

  private publish(): void {
    const state = this.state;
    for (const listener of this.listeners) listener(state);
  }
}
