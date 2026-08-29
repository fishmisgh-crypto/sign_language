/**
 * What to say, and in which language — decided as pure functions so the rules
 * can be tested without a speaker.
 *
 * THE CONSTRAINT THAT SHAPES ALL OF THIS
 *
 * Speaking Amharic aloud is not a given. Phone text-to-speech engines mostly do
 * not ship an Amharic voice, and the major cloud voice services do not offer
 * one either — ElevenLabs, for instance, can transcribe Amharic but cannot
 * speak it. So the app cannot assume it will ever be able to say ውሃ out loud.
 *
 * The response is not to pretend. The text is always shown, large; speech is an
 * enhancement on top of it. When the requested language has no voice, the app
 * speaks the best language it does have and says which one that was, so a
 * hearing listener is never quietly given English while the screen shows
 * Amharic and nobody knows why.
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

/** Which languages this device can actually speak. */
export type VoiceAvailability = Readonly<Record<SpeechLanguage, boolean>>;

export const NO_VOICES: VoiceAvailability = { am: false, om: false, en: false };

/**
 * Match the device's voice list against the languages we care about.
 *
 * Matching is on the language subtag: a device offering `en-AU` can speak
 * English, and refusing it over the region would silence the app for no reason.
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
 * The language to speak in, given what the user wants and what exists.
 *
 * Returns null when the device can say nothing at all, which is a real state on
 * a phone with no TTS engine installed and must not be confused with silence
 * caused by a bug.
 */
export function pickLanguage(
  preferred: SpeechLanguage,
  availability: VoiceAvailability,
): SpeechLanguage | null {
  if (availability[preferred]) return preferred;
  // English is the fallback because it is the one language a phone almost
  // always has, not because it is more important.
  if (availability.en) return 'en';
  return null;
}

/**
 * The words to speak for a finished sign.
 *
 * Returns null when there is nothing sayable in that language: an unrecognised
 * word has no Amharic translation, and inventing one would be worse than
 * staying quiet.
 */
export function textFor(utterance: Utterance, language: SpeechLanguage): string | null {
  const entry = utterance.match?.entry;

  if (language === 'am') return entry?.amharic ?? null;
  if (language === 'om') return entry?.oromo ?? null;

  // English can always fall back to the letters that were actually spelled.
  const english = entry?.english ?? utterance.text.trim().toLowerCase();
  return english.length > 0 ? english : null;
}

export type SpeechPlan = {
  language: SpeechLanguage;
  text: string;
  /** True when this is not the language the user asked for. */
  substituted: boolean;
};

/**
 * Everything needed to speak one finished word, or null if nothing can be said.
 *
 * Falls through language by language rather than giving up at the first miss:
 * a device with an Amharic voice but an unrecognised word should still say the
 * word in English rather than nothing at all.
 */
export function planSpeech(
  utterance: Utterance,
  preferred: SpeechLanguage,
  availability: VoiceAvailability,
): SpeechPlan | null {
  const chosen = pickLanguage(preferred, availability);
  if (chosen === null) return null;

  const text = textFor(utterance, chosen);
  if (text !== null) {
    return { language: chosen, text, substituted: chosen !== preferred };
  }

  // The chosen language has a voice but nothing to say for this word.
  if (chosen !== 'en' && availability.en) {
    const english = textFor(utterance, 'en');
    if (english !== null) return { language: 'en', text: english, substituted: true };
  }
  return null;
}
