import { StyleSheet, View } from 'react-native';

import { ThemedText } from '../themed-text';

import { ETHIOPIC_FONT, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SpeechPlan } from '@/speech/policy';
import { LANGUAGE_NAMES } from '@/speech/policy';
import type { SessionState } from '@/vision/session';

/**
 * The output panel, and the reason the type here is so much larger than a
 * normal app's: this is read by the *other* person, across a table, at an
 * angle, once. It gets the whole bottom of the screen.
 *
 * Amharic leads when there is a translation, because that is what the listener
 * needs; the spelled letters stay visible above it so the signer can see which
 * letter the model got wrong.
 */
export function LiveLine({
  state,
  spoken,
  voiceUnavailable,
}: {
  state: SessionState;
  /** What was last actually said out loud, if anything. */
  spoken: SpeechPlan | null;
  /** True when the device has no voice at all. */
  voiceUnavailable: boolean;
}) {
  const theme = useTheme();
  const entry = state.match?.entry;
  const hasText = state.text.trim().length > 0;

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: theme.background, borderColor: theme.border },
      ]}>
      <SpelledLine text={state.text} currentWord={state.currentWord} />

      {entry !== undefined ? (
        <View style={styles.translation}>
          <ThemedText type="display" style={styles.amharic} numberOfLines={2}>
            {entry.amharic}
          </ThemedText>
          <ThemedText type="lead" themeColor="textSecondary">
            {entry.transliteration}
          </ThemedText>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <ThemedText type="lead">{entry.oromo}</ThemedText>
          <ThemedText type="default" themeColor="textSecondary">
            {entry.english}
          </ThemedText>
        </View>
      ) : (
        <View style={styles.translation}>
          <ThemedText type="lead" themeColor="textSecondary">
            {hasText
              ? // Honest, and specific about why. A guessed translation shown
                // to someone who cannot read the source language is worse than
                // no translation at all.
                'Not one of the 40 words in the dictionary — spelled out only.'
              : 'Spell a word. Drop your hand when you finish it.'}
          </ThemedText>
        </View>
      )}

      <SpeechStatus spoken={spoken} voiceUnavailable={voiceUnavailable} />
    </View>
  );
}

/** The letters as they land, with the word in progress picked out. */
function SpelledLine({ text, currentWord }: { text: string; currentWord: string }) {
  const done = text.slice(0, text.length - currentWord.length);

  return (
    <View style={styles.spelled}>
      <ThemedText type="label" themeColor="textSecondary">
        Spelled
      </ThemedText>
      <ThemedText type="subtitle" style={styles.spelledText} numberOfLines={2}>
        {text.length === 0 ? (
          <ThemedText type="subtitle" themeColor="textSecondary" style={styles.spelledText}>
            —
          </ThemedText>
        ) : (
          <>
            <ThemedText type="subtitle" themeColor="textSecondary" style={styles.spelledText}>
              {done}
            </ThemedText>
            <ThemedText type="subtitle" style={styles.spelledText}>
              {currentWord}
            </ThemedText>
          </>
        )}
      </ThemedText>
    </View>
  );
}

/**
 * What actually came out of the speaker.
 *
 * Most phones have no Amharic voice, so the app often speaks English while the
 * screen shows Amharic. Saying which language was used turns a confusing
 * mismatch into an understood limitation.
 */
function SpeechStatus({
  spoken,
  voiceUnavailable,
}: {
  spoken: SpeechPlan | null;
  voiceUnavailable: boolean;
}) {
  const theme = useTheme();

  if (voiceUnavailable) {
    return (
      <View style={styles.status}>
        <ThemedText type="small" themeColor="warning">
          This phone has no text-to-speech voice — text only.
        </ThemedText>
      </View>
    );
  }

  if (spoken === null) return null;

  return (
    <View style={styles.status}>
      <View style={[styles.speakDot, { backgroundColor: theme.live }]} />
      <ThemedText type="small" themeColor={spoken.substituted ? 'warning' : 'textSecondary'}>
        {spoken.substituted
          ? `Spoken in ${LANGUAGE_NAMES[spoken.language]} — no Amharic voice on this phone`
          : `Spoken in ${LANGUAGE_NAMES[spoken.language]}`}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  spelled: {
    gap: Spacing.half,
  },
  spelledText: {
    letterSpacing: 3,
  },
  translation: {
    gap: Spacing.one,
  },
  amharic: {
    fontFamily: ETHIOPIC_FONT,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Spacing.two,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  speakDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
});
