import { type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { ThemedText } from '../themed-text';
import { Icon } from './icon';

import { HIT, MAX_READING_WIDTH, Radius, Space } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { useRef, useState } from 'react';

/**
 * A top-level screen: large title that collapses into the bar on scroll.
 *
 * The collapse is the whole point of a large title. A title that just sits there at
 * 34pt is a big heading; a title that hands its space back the moment you start
 * reading is the platform telling you where you are and then getting out of the way.
 */
export function Screen({
  title,
  action,
  children,
}: {
  title: string;
  /** One trailing action in the bar. More than one belongs in the content. */
  action?: { icon: React.ComponentProps<typeof Icon>['name']; label: string; onPress: () => void };
  children: ReactNode;
}) {
  const theme = useTheme();
  const { margin, top, bottom, gap } = useLayout();
  const [collapsed, setCollapsed] = useState(false);
  const barOpacity = useRef(new Animated.Value(0)).current;

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > 28;
    if (next === collapsed) return;
    setCollapsed(next);
    Animated.timing(barOpacity, {
      toValue: next ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Collapsed bar. Its separator only appears once content is under it. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bar,
          {
            paddingTop: top,
            backgroundColor: theme.background,
            borderBottomColor: theme.separator,
            opacity: barOpacity,
          },
        ]}>
        <ThemedText type="headline" numberOfLines={1}>
          {title}
        </ThemedText>
      </Animated.View>

      <ScrollView
        style={styles.scroll}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: top + Space.sm, paddingBottom: bottom + Space.huge, gap },
        ]}>
        <View style={[styles.titleRow, { paddingHorizontal: margin }]}>
          <ThemedText type="largeTitle" style={styles.title}>
            {title}
          </ThemedText>
          {action !== undefined ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={action.onPress}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: pressed ? theme.surfaceActive : theme.surface },
              ]}>
              <Icon name={action.icon} size={19} color={theme.tint} strokeWidth={2.1} />
            </Pressable>
          ) : null}
        </View>

        <View style={[styles.body, { paddingHorizontal: margin, gap }]}>{children}</View>
      </ScrollView>
    </View>
  );
}

/** A screen pushed onto the stack: inline title, back affordance, no large title. */
export function DetailScreen({
  title,
  onBack,
  children,
  footer,
}: {
  title: string;
  onBack: () => void;
  children: ReactNode;
  /** Pinned to the bottom, outside the scroll. */
  footer?: ReactNode;
}) {
  const theme = useTheme();
  const { margin, top, bottom, gap } = useLayout();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.detailBar, { paddingTop: top + Space.xs, borderBottomColor: theme.separator }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          hitSlop={Space.sm}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Icon name="chevron-left" size={22} color={theme.tint} strokeWidth={2.6} />
        </Pressable>
        <ThemedText type="headline" numberOfLines={1} style={styles.detailTitle}>
          {title}
        </ThemedText>
        <View style={styles.back} />
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.body,
          { paddingHorizontal: margin, paddingTop: gap, paddingBottom: bottom + Space.xxxl, gap },
        ]}>
        {children}
      </ScrollView>

      {footer !== undefined ? (
        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: margin,
              paddingBottom: bottom + Space.md,
              backgroundColor: theme.background,
              borderTopColor: theme.separator,
            },
          ]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/**
 * What a screen shows when it has nothing to show.
 *
 * Not an error and not an apology: a glyph, a line naming what will appear here, and
 * where useful the action that starts filling it.
 */
export function Empty({
  icon,
  title,
  detail,
  action,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  const theme = useTheme();

  return (
    <View style={styles.empty}>
      <View style={[styles.emptyGlyph, { backgroundColor: theme.surface }]}>
        <Icon name={icon} size={26} color={theme.textTertiary} strokeWidth={1.7} />
      </View>
      <View style={styles.emptyText}>
        <ThemedText type="headline" style={styles.center}>
          {title}
        </ThemedText>
        {detail !== undefined ? (
          <ThemedText type="subhead" color="textSecondary" style={styles.center}>
            {detail}
          </ThemedText>
        ) : null}
      </View>
      {action}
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
    maxWidth: MAX_READING_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: Space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  title: {
    flex: 1,
  },
  action: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    width: '100%',
  },
  detailBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: Space.sm,
    paddingHorizontal: Space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailTitle: {
    flex: 1,
    textAlign: 'center',
  },
  back: {
    width: HIT,
    height: HIT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Space.md,
  },
  empty: {
    alignItems: 'center',
    gap: Space.lg,
    paddingVertical: Space.huge,
  },
  emptyGlyph: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    gap: Space.xs,
    maxWidth: 300,
  },
  center: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
