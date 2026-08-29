import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';

import { OnboardingModal } from '@/components/onboarding-modal';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { illustrationName, SIGNS } from '@/data/content';
import { HistoryStore, type HistoryEntry } from '@/storage/history-store';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Pick a daily sign deterministically by calendar day */
function getDailySign() {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  return SIGNS[dayOfYear % SIGNS.length];
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const dailySign = getDailySign();
  const artKey = illustrationName(dailySign);
  const dailyIllustration = artKey ? SIGN_ILLUSTRATIONS[artKey] : null;
  const [recentEntries, setRecentEntries] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    const unsub = HistoryStore.subscribe((list) => {
      setRecentEntries(list.slice(0, 3));
    });
    return () => unsub();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <StatusBar barStyle="light-content" />
      <OnboardingModal />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <ThemedText type="label" themeColor="textTertiary" style={styles.eyebrow}>
              HANDSIGN
            </ThemedText>
            <ThemedText type="title" style={styles.headline}>
              Sign language,{'\n'}through your camera.
            </ThemedText>
          </View>
        </View>

        {/* Primary CTA */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open camera to start translating"
          onPress={() => router.push('/translate' as any)}
          style={({ pressed }) => [
            styles.heroCta,
            { backgroundColor: theme.brand },
            pressed && styles.pressed,
          ]}>
          <View style={styles.heroCtaInner}>
            <View style={[styles.heroIconWrap, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
              <Icon name="hand" size={22} color={theme.onBrand} strokeWidth={1.5} />
            </View>
            <View style={styles.heroCtaText}>
              <ThemedText type="subtitle" style={{ color: theme.onBrand }}>
                Start translating
              </ThemedText>
              <ThemedText type="small" style={{ color: 'rgba(255,255,255,0.75)' }}>
                Point camera at your hand
              </ThemedText>
            </View>
          </View>
          <Icon name="arrow-right" size={18} color={theme.onBrand} />
        </Pressable>

        {/* Daily Sign */}
        <View style={[styles.section, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
          <View style={styles.sectionHeader}>
            <ThemedText type="label" themeColor="textSecondary">
              DAILY SIGN
            </ThemedText>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/learn/[id]', params: { id: dailySign.id } })
              }
              accessibilityLabel={`Learn sign for ${dailySign.title}`}>
              <ThemedText type="label" themeColor="brand">
                SEE STEPS
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.dailyBody}>
            {dailyIllustration && (
              <View style={[styles.dailyImageWrap, { backgroundColor: theme.surfaceInteractive }]}>
                <Image
                  source={dailyIllustration}
                  style={styles.dailyImage}
                  contentFit="contain"
                  transition={160}
                />
              </View>
            )}
            <View style={styles.dailyInfo}>
              <ThemedText type="title">{dailySign.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.dailyCue} numberOfLines={3}>
                {dailySign.cue}
              </ThemedText>
              {dailySign.isMotionSign && (
                <ThemedText type="label" themeColor="warning">
                  MOTION SIGN
                </ThemedText>
              )}
            </View>
          </View>
        </View>

        {/* Recent Translations */}
        <View style={styles.recentHeader}>
          <ThemedText type="label" themeColor="textSecondary">
            RECENT TRANSLATIONS
          </ThemedText>
          {recentEntries.length > 0 && (
            <Pressable
              onPress={() => router.push('/history' as any)}
              accessibilityLabel="View all history">
              <ThemedText type="label" themeColor="brand">
                VIEW ALL
              </ThemedText>
            </Pressable>
          )}
        </View>

        {recentEntries.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
            <Icon name="clock" size={24} color={theme.textTertiary} />
            <ThemedText type="small" themeColor="textTertiary" style={{ textAlign: 'center' }}>
              No translations yet.{'\n'}Start signing to see results here.
            </ThemedText>
          </View>
        ) : (
          <View style={[styles.recentList, { borderColor: theme.border }]}>
            {recentEntries.map((entry, idx) => (
              <View key={entry.id}>
                <View style={styles.recentRow}>
                  <View style={styles.recentText}>
                    <ThemedText type="default">{entry.text}</ThemedText>
                    {entry.match?.entry && (
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {entry.match.entry.amharic} · {entry.match.entry.oromo}
                      </ThemedText>
                    )}
                  </View>
                  <ThemedText type="label" themeColor="textTertiary">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </ThemedText>
                </View>
                {idx < recentEntries.length - 1 && (
                  <View style={[styles.divider, { backgroundColor: theme.border }]} />
                )}
              </View>
            ))}
          </View>
        )}

        {/* Quick nav */}
        <View style={styles.quickNav}>
          {[
            { label: 'Learn signs', icon: 'book-open' as const, href: '/learn' },
            { label: 'All history', icon: 'clock' as const, href: '/history' },
          ].map((item) => (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href as any)}
              style={({ pressed }) => [
                styles.quickNavBtn,
                {
                  backgroundColor: theme.surfacePrimary,
                  borderColor: theme.border,
                },
                pressed && styles.pressed,
              ]}>
              <Icon name={item.icon} size={16} color={theme.textSecondary} />
              <ThemedText type="small" themeColor="textSecondary">
                {item.label}
              </ThemedText>
              <Icon name="chevron-right" size={14} color={theme.border} />
            </Pressable>
          ))}
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.fiveHalf,
  },
  header: {
    marginBottom: Spacing.four,
  },
  eyebrow: {
    marginBottom: Spacing.two,
    letterSpacing: 2,
  },
  headline: {
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  heroCta: {
    borderRadius: Radius.lg,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.four,
    minHeight: 80,
  },
  heroCtaInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    flex: 1,
  },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCtaText: {
    gap: 2,
  },
  section: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    marginBottom: Spacing.four,
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dailyBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  dailyImageWrap: {
    width: 80,
    height: 80,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dailyImage: {
    width: 68,
    height: 68,
  },
  dailyInfo: {
    flex: 1,
    gap: Spacing.one,
  },
  dailyCue: {
    lineHeight: 20,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  recentList: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.three,
    overflow: 'hidden',
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  recentText: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.three,
  },
  emptyState: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  quickNav: {
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  quickNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingVertical: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 48,
  },
  bottomPad: {
    height: Spacing.fiveHalf,
  },
  pressed: {
    opacity: 0.75,
  },
});
