import { useState } from 'react';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { SIGNS, illustrationName, isRecognizable } from '@/data/content';
import type { SignDefinition } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';

export default function LearnScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', ...new Set(SIGNS.map((s) => s.category))];

  const filteredSigns = SIGNS.filter((sign) => {
    const matchesCategory =
      selectedCategory === 'All' || sign.category === selectedCategory;
    const matchesQuery =
      query.trim() === '' ||
      sign.title.toLowerCase().includes(query.toLowerCase()) ||
      sign.cue.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.four, borderColor: theme.border }]}>
        <View style={styles.titleRow}>
          <View>
            <ThemedText type="subtitle">Sign Catalog</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              American manual alphabet and core vocabulary
            </ThemedText>
          </View>
        </View>

        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
          <Icon name="search" size={16} color={theme.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search letters or words…"
            placeholderTextColor={theme.textTertiary}
            style={[styles.searchInput, { color: theme.text }]}
            accessibilityLabel="Search signs"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search">
              <Icon name="x" size={14} color={theme.textTertiary} />
            </Pressable>
          )}
        </View>

        {/* Category Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}>
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                accessibilityRole="button"
                onPress={() => setSelectedCategory(cat)}
                style={({ pressed }) => [
                  styles.categoryPill,
                  {
                    backgroundColor: isSelected ? theme.brand : theme.surfaceInteractive,
                    borderColor: isSelected ? theme.brand : theme.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <ThemedText
                  type="label"
                  style={{ color: isSelected ? theme.onBrand : theme.textSecondary }}>
                  {cat.toUpperCase()}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + BottomTabInset + Spacing.six },
        ]}
        showsVerticalScrollIndicator={false}>

        {/* Interactive Practice Banner */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/learn/practice' as any)}
          style={({ pressed }) => [
            styles.practiceBanner,
            { backgroundColor: theme.surfacePrimary, borderColor: theme.brand },
            pressed && styles.pressed,
          ]}>
          <View style={styles.practiceBannerContent}>
            <View style={[styles.practiceIconWrap, { backgroundColor: `${theme.brand}22` }]}>
              <Icon name="target" size={22} color={theme.brand} />
            </View>
            <View style={styles.practiceTextWrap}>
              <ThemedText type="smallBold">Interactive Practice Mode</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Test your signing in real time with the camera and receive matching scores
              </ThemedText>
            </View>
          </View>
          <Icon name="arrow-right" size={16} color={theme.brand} />
        </Pressable>

        {/* Grid */}
        <View style={styles.grid}>
          {filteredSigns.map((sign) => (
            <SignCard key={sign.id} sign={sign} />
          ))}
        </View>

        {filteredSigns.length === 0 && (
          <View style={styles.empty}>
            <Icon name="search" size={28} color={theme.textTertiary} />
            <ThemedText type="small" themeColor="textSecondary">
              No signs match your search criteria.
            </ThemedText>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SignCard({ sign }: { sign: SignDefinition }) {
  const theme = useTheme();
  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];

  return (
    <Link href={{ pathname: '/learn/[id]', params: { id: sign.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${sign.title}. ${sign.cue}`}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: theme.surfacePrimary, borderColor: theme.border },
          pressed && styles.pressed,
        ]}>
        {source === undefined || source === null ? (
          <View style={[styles.wordArt, { backgroundColor: theme.surfaceInteractive }]}>
            <ThemedText type="smallBold" numberOfLines={2} style={styles.wordArtText}>
              {sign.title}
            </ThemedText>
          </View>
        ) : (
          <Image source={source} style={styles.art} contentFit="contain" transition={120} />
        )}

        <ThemedText type="smallBold" numberOfLines={1}>
          {sign.title}
        </ThemedText>
        {sign.isMotionSign ? (
          <ThemedText type="label" themeColor="warning">
            MOTION
          </ThemedText>
        ) : isRecognizable(sign) ? (
          <ThemedText type="label" themeColor="live">
            CAMERA CHECK
          </ThemedText>
        ) : (
          <ThemedText type="label" themeColor="textTertiary">
            REFERENCE
          </ThemedText>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.twoHalf,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.twoHalf,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.twoHalf,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  categoryScroll: {
    flexDirection: 'row',
    gap: Spacing.one,
    paddingVertical: Spacing.half,
  },
  categoryPill: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  practiceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  practiceBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    flex: 1,
  },
  practiceIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceTextWrap: {
    flex: 1,
    gap: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  card: {
    width: '30.8%',
    minWidth: 96,
    padding: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: Spacing.one,
  },
  art: {
    width: 72,
    height: 72,
  },
  wordArt: {
    width: 72,
    height: 72,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.one,
  },
  wordArtText: {
    textAlign: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.six,
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.75,
  },
});
