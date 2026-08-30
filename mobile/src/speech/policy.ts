/**
 * What to say, in which language, with which voice — pure functions, so the rules
 * can be tested without a speaker.
 *
 * THE CONSTRAINT THAT SHAPES ALL OF THIS
 *
 * Most phones ship no Amharic voice, and many ship no Afaan Oromo voice. Treating
 * that as "the language does not work" would be giving up too early, because the two
 * languages fail differently:
 *
 *   - **Afaan Oromo is written in Latin script.** An English voice reading `Bishaan`
 *     produces recognisable Afaan Oromo. Nothing needs substituting.
 *   - **Amharic is written in Fidel**, which an English voice cannot read at all — but
 *     every word in the dictionary carries a transliteration, and an English voice
 *     reading `wuha` sounds far closer to ውሃ than the English word "water" does.
 *
 * So the language the user picked is what comes out, whatever voices the phone has.
 * Substitution is the last resort, not the first answer, and when it does happen the
 * app says so rather than quietly handing a listener a different language.
 */
import type { Utterance } from '../vision/session.ts';

export type SpeechLanguage = 'am' | 'om' | 'en';

export const SPEECH_LANGUAGES: readonly SpeechLanguage[] = ['am', 'om', 'en'];

/** BCP-47 tags to try for each language, best first. */
export const LANGUAGE_TAGS: Readonly<Record<SpeechLanguage, readonly string[]>> = {
  am: ['am-ET', 'am'],
  om: ['om-ET', 'om'],
  en: ['en-US', 'en-GB', 'en'],
};

export const LANGUAGE_NAMES: Readonly<Record<SpeechLanguage, string>> = {
  am: 'Amharic',
  om: 'Afaan Oromo',
  en: 'English',
};

/** Each language's name in itself, for the language picker. */
export const LANGUAGE_ENDONYMS: Readonly<Record<SpeechLanguage, string>> = {
  am: 'አማርኛ',
  om: 'Afaan Oromoo',
  en: 'English',
};

/** Which languages this device can actually speak. */
export type VoiceAvailability = Readonly<Record<SpeechLanguage, boolean>>;

export const NO_VOICES: VoiceAvailability = { am: false, om: false, en: false };

/**
 * Match the device's voice list against the languages we care about.
 *
 * Matching is on the language subtag: a device offering `en-AU` can speak English,
 * and refusing it over the region would silence the app for no reason.
 */
export function availabilityFrom(voiceLanguages: readonly string[]): VoiceAvailability {
  const subtags = new Set(
    voiceLanguages.map((tag) => tag.toLowerCase().split(/[-_]/)[0]).filter(Boolean),
  );
  return {
    am: subtags.has('am'),
    om: subtags.has('om'),
    en: subtags.has('en'),
  };
}

/**
 * The words for a finished sign, in one language.
 *
 * Returns null when there is nothing to say in that language: an unrecognised word
 * has no Amharic translation, and inventing one would be worse than staying quiet.
 */
export function textFor(utterance: Utterance, language: SpeechLanguage): string | null {
  const entry = utterance.match?.entry;

  if (language === 'am') return nonEmpty(entry?.amharic);
  if (language === 'om') return nonEmpty(entry?.oromo);

  // English can always fall back to the letters that were actually spelled.
  const english = entry?.english ?? utterance.text.trim().toLowerCase();
  return nonEmpty(english);
}

/**
 * The Latin spelling of an Amharic word, for a voice that cannot read Fidel.
 *
 * This is what makes Amharic work on a phone with no Amharic voice, and it is a real
 * pronunciation rather than a different language: `selam`, not "hello".
 */
export function romanized(utterance: Utterance): string | null {
  return nonEmpty(utterance.match?.entry.transliteration);
}

export type SpeechPlan = {
  /** The language being spoken. */
  language: SpeechLanguage;
  /** The words handed to the engine. */
  text: string;
  /** The voice doing the speaking, which is not always the language's own. */
  voice: SpeechLanguage;
  /** True only when a different language came out than the one that was asked for. */
  substituted: boolean;
};

/**
 * Everything needed to speak one finished word, or null if nothing can be said.
 *
 * The order matters. A native voice first; then the language's own words through a
 * voice that can pronounce them; and only then a different language.
 */
export function planSpeech(
  utterance: Utterance,
  preferred: SpeechLanguage,
  availability: VoiceAvailability,
): SpeechPlan | null {
  // 1. The phone has this language. Say it properly.
  if (availability[preferred]) {
    const text = textFor(utterance, preferred);
    if (text !== null) {
      return { language: preferred, text, voice: preferred, substituted: false };
    }
  }

  // 2. No native voice, but an English one can carry the words.
  if (availability.en && preferred !== 'en') {
    if (preferred === 'om') {
      // Qubee is Latin script. An English voice reads it directly.
      const oromo = textFor(utterance, 'om');
      if (oromo !== null) {
        return { language: 'om', text: oromo, voice: 'en', substituted: false };
      }
    }

    if (preferred === 'am') {
      // Fidel is unreadable to an English voice; its transliteration is not.
      const latin = romanized(utterance);
      if (latin !== null) {
        return { language: 'am', text: latin, voice: 'en', substituted: false };
      }
    }
  }

  // 3. Nothing in the chosen language. Say what there is, and admit the swap.
  for (const fallback of [preferred, 'en' as const]) {
    if (!availability[fallback]) continue;
    const text = textFor(utterance, fallback);
    if (text !== null) {
      return {
        language: fallback,
        text,
        voice: fallback,
        substituted: fallback !== preferred,
      };
    }
  }

  return null;
}

/**
 * The language to speak in, given what the user wants and what exists.
 *
 * Kept for callers that only need the language decision. `planSpeech` is the one that
 * knows a language can be spoken by another language's voice.
 */
export function pickLanguage(
  preferred: SpeechLanguage,
  availability: VoiceAvailability,
): SpeechLanguage | null {
  if (availability[preferred]) return preferred;
  if (availability.en) return 'en';
  return null;
}

function nonEmpty(value: string | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
