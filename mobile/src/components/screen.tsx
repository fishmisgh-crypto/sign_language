import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from './themed-text';

import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ScreenProps = {
  title?: string;
  /** One line under the title. Used for the caveats, which are not optional. */
  subtitle?: string;
  children: ReactNode;
  /** Screens that own their own scrolling (the camera) opt out. */
  scroll?: boolean;
  /** Full-bleed content: no horizontal padding, no max width. */
  bleed?: boolean;
  style?: ViewStyle;
};

/**
 * The frame every screen sits in: safe area, a readable measure on tablets and
 * the web, and enough bottom padding that the tab bar never covers the last
 * row — which it did on the previous app's phrase list.
 */
export function Screen({
  title,
  subtitle,
  children,
  scroll = true,
  bleed = false,
  style,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const header =
    title === undefined ? null : (
      <View style={[styles.header, bleed && styles.headerBleed]}>
        <ThemedText type="subtitle">{title}</ThemedText>
        {subtitle !== undefined && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
            {subtitle}
          </ThemedText>
        )}
      </View>
    );

  const body = (
    <View style={[styles.measure, bleed && styles.measureBleed, style]}>
      {header}
      {children}
    </View>
  );

  const padding = {
    paddingTop: insets.top + Spacing.two,
    paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
  };

  if (!scroll) {
    return (
      <View style={[styles.root, { backgroundColor: theme.background }, padding]}>{body}</View>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.background }]}
      contentContainerStyle={[styles.scrollContent, padding]}
      keyboardShouldPersistTaps="handled">
      {body}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  measure: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flex: 1,
    paddingHorizontal: Spacing.three,
  },
  measureBleed: {
    paddingHorizontal: 0,
    maxWidth: undefined,
  },
  header: {
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
    gap: Spacing.one,
  },
  headerBleed: {
    paddingHorizontal: Spacing.three,
  },
  subtitle: {
    maxWidth: 520,
  },
});
