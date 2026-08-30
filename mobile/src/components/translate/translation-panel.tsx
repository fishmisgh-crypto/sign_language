import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '../themed-text';
import { Icon } from '../ui/icon';
import { ReadingDial } from './reading-dial';

import { Motion, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SpeechLanguage, SpeechPlan } from '@/speech/policy';
import { LANGUAGE_NAMES } from '@/speech/policy';
import { present } from '@/text/present';
import type { SessionState } from '@/vision/session';

/**
 * The panel under the camera: what was read, and what it means.
 *
 * Reading order is the design. Two people use this at once — the person signing,
 * glancing down, and the person reading, often across a table and not holding the
 * phone — so it runs small to large: what the camera sees this instant, then the
 * line so far, then the meaning at the largest size in the app.
 *
 * The one authored motion in the product lives here: a finished translation rises
 * into place. Everything else is instant, so that one moment reads as an arrival.
 */
export function TranslationPanel({
  state,
  language,
  spoken,
  voiceUnavailable,
  onAcceptUnsure,
  onAcceptWord,
  onDismissWord,
  onUseSuggestion,
}: {
  state: SessionState;
  /** The chosen language. Decides which line is largest. */
  language: SpeechLanguage;
  spoken: SpeechPlan | null;
  voiceUnavailable: boolean;
  onAcceptUnsure: () => void;
  onAcceptWord: () => void;
  onDismissWord: () => void;
  onUseSuggestion: (word: string) => void;
}) {
  const theme = useTheme();
  const entry = state.match?.entry;
  const hasText = state.text.trim().length > 0;

  const suggestions = state.currentWord.length > 0 ? state.suggestions.slice(0, 6) : [];

  return (
    <View style={styles.panel}>
      <View style={styles.readingRow}>
        <ReadingDial decision={state.decision} />

        <View style={styles.readingRight}>
          <SpelledLine text={state.text} currentWord={state.currentWord} />

          {state.decision.kind === 'unsure' ? (
            <OfferChip
              tone={theme.warning}
              icon="plus"
              label={`Add ${labelFor(state.decision.label)}`}
              onPress={onAcceptUnsure}
            />
          ) : null}

          {state.wordSuggestion !== null ? (
            <OfferChip
              tone={theme.tint}
              icon="layers"
              label={`Add “${state.wordSuggestion.word}”`}
              onPress={onAcceptWord}
              onDismiss={onDismissWord}
            />
          ) : null}
        </View>
      </View>

      {suggestions.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <Pressable
              key={suggestion.label}
              accessibilityRole="button"
              accessibilityLabel={`Finish the word as ${suggestion.english}`}
              onPress={() => onUseSuggestion(suggestion.label.toUpperCase())}
              style={({ pressed }) => [
                styles.suggestion,
                { backgroundColor: pressed ? theme.surfaceActive : theme.surfaceRaised },
              ]}>
              <ThemedText type="subhead">{suggestion.label.toUpperCase()}</ThemedText>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.meaning, { borderTopColor: theme.separator }]}>
        {entry !== undefined ? (
          <Arrival key={`${entry.label}-${language}`}>
            <Meaning entry={entry} language={language} />
          </Arrival>
        ) : (
          <ThemedText type="callout" color="textSecondary">
            {hasText ? 'Keep going.' : 'Waiting for a sign.'}
          </ThemedText>
        )}
      </View>

      <SpeechLine spoken={spoken} voiceUnavailable={voiceUnavailable} />
    </View>
  );
}

/**
 * The translation, with the chosen language leading.
 *
 * The lead is the largest type in the product because it is the line a stranger
 * across a table has to read. The other two stay in a fixed order beneath it, so
 * switching words never reshuffles the panel under somebody's eyes.
 */
function Meaning({
  entry,
  language,
}: {
  entry: { english: string; amharic: string; oromo: string; transliteration: string };
  language: SpeechLanguage;
}) {
  const { lead, rest, romanized } = present(entry, language);

  return (
    <>
      <ThemedText type="display" ethiopic={lead.ethiopic} numberOfLines={2}>
        {lead.text}
      </ThemedText>
      {romanized !== null ? (
        <ThemedText type="subhead" color="textTertiary">
          {romanized}
        </ThemedText>
      ) : null}
      <View style={styles.otherLanguages}>
        <ThemedText
          type="title3"
          color="textSecondary"
          ethiopic={rest[0].ethiopic}
          numberOfLines={1}
          style={styles.flex}>
          {rest[0].text}
        </ThemedText>
        <ThemedText
          type="callout"
          color="textSecondary"
          ethiopic={rest[1].ethiopic}
          numberOfLines={1}>
          {rest[1].text}
        </ThemedText>
      </View>
    </>
  );
}

