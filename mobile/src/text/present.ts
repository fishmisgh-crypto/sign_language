import type { SpeechLanguage } from '../speech/policy.ts';

/**
 * Which language leads, and in what order the rest follow.
 *
 * Choosing a language has to change what you *see*, not only what you hear. An app
 * set to Afaan Oromo that still puts Amharic at 40pt and Oromo underneath in grey has
 * not really been set to Afaan Oromo — it has been given a preference it ignores
 * everywhere the person is actually looking.
 *
 * So one shape, used by the translation panel, the history list and the phrase sheet:
 * the chosen language first and largest, the other two beneath it in a fixed order so
 * the layout never jumps around between words.
 */

export type Rendered = {
  text: string;
  /** True for Amharic, which needs the Ethiopic face or renders as empty boxes. */
  ethiopic: boolean;
  language: SpeechLanguage;
};

export type Presentation = {
  /** The chosen language. Largest on screen. */
  lead: Rendered;
  /** The other two, in a stable order. */
  rest: Rendered[];
  /**
   * The Latin spelling of the lead, when the lead is Amharic and one exists.
   *
   * Shown under the Fidel because it is the line that lets somebody who cannot read
   * Ethiopic say the word out loud — which is most of the point of a phrase they are
   * showing to a stranger.
   */
  romanized: string | null;
};

type Trilingual = {
  english: string;
  amharic: string;
  oromo: string;
  transliteration?: string;
};

export function present(entry: Trilingual, language: SpeechLanguage): Presentation {
  const parts: Record<SpeechLanguage, Rendered> = {
    am: { text: entry.amharic, ethiopic: true, language: 'am' },
    om: { text: entry.oromo, ethiopic: false, language: 'om' },
    en: { text: entry.english, ethiopic: false, language: 'en' },
  };

  // A fixed order for the followers, so switching words never reshuffles the panel.
  const order: SpeechLanguage[] = ['am', 'om', 'en'];
  const rest = order.filter((code) => code !== language).map((code) => parts[code]);

  const transliteration = entry.transliteration?.trim() ?? '';

  return {
    lead: parts[language],
    rest,
    romanized: language === 'am' && transliteration.length > 0 ? transliteration : null,
  };
}
