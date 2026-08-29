/**
 * The conversation loop, with no buttons in it.
 *
 * You cannot press a button while you are signing — your hands are busy. So
 * nothing here waits for a tap: letters land when they are confident, a dropped
 * hand ends the word, the word is spoken aloud, and a longer pause clears the
 * line for the next thing you want to say.
 *
 * All of that is plain TypeScript driven by frame timestamps, so the entire
 * interaction can be tested without a camera, a speaker, or a device.
 */
import type { VocabularyEntry } from '../data/content.ts';
import { SpellingBuffer } from '../text/spelling-buffer.ts';
import { matchTail, suggest } from '../text/translator.ts';
import type { Match } from '../text/translator.ts';
import { LetterGate } from './letter-gate.ts';
import type { GateConfig, GateDecision } from './letter-gate.ts';
import type { Prediction, Recognizer } from './recognizer.ts';

export type SessionConfig = {
  /**
   * How long the hand must be out of view before the word counts as finished
   * and is spoken.
   *
   * Comfortably longer than the gap between two letters: a hand leaves the
   * frame for a few hundred milliseconds between handshapes, and speaking on
   * that would cut every word into pieces.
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
  /** As spelled, e.g. "WATER". */
  text: string;
  /** The translation, when the word is one of the 40. */
  match: Match | null;
};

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
  /** The most recent finished word. */
  lastUtterance: Utterance | null;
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
  lastUtterance: null,
  running: false,
};

export class RecognitionSession {
  private readonly recognizer: Recognizer;
  private readonly config: SessionConfig;
  private readonly gate: LetterGate;
  private readonly buffer = new SpellingBuffer();

  private readonly listeners = new Set<SessionListener>();
  private readonly utteranceListeners = new Set<UtteranceListener>();

  private unsubscribe: (() => void) | null = null;
  private decision: GateDecision = { kind: 'idle' };
  private lastUtterance: Utterance | null = null;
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
      lastUtterance: this.lastUtterance,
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
    // The gate holds timing state; leaving it primed across a stop would let a
    // stale refractory window swallow the first letter of the next session.
    this.gate.reset();
    this.decision = { kind: 'idle' };
    this.running = false;
    this.publish();
  }

  /** Wipe the line. */
  clear(): void {
    this.buffer.clear();
    this.gate.reset();
    this.decision = { kind: 'idle' };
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
   *
   * The escape hatch for J and Z, which are drawn in the air and can never be
   * committed from a still frame, and for the letters the model reads worst.
   * Without it those letters are simply unspellable.
   */
  acceptUnsure(): void {
    if (this.decision.kind !== 'unsure') return;
    this.buffer.accept(this.decision.label);
    this.decision = { kind: 'idle' };
    this.publish();
  }

  private handle(prediction: Prediction): void {
    const hand = prediction.hand;
    const previous = this.decision;
    const next =
      hand === null
        ? this.gate.absent()
        : this.gate.push(hand.probabilities, prediction.timestampMs);
    this.decision = next;

    // Any visible hand is activity, not just a committed letter. Measuring the
    // pause from the last commit instead would cut a word in half whenever a
    // letter took a while to settle — which is exactly when it is a hard one.
    if (hand !== null) this.lastActivityMs = prediction.timestampMs;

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

    // Otherwise, do not wake the UI thirty times a second over an empty frame.
    if (previous.kind === 'idle' && next.kind === 'idle') return;
    this.publish();
  }

  /** Returns true when the pause changed something. */
  private onPause(nowMs: number): boolean {
    const word = this.buffer.currentWord;
    const idleMs = nowMs - this.lastActivityMs;

    if (word.length === 0) {
      // Nothing pending. After long enough, take the line down so the next
      // sentence starts on a clean screen without anyone reaching for a button.
      if (this.buffer.text.length > 0 && idleMs >= this.config.clearPauseMs) {
        this.buffer.clear();
        this.gate.reset();
        this.lastUtterance = null;
        return true;
      }
      return false;
    }

    if (idleMs < this.config.wordPauseMs) return false;

    const utterance: Utterance = { text: word, match: matchTail(word) };
    this.lastUtterance = utterance;
    // Close the word so the next letters begin a new one.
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
