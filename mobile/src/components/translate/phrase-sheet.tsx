import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '../themed-text';
import { Icon } from '../ui/icon';

import { HIT, Radius, Space } from '@/constants/theme';
import { PHRASES, type Phrase } from '@/data/content';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import type { SpeechLanguage } from '@/speech/policy';
import { present } from '@/text/present';

/**
 * Ready-made sentences, for the moments signing letter by letter is too slow.
 *
 * A sheet rather than a screen: this is a self-contained errand you leave as soon as
 * you have what you came for, and it should never lose the camera behind it.
 */
export function PhraseSheet({
  visible,
  language,
  onClose,
  onSpeak,
}: {
  visible: boolean;
  /** The chosen language leads each row, exactly as it does everywhere else. */
  language: SpeechLanguage;
  onClose: () => void;
  onSpeak: (phrase: Phrase) => void;
}) {
  const theme = useTheme();
  const { margin, bottom } = useLayout();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={[styles.backdrop, { backgroundColor: theme.scrim }]}
        onPress={onClose}
      />

      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.background,
            paddingBottom: bottom + Space.lg,
          },
        ]}>
        <View style={[styles.grabber, { backgroundColor: theme.surfaceActive }]} />

        <View style={[styles.header, { paddingHorizontal: margin }]}>
          <ThemedText type="title2">Phrases</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={({ pressed }) => [
              styles.close,
              { backgroundColor: pressed ? theme.surfaceActive : theme.surface },
            ]}>
            <Icon name="x" size={16} color={theme.textSecondary} strokeWidth={2.4} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.list, { paddingHorizontal: margin }]}
          showsVerticalScrollIndicator={false}>
          {PHRASES.map((phrase) => (
            <Pressable
              key={phrase.id}
              accessibilityRole="button"
              accessibilityLabel={`Show and speak: ${phrase.english}`}
              onPress={() => {
                onSpeak(phrase);
                onClose();
              }}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? theme.surfaceActive : theme.surface },
              ]}>
              <View style={styles.rowText}>
                {(() => {
                  const shown = present(phrase, language);
                  return (
                    <>
                      <ThemedText type="title3" ethiopic={shown.lead.ethiopic} numberOfLines={3}>
                        {shown.lead.text}
                      </ThemedText>
                      <ThemedText
                        type="callout"
                        color="textSecondary"
                        ethiopic={shown.rest[0].ethiopic}
                        numberOfLines={2}>
                        {shown.rest[0].text}
                      </ThemedText>
                      <ThemedText
                        type="footnote"
                        color="textSecondary"
                        ethiopic={shown.rest[1].ethiopic}
                        numberOfLines={2}>
                        {shown.rest[1].text}
                      </ThemedText>
                    </>
                  );
                })()}
              </View>
              <View style={[styles.speak, { backgroundColor: theme.tintQuiet }]}>
                <Icon name="volume-2" size={16} color={theme.tint} strokeWidth={2} />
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
    flex: 1,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '86%',
    borderTopLeftRadius: Radius.panel,
    borderTopRightRadius: Radius.panel,
    paddingTop: Space.sm,
    gap: Space.lg,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    gap: Space.sm,
    paddingBottom: Space.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    minHeight: HIT,
    padding: Space.lg,
    borderRadius: Radius.card,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  speak: {
    width: 38,
    height: 38,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
