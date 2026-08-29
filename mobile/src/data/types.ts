/**
 * The shapes of the trilingual content.
 *
 * These types are shared by the generated data modules and by `content.ts`,
 * so a change here fails the typecheck at every call site rather than at
 * runtime on a device.
 */

/** One of the 40 curated words, in English, Amharic and Afaan Oromo. */
export type VocabularyEntry = {
  /** Lowercase slug used to look the word up. */
  label: string;
  english: string;
  /** Ethiopic script. Needs NotoSansEthiopic or it renders as tofu. */
  amharic: string;
  /** Latin transliteration of the Amharic, for a non-Ethiopic reader. */
  transliteration: string;
  /** Afaan Oromo in Qubee (Latin). */
  oromo: string;
  note: string | null;
};

export type PhraseCategory = 'Essential' | 'Everyday';

export type SignCategory = 'Alphabet' | 'Greetings' | 'Questions' | 'Everyday Words';

export type HandshapeGroup =
  | 'Fist'
  | 'Flat Hand'
  | 'Index Finger'
  | 'Open Hand'
  | 'Two Fingers';

/** A preset sentence the user can show or speak without spelling it. */
export type Phrase = {
  id: string;
  english: string;
  amharic: string;
  oromo: string;
  category: PhraseCategory;
  /**
   * False for every phrase: none of these translations has been checked by a
   * native speaker. The flag travels with the data so the UI cannot lose the
   * caveat while reusing the sentence.
   */
  verified: boolean;
};

/** A dictionary entry for the Learn tab. */
export type SignDefinition = {
  id: string;
  title: string;
  category: SignCategory;
  /** Coarse handshape family, used to group similar-looking signs. */
  handshapeGroup: HandshapeGroup;
  /** One-line description of the handshape. */
  cue: string;
  breakdownSteps: string[];
  /** True for J and Z, which are strokes through the air, not a static pose. */
  isMotionSign: boolean;
  motionDescription: string | null;
  /** The mistake people actually make. The most valuable field here. */
  commonMistake: string | null;
  sampleWords: string[];
};
