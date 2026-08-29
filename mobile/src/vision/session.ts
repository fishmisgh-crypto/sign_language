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

  private handle(prediction: Prediction): void {
    const hand = prediction.hand;
    const previous = this.decision;
    this.rawLandmarks = hand?.rawLandmarks ?? null;

    if (hand !== null) {
      this.lastActivityMs = prediction.timestampMs;

      // 1. Evaluate temporal sequence if dynamic motion is active
      if (hand.temporalProbabilities) {
        const temporalDecision = this.temporalGate.process(
          hand.temporalProbabilities,
          prediction.timestampMs,
          hand.motionVelocity || 0,
        );

        if (temporalDecision.kind === 'commit') {
          const word = temporalDecision.label.toUpperCase();
          // Insert the whole word into the text buffer letter by letter
          if (this.buffer.currentWord.length > 0) {
            this.buffer.space();
          }
          for (let i = 0; i < word.length; i += 1) {
            const ch = word[i] as import('./contract.generated.ts').Label;
            this.buffer.accept(ch);
          }
          this.buffer.space();
          const utterance: Utterance = { text: word, match: matchTail(word) };
          this.lastUtterance = utterance;
          for (const listener of this.utteranceListeners) listener(utterance);

          // Dynamic sign commits produce an idle gate state (not a static letter commit)
          this.decision = { kind: 'idle' };
          this.gate.reset();
          this.publish();
          return;
        }

        if (temporalDecision.kind === 'analyzing') {
          // Show the closest static label as a holding hint, or idle
          this.decision = { kind: 'idle' };
          this.publish();
          return;
        }
      }
    }

    // 2. Static letter gate evaluation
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

    if (previous.kind === 'idle' && next.kind === 'idle') return;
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
