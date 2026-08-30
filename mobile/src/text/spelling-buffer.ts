/**
 * The text the user has spelled so far.
 *
 * Deliberately dull and fully synchronous: this is the one piece of state the
 * user can see changing letter by letter, so it must never lag the camera or
 * surprise them. `del` and `space` are ordinary predictions from the model, so
 * they arrive through the same door as the letters.
 */
import type { Label } from '../vision/contract.generated.ts';

export class SpellingBuffer {
  private characters: string[] = [];

  /** Everything spelled, with single spaces between words. */
  get text(): string {
    return this.characters.join('');
  }

  /** The word being spelled right now — what a live translation looks up. */
  get currentWord(): string {
    const text = this.text;
    const lastSpace = text.lastIndexOf(' ');
    return lastSpace === -1 ? text : text.slice(lastSpace + 1);
  }

  /** Completed and in-progress words, with empty runs dropped. */
  get words(): string[] {
    return this.text.split(' ').filter((w) => w.length > 0);
  }

  get isEmpty(): boolean {
    return this.characters.length === 0;
  }

  /**
   * Apply a committed prediction. Letters append; `del` and `space` do what
   * they say. Unknown labels are ignored rather than thrown — a frame loop is
   * the wrong place to raise.
   */
  accept(label: Label): void {
    if (label === 'del') {
      this.backspace();
    } else if (label === 'space') {
      this.space();
    } else if (label.length === 1) {
      this.characters.push(label);
    }
  }

  backspace(): void {
    this.characters.pop();
  }

  /** Adds a space, but never a leading or a doubled one. */
  space(): void {
    const last = this.characters[this.characters.length - 1];
    if (last === undefined || last === ' ') return;
    this.characters.push(' ');
  }

  /**
   * Append a whole word, as a dynamic sign produces.
   *
   * Separate from `accept` because a word is not a `Label`: the temporal model's
   * six classes are not in the 28-class static contract, and widening `Label` to
   * fit them would let a word reach code that assumes one character.
   */
  acceptWord(word: string): void {
    const trimmed = word.trim();
    if (trimmed.length === 0) return;
    this.space();
    for (const character of trimmed.toUpperCase()) {
      this.characters.push(character);
    }
    this.characters.push(' ');
  }

  clear(): void {
    this.characters = [];
  }
}
