import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '../themed-text';
import { Icon } from '../ui/icon';

import { ETHIOPIC_FONT, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { PHRASES, type Phrase } from '@/data/content';
import { useTheme } from '@/hooks/use-theme';

/**
 * Quick access phrase sheet for everyday interactions.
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
            backgroundColor: theme.surfacePrimary,
            borderColor: theme.border,
            paddingBottom: insets.bottom + Spacing.four,
          },
        ]}>
        <View style={[styles.grabber, { backgroundColor: theme.border }]} />
        <View style={styles.sheetHeader}>
          <ThemedText type="subtitle">Everyday Phrases</ThemedText>
          <Pressable onPress={onClose} accessibilityLabel="Close phrasebook">
            <Icon name="x" size={16} color={theme.textTertiary} />
          </Pressable>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Tap any phrase to translate and speak it aloud immediately.
        </ThemedText>

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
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
                { backgroundColor: theme.surfaceInteractive, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <View style={styles.rowMain}>
                <ThemedText type="lead" style={styles.amharic} numberOfLines={2}>
                  {phrase.amharic}
                </ThemedText>
                <ThemedText type="default" style={{ fontWeight: '600' }}>
                  {phrase.english}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {phrase.oromo}
                </ThemedText>
              </View>
              <View style={[styles.speakIconWrap, { backgroundColor: `${theme.brand}22` }]}>
                <Icon name="volume-2" size={14} color={theme.brand} />
              </View>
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
    width: 36,
    height: 4,
    borderRadius: Radius.pill,
    alignSelf: 'center',
    marginBottom: Spacing.one,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  list: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  row: {
    minHeight: MinTouchTarget,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowMain: {
    flex: 1,
    gap: 3,
  },
  speakIconWrap: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amharic: {
    fontFamily: ETHIOPIC_FONT,
  },
  pressed: {
    opacity: 0.75,
  },
});