/**
 * The one authored moment: a finished translation rises 10pt and fades in.
 *
 * Exponential ease-out from an already-visible default, so a dropped frame leaves
 * readable text rather than a blank line.
 */
function Arrival({ children }: { children: React.ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: Motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
      }}>
      {children}
    </Animated.View>
  );
}

/**
 * The line as it is being built, with the word in progress separated from what is
 * already settled — otherwise nobody can tell which letters are still theirs to undo.
 */
function SpelledLine({ text, currentWord }: { text: string; currentWord: string }) {
  const theme = useTheme();
  const settled = text.slice(0, text.length - currentWord.length);

  if (text.length === 0) {
    return (
      <ThemedText type="title3" color="textSecondary" style={styles.line}>
        —
      </ThemedText>
    );
  }

  return (
    <ThemedText type="title3" style={styles.line} numberOfLines={2}>
      <ThemedText type="title3" color="textSecondary" style={styles.line}>
        {settled}
      </ThemedText>
      <ThemedText type="title3" style={[styles.line, { color: theme.tint }]}>
        {currentWord}
      </ThemedText>
    </ThemedText>
  );
}

/** Something the app is offering. Nothing here happens without a tap. */
function OfferChip({
  tone,
  icon,
  label,
  onPress,
  onDismiss,
}: {
  tone: string;
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
  onDismiss?: () => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.offerRow}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.offer,
          { backgroundColor: pressed ? theme.surfaceActive : `${tone}22`, borderColor: tone },
        ]}>
        <Icon name={icon} size={15} color={tone} strokeWidth={2.2} />
        <ThemedText type="subhead" style={{ color: tone }} numberOfLines={1}>
          {label}
        </ThemedText>
      </Pressable>

      {onDismiss !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onDismiss}
          style={({ pressed }) => [
            styles.dismiss,
            { backgroundColor: pressed ? theme.surfaceActive : theme.surfaceRaised },
          ]}>
          <Icon name="x" size={14} color={theme.textSecondary} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Which language was spoken aloud.
 *
 * Most phones carry no Amharic voice. The app speaks the closest one it has and says
 * which, because a listener being quietly handed English while the screen shows
 * Amharic is the kind of thing nobody notices until it matters.
 */
function SpeechLine({
  spoken,
  voiceUnavailable,
}: {
  spoken: SpeechPlan | null;
  voiceUnavailable: boolean;
}) {
  const theme = useTheme();

  if (voiceUnavailable) {
    return (
      <View style={styles.speech}>
        <Icon name="volume-off" size={14} color={theme.textTertiary} strokeWidth={2} />
        <ThemedText type="footnote" color="textSecondary" style={styles.flex}>
          No voice on this phone — text only
        </ThemedText>
      </View>
    );
  }

  if (spoken === null) return null;

  return (
    <View style={styles.speech}>
      <Icon
        name="volume-2"
        size={14}
        color={spoken.substituted ? theme.warning : theme.live}
        strokeWidth={2}
      />
      <ThemedText
        type="footnote"
        color={spoken.substituted ? 'warning' : 'textSecondary'}
        style={styles.flex}>
        {spoken.substituted
          ? `Spoken in ${LANGUAGE_NAMES[spoken.language]}`
          : `Spoken in ${LANGUAGE_NAMES[spoken.language]}`}
      </ThemedText>
    </View>
  );
}

function labelFor(label: string): string {
  if (label === 'space') return 'a space';
  if (label === 'del') return 'a delete';
  return label;
}

const styles = StyleSheet.create({
  panel: {
    gap: Space.md,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.lg,
  },
  readingRight: {
    flex: 1,
    gap: Space.sm,
    paddingTop: Space.xs,
  },
  line: {
    letterSpacing: 3,
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Space.sm,
  },
  offer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    minHeight: 38,
    paddingHorizontal: Space.md,
    borderRadius: Radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dismiss: {
    width: 38,
    borderRadius: Radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestions: {
    flexDirection: 'row',
    gap: Space.sm,
    paddingVertical: 2,
  },
  suggestion: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: Space.md,
    borderRadius: Radius.chip,
  },
  meaning: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Space.md,
    gap: Space.xs,
    minHeight: 76,
    justifyContent: 'center',
  },
  otherLanguages: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  speech: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    minHeight: 18,
  },
  flex: {
    flex: 1,
  },
});
