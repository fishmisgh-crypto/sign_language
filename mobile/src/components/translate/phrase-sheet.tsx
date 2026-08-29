import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '../themed-text';

import { ETHIOPIC_FONT, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { PHRASES, type Phrase } from '@/data/content';
import { useTheme } from '@/hooks/use-theme';

/**
 * The sentences that are too important to spell out.
 *
 * Fingerspelling "I am Deaf, please write to me" is about forty handshapes and
 * a minute of a stranger's patience. These are one tap, and they live inside
 * Translate rather than in their own tab because that is where they are needed
 * — mid-conversation, not while browsing.
 */
export function PhraseSheet({
  visible,
  onClose,
  onSpeak,
}: {
  visible: boolean;
  onClose: () => void;
  onSpeak: (phrase: Phrase) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: theme.scrim }]} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.background,
            borderColor: theme.border,
            paddingBottom: insets.bottom + Spacing.four,
          },
        ]}>
        <View style={[styles.grabber, { backgroundColor: theme.border }]} />
        <ThemedText type="title">Phrases</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Tap to speak it aloud and show it on screen.
        </ThemedText>

        <View style={[styles.caveat, { borderColor: theme.warning }]}>
          <ThemedText type="small" themeColor="warning">
            {/* The flag travels with the data, so the UI cannot lose the
                caveat while happily reusing the sentence. */}
            These translations have not been checked by a native speaker.
          </ThemedText>
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          {PHRASES.map((phrase) => (
            <Pressable
              key={phrase.id}
              accessibilityRole="button"
              accessibilityLabel={`Speak: ${phrase.english}`}
              onPress={() => {
                onSpeak(phrase);
                onClose();
              }}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="lead" style={styles.amharic} numberOfLines={2}>
                {phrase.amharic}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {phrase.english}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {phrase.oromo}
              </ThemedText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '85%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    alignSelf: 'center',
    marginBottom: Spacing.two,
  },
  caveat: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    padding: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
  list: {
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  row: {
    minHeight: MinTouchTarget,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    gap: Spacing.half,
  },
  amharic: {
    fontFamily: ETHIOPIC_FONT,
  },
  pressed: {
    opacity: 0.7,
  },
});
