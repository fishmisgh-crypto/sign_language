/**
 * Turns spelled letters into the three languages.
 *
 * The vocabulary is 40 words. Anything outside it has no translation, and the
 * app says so rather than guessing — a wrong translation shown confidently to
 * someone who cannot read the source language is worse than no translation.
 */
import { VOCABULARY } from '../data/content.ts';
import type { VocabularyEntry } from '../data/content.ts';

export type Match = {
  entry: VocabularyEntry;
  /** The spelled text that matched, e.g. "THANK YOU" for `thankyou`. */
  matched: string;
};

/** Spelled text to a lookup key: case-folded, punctuation-free, unspaced. */
function key(spelled: string): string {
  return spelled.toLowerCase().replace(/[^a-z]/g, '');
}

const BY_KEY = new Map(VOCABULARY.map((e) => [e.label, e]));

/** Longest word count any single entry spans, so "THANK YOU" can match. */
const MAX_WORDS = Math.max(
  1,
  ...VOCABULARY.map((e) => e.english.trim().split(/\s+/).length),
);

/**
 * The translation for the end of what has been spelled, if there is one.
 *
 * Matches the longest run of trailing words first, so "THANK YOU" wins over
 * "YOU". Returns null when nothing in the vocabulary matches, which is the
 * common case and not an error.
 */
export function matchTail(text: string): Match | null {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return null;

  for (let take = Math.min(MAX_WORDS, words.length); take >= 1; take -= 1) {
    const slice = words.slice(words.length - take);
    const entry = BY_KEY.get(key(slice.join('')));
    if (entry) return { entry, matched: slice.join(' ') };
  }
  return null;
}

/**
 * Vocabulary words that start with what is being spelled.
 *
 * Fingerspelling is slow and the model is imperfect, so showing where a word is
 * heading lets the user stop early. An exact match is not a suggestion — it is
 * already shown as the translation — so it is excluded.
 */
export function suggest(prefix: string, limit = 3): VocabularyEntry[] {
  const k = key(prefix);
  if (k.length < 2) return [];
  return VOCABULARY.filter((e) => e.label.startsWith(k) && e.label !== k).slice(
    0,
    limit,
  );
}
