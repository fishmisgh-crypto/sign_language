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

/** 32 dictionary entries: the 26 letters plus 6 word signs. */
export const SIGNS: readonly SignDefinition[] = SIGNS_DATA;

/**
 * Whether the camera can actually check this sign.
 *
 * The classifier was trained on the 26 fingerspelled letters and nothing else.
 * The word signs are taught but cannot be graded, and the UI must not offer a
 * "try it" affordance that silently never succeeds — the previous app did, and
 * it read as broken rather than as out of scope.
 */
export function isRecognizable(sign: SignDefinition): boolean {
  return sign.category === 'Alphabet';
}

/**
 * The bundled illustration for a sign, or null where no artwork exists.
 *
 * Only the alphabet was illustrated (29 PNGs covering A–Z plus del/space).
 */
export function illustrationName(sign: SignDefinition): string | null {
  return isRecognizable(sign) ? `sign_${sign.id.toLowerCase()}` : null;
}

const BY_LABEL = new Map(VOCABULARY.map((e) => [e.label, e]));

/**
 * Look up a spelled word. Returns undefined for anything not in the 40 —
 * arbitrary spelling is ordinary input here, not an error.
 */
export function vocabularyFor(label: string): VocabularyEntry | undefined {
  return BY_LABEL.get(label.trim().toLowerCase());
}
