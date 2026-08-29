import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { SIGNS, illustrationName, isRecognizable } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';
import { PER_CLASS_RECALL, type Label } from '@/vision/contract.generated';

export default function SignDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const sign = typeof id === 'string' ? SIGNS.find((s) => s.id === id) : null;

  if (sign === null || sign === undefined) {
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <View style={styles.emptyWrap}>
          <Icon name="info" size={32} color={theme.textTertiary} />
          <ThemedText type="subtitle">Sign not found</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            This sign is not part of the current catalog.
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: theme.brand },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: theme.onBrand }}>
              Back to Catalog
            </ThemedText>
          </Pressable>
        </View>
      </View>
    );
  }

  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];
  const recall = isRecognizable(sign) ? PER_CLASS_RECALL[sign.id as Label] : undefined;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.two, borderColor: theme.border }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}>
          <Icon name="arrow-right" size={16} color={theme.text} style={{ transform: [{ rotate: '180deg' }] }} />
        </Pressable>
        <ThemedText type="smallBold">{sign.title}</ThemedText>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + BottomTabInset + Spacing.six },
        ]}
        showsVerticalScrollIndicator={false}>

        {/* Hero Card with Hand Illustration */}
        <View style={[styles.heroCard, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
          {source !== undefined && source !== null ? (
            <Image source={source} style={styles.art} contentFit="contain" transition={120} />
          ) : (
            <View style={[styles.wordArt, { backgroundColor: theme.surfaceInteractive }]}>
              <ThemedText type="display" style={styles.wordArtText}>
                {sign.title}
              </ThemedText>
            </View>
          )}

          <View style={styles.heroDetails}>
            <View style={styles.titleRow}>
              <ThemedText type="title">{sign.title}</ThemedText>
              {sign.isMotionSign ? (
                <View style={[styles.badge, { backgroundColor: `${theme.warning}22`, borderColor: theme.warning }]}>
                  <ThemedText type="label" themeColor="warning">
                    MOTION SIGN
                  </ThemedText>
                </View>
              ) : isRecognizable(sign) ? (
                <View style={[styles.badge, { backgroundColor: `${theme.live}22`, borderColor: theme.live }]}>
                  <ThemedText type="label" themeColor="live">
                    CAMERA VERIFIED
                  </ThemedText>
                </View>
              ) : (
                <View style={[styles.badge, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
                  <ThemedText type="label" themeColor="textTertiary">
                    DICTIONARY ONLY
                  </ThemedText>
                </View>
              )}
            </View>
            <ThemedText type="default" themeColor="textSecondary">
              {sign.cue}
            </ThemedText>
          </View>
        </View>

        {/* Motion Sign Notice */}
        {sign.isMotionSign && sign.motionDescription !== null && (
          <Callout
            title="Motion Gesture"
            tone="warning"
            body={`${sign.motionDescription} HandSign reads still handshapes, so ${sign.title} is always marked as unsure with tap-to-commit.`}
          />
        )}

        {/* Common Mistakes */}
        {sign.commonMistake !== null && sign.commonMistake.length > 0 && (
          <Callout title="Common Mistake" tone="neutral" body={sign.commonMistake} />
        )}

        {/* Sample Words */}
        {sign.sampleWords.length > 0 && (
          <View style={styles.section}>
            <ThemedText type="label" themeColor="textTertiary">
              COMMONLY USED IN
            </ThemedText>
            <View style={styles.chipRow}>
              {sign.sampleWords.map((word: string) => (
                <View
                  key={word}
                  style={[styles.chip, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
                  <ThemedText type="small">{word}</ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Accuracy Info */}
        {isRecognizable(sign) && recall !== undefined ? (
          <Callout
            title="Measured Verification Recall"
            tone="neutral"
            body={`${Math.round(recall * 100)}% on held-out test captures. Performance may vary under differing lighting and camera angles.`}
          />
        ) : (
          <Callout
            title="Reference Only"
            tone="neutral"
            body="This sign is included for learning and reference purposes."
          />
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          {isRecognizable(sign) && (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/learn/practice', params: { id: sign.id } })}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.brand },
                pressed && styles.pressed,
              ]}>
              <Icon name="camera" size={16} color={theme.onBrand} />
              <ThemedText type="smallBold" style={{ color: theme.onBrand }}>
                Practice with Camera
              </ThemedText>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { backgroundColor: theme.surfaceInteractive, borderColor: theme.border },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold">Back to Catalog</ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function Callout({
  title,
  tone,
  body,
}: {
  title: string;
  tone: 'warning' | 'neutral';
  body: string;
}) {
  const theme = useTheme();
  const borderColor = tone === 'warning' ? theme.warning : theme.border;
  const bgColor = tone === 'warning' ? `${theme.warning}11` : theme.surfacePrimary;

  return (
    <View style={[styles.callout, { backgroundColor: bgColor, borderColor }]}>
      <ThemedText
        type="smallBold"
        style={{ color: tone === 'warning' ? theme.warning : theme.text }}>
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.calloutBody}>
        {body}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  heroCard: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
  },
  art: {
    width: 140,
    height: 140,
  },
  wordArt: {
    width: 140,
    height: 140,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordArtText: {
    textAlign: 'center',
  },
  heroDetails: {
    width: '100%',
    gap: Spacing.one,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  section: {
    gap: Spacing.two,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  callout: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  calloutBody: {
    lineHeight: 20,
  },
  actions: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  primaryBtn: {
    minHeight: MinTouchTarget,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  secondaryBtn: {
    minHeight: MinTouchTarget,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  backBtn: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: 0.75,
  },
});
