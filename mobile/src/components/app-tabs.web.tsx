import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from './themed-text';
import { Icon, type IconName } from './ui/icon';

import { MaxContentWidth, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TABS: Array<{ name: string; href: string; icon: IconName; label: string }> = [
  { name: 'index',    href: '/',          icon: 'home',      label: 'Home'      },
  { name: 'translate',href: '/translate', icon: 'hand',      label: 'Translate' },
  { name: 'learn',   href: '/learn',     icon: 'book-open', label: 'Learn'     },
  { name: 'history', href: '/history',   icon: 'clock',     label: 'History'   },
  { name: 'settings',href: '/settings',  icon: 'settings',  label: 'Settings'  },
];

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <WebTabList>
          {TABS.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href as any} asChild>
              <TabButton icon={tab.icon}>{tab.label}</TabButton>
            </TabTrigger>
          ))}
        </WebTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({
  children,
  icon,
  isFocused,
  ...props
}: TabTriggerSlotProps & { icon: IconName }) {
  const theme = useTheme();

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      style={({ pressed }) => [
        styles.tabButton,
        {
          backgroundColor: isFocused ? theme.surfaceSelected : 'transparent',
        },
        pressed && styles.pressed,
      ]}>
      <Icon
        name={icon}
        size={16}
        color={isFocused ? theme.brand : theme.textSecondary}
        strokeWidth={isFocused ? 2.5 : 1.75}
      />
      <ThemedText
        type="label"
        style={{ color: isFocused ? theme.brand : theme.textSecondary }}>
        {children as string}
      </ThemedText>
    </Pressable>
  );
}

function WebTabList(props: TabListProps) {
  const theme = useTheme();

  return (
    <View {...props} style={styles.dock}>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: theme.surfacePrimary,
            borderColor: theme.border,
          },
        ]}>
        {/* Brand wordmark */}
        <View style={styles.brandGroup}>
          <View style={[styles.brandMark, { backgroundColor: theme.brand }]}>
            <ThemedText type="label" style={{ color: theme.onBrand, letterSpacing: 0 }}>
              HS
            </ThemedText>
          </View>
          <ThemedText type="smallBold" style={{ color: theme.text, letterSpacing: -0.3 }}>
            HandSign
          </ThemedText>
        </View>

        {/* Tab group */}
        <View style={styles.tabGroup}>{props.children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    height: '100%',
    paddingBottom: 72,
  },
  dock: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    zIndex: 100,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexGrow: 1,
    maxWidth: MaxContentWidth,
    // shadow for elevation
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.one,
  },
  brandMark: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  tabButton: {
    height: MinTouchTarget - 10,
    paddingHorizontal: Spacing.twoHalf,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
});
