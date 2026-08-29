/**
 * The inbound direction: English text to the handshapes that spell it.
 *
 * Without this the app is a megaphone rather than a translator — it would carry
 * the Deaf user's words out and nothing back. A hearing person types or speaks,
 * and the Deaf user reads the handshapes.
 */
import { MOTION_LABELS } from '../vision/contract.generated.ts';

export type HandshapeToken =
  /** A letter with an illustration to show. */
  | { kind: 'letter'; letter: string; illustration: string; isMotion: boolean }
  /** A word break. Rendered as a gap, not as a sign. */
  | { kind: 'space' }
  /**
   * A character the manual alphabet has no handshape for: digits, punctuation,
   * anything non-Latin. Shown as itself rather than dropped, because silently
   * deleting part of a sentence is worse than admitting the gap.
   */
  | { kind: 'unsupported'; char: string };

const MOTION = new Set<string>(MOTION_LABELS);

/**
 * Break text into the sequence of handshapes that spells it.
 *
 * Runs of whitespace collapse to a single break, and leading and trailing
 * whitespace is dropped, so a stray space while typing does not open a gap in
 * the middle of the sequence.
 */
export function fingerspell(text: string): HandshapeToken[] {
  const tokens: HandshapeToken[] = [];

  for (const char of text.trim()) {
    if (/\s/.test(char)) {
      if (tokens[tokens.length - 1]?.kind !== 'space') tokens.push({ kind: 'space' });
      continue;
    }

    const upper = char.toUpperCase();
    if (upper >= 'A' && upper <= 'Z') {
      tokens.push({
        kind: 'letter',
        letter: upper,
        illustration: `sign_${upper.toLowerCase()}`,
        isMotion: MOTION.has(upper),
      });
      continue;
    }

    tokens.push({ kind: 'unsupported', char });
  }

  return tokens;
}

/** How many characters of the text can actually be fingerspelled. */
export function coverage(tokens: HandshapeToken[]): {
  letters: number;
  unsupported: number;
} {
  let letters = 0;
  let unsupported = 0;
  for (const t of tokens) {
    if (t.kind === 'letter') letters += 1;
    else if (t.kind === 'unsupported') unsupported += 1;
  }
  return { letters, unsupported };
}
