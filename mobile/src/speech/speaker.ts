/**
 * The thin layer between the speech policy and the device's voice.
 *
 * All the decisions live in `policy.ts` and are tested there. This file only
 * asks the OS what it can say and then says it.
 */
import * as Speech from 'expo-speech';

import {
  LANGUAGE_TAGS,
  NO_VOICES,
  availabilityFrom,
  planSpeech,
  type SpeechLanguage,
  type SpeechPlan,
  type VoiceAvailability,
} from './policy.ts';
import type { Utterance } from '../vision/session.ts';

export class Speaker {
  private availability: VoiceAvailability = NO_VOICES;
  private ready = false;

  /** What this device turned out to be able to say. */
  get voices(): VoiceAvailability {
    return this.availability;
  }

  get isReady(): boolean {
    return this.ready;
  }

  /**
   * Ask the OS which voices exist.
   *
   * Worth doing once at startup rather than per word: the answer decides what
   * the settings screen may offer, and offering Amharic on a phone that cannot
   * say it would be a promise the app breaks on every word.
   */
  async prepare(): Promise<VoiceAvailability> {
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      this.availability = availabilityFrom(voices.map((v) => v.language));
    } catch {
      // Some devices have no TTS engine at all. That is a real state, not an
      // error to surface as a crash — the app still works, silently.
      this.availability = NO_VOICES;
    }
    this.ready = true;
    return this.availability;
  }

  /**
   * Say a finished word. Returns what was actually spoken, or null for silence.
   *
   * Utterances queue rather than interrupt: if two words are finished in quick
   * succession, both belong in the conversation.
   */
  speak(utterance: Utterance, preferred: SpeechLanguage): SpeechPlan | null {
    const plan = planSpeech(utterance, preferred, this.availability);
    if (plan === null) return null;

    Speech.speak(plan.text, {
      // The voice, not the language. Amharic spoken through an English voice reads a
      // transliteration, so asking that engine for `am-ET` would silence it.
      language: LANGUAGE_TAGS[plan.voice][0],
      // Slightly under natural pace. These are single words heard once, often across
      // a table, by someone not expecting them.
      rate: 0.92,
    });
    return plan;
  }

  stop(): void {
    Speech.stop();
  }
}
