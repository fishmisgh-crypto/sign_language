/**
 * The app's trilingual content, and the small amount of logic that decides
 * what the app is allowed to claim about it.
 *
 * The data is generated from `shared/data/*.json` by
 * `scripts/generate-content.mjs`. Import from here, never from the
 * `.generated.ts` modules directly.
 */
import { PHRASES_DATA } from './phrases.generated.ts';
import { SIGNS_DATA } from './signs.generated.ts';
import type { Phrase, SignDefinition, VocabularyEntry } from './types.ts';
import { VOCABULARY_DATA } from './vocabulary.generated.ts';
import { TEMPORAL_LABELS } from '../vision/temporal-contract.generated.ts';

export type {
  HandshapeGroup,
  Phrase,
  PhraseCategory,
  SignCategory,
  SignDefinition,
  VocabularyEntry,
} from './types.ts';

/** 40 curated words in English, Amharic and Afaan Oromo. */
export const VOCABULARY: readonly VocabularyEntry[] = VOCABULARY_DATA;

/** 7 preset sentences. None verified by a native speaker — see `verified`. */
export const PHRASES: readonly Phrase[] = PHRASES_DATA;

/** 32 dictionary entries: the 26 letters plus word signs. */
export const SIGNS: readonly SignDefinition[] = SIGNS_DATA;

/**
 * Whether the camera can actually check this sign.
 *
 * Checks if the sign is in the static manual alphabet (A-Z) or in the
 * verified temporal sign vocabulary (boy, bye, close, dad, drink, finish).
 */
export function isRecognizable(sign: SignDefinition): boolean {
  if (sign.category === 'Alphabet') return true;
  const lowerId = sign.id.toLowerCase();
  return (TEMPORAL_LABELS as readonly string[]).includes(lowerId);
}

/**
 * The bundled illustration for a sign, or null where no artwork exists.
 *
 * Only the alphabet was illustrated (29 PNGs covering A–Z plus del/space).
 */
export function illustrationName(sign: SignDefinition): string | null {
  return sign.category === 'Alphabet' ? `sign_${sign.id.toLowerCase()}` : null;
}

const BY_LABEL = new Map(VOCABULARY.map((e) => [e.label, e]));

/**
 * Look up a spelled word. Returns undefined for anything not in the 40 —
 * arbitrary spelling is ordinary input here, not an error.
 */
export function vocabularyFor(label: string): VocabularyEntry | undefined {
  return BY_LABEL.get(label.trim().toLowerCase());
}
