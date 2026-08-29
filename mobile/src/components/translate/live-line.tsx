import { StyleSheet, View } from 'react-native';

import { ThemedText } from '../themed-text';
import { Icon } from '../ui/icon';

import { ETHIOPIC_FONT, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SpeechPlan } from '@/speech/policy';
import { LANGUAGE_NAMES } from '@/speech/policy';
import type { SessionState } from '@/vision/session';

/**
 * The translation output panel.
 *
 * Sits at the bottom of the screen with elevated surface background,
 * presenting high-contrast trilingual output:
 * Amharic (Fidel script), Afaan Oromo, and English.
 */
export function LiveLine({
  state,
  spoken,
  voiceUnavailable,
}: {
  state: SessionState;
  spoken: SpeechPlan | null;
  voiceUnavailable: boolean;
}) {
  const theme = useTheme();
  const entry = state.match?.entry;
  const hasText = state.text.trim().length > 0;

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: theme.surfacePrimary, borderColor: theme.border },
      ]}>
      <SpelledLine text={state.text} currentWord={state.currentWord} />

      {entry !== undefined ? (
        <View style={styles.translation}>
          <ThemedText type="display" style={styles.amharic} numberOfLines={2}>
            {entry.amharic}
          </ThemedText>
          {entry.transliteration ? (
            <ThemedText type="lead" themeColor="textSecondary">
              {entry.transliteration}
            </ThemedText>
          ) : null}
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
              ? 'Spelled out — not one of the 40 dictionary phrases.'
              : 'Spell a word. Drop your hand when finished.'}
          </ThemedText>
        </View>
      )}

      <SpeechStatus spoken={spoken} voiceUnavailable={voiceUnavailable} />
    </View>
  );
}

function SpelledLine({ text, currentWord }: { text: string; currentWord: string }) {
  const done = text.slice(0, text.length - currentWord.length);

  return (
    <View style={styles.spelled}>
      <ThemedText type="label" themeColor="textTertiary">
        SPELLED BUFFER
      </ThemedText>
      <ThemedText type="subtitle" style={styles.spelledText} numberOfLines={2}>
        {text.length === 0 ? (
          <ThemedText type="subtitle" themeColor="textTertiary" style={styles.spelledText}>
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
        <Icon name="volume-x" size={13} color={theme.warning} />
        <ThemedText type="small" themeColor="warning">
          No text-to-speech voice installed — text output only
        </ThemedText>
      </View>
    );
  }

  if (spoken === null) return null;

  return (
    <View style={styles.status}>
      <Icon name="volume-2" size={13} color={spoken.substituted ? theme.warning : theme.live} />
      <ThemedText type="small" themeColor={spoken.substituted ? 'warning' : 'textSecondary'}>
        {spoken.substituted
          ? `Spoken in ${LANGUAGE_NAMES[spoken.language]} (no Amharic voice on this phone)`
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
    letterSpacing: 2,
  },
  translation: {
    gap: Spacing.one,
  },
  amharic: {
    fontFamily: ETHIOPIC_FONT,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Spacing.one,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
