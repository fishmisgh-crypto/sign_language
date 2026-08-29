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

import { MaxContentWidth, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * The web fork of the tab bar. Native tabs have no web implementation, so this
 * file has to be kept in step with `app-tabs.tsx` — adding a screen means
 * editing both. The browser is where the whole UI gets reviewed before any
 * native build exists, so this is not a throwaway.
 */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <WebTabList>
          <TabTrigger name="translate" href="/" asChild>
            <TabButton>Translate</TabButton>
          </TabTrigger>
          <TabTrigger name="learn" href="/learn" asChild>
            <TabButton>Learn</TabButton>
          </TabTrigger>
          <TabTrigger name="settings" href="/settings" asChild>
            <TabButton>Settings</TabButton>
          </TabTrigger>
        </WebTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  const theme = useTheme();

  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.tabButton,
        { backgroundColor: isFocused ? theme.backgroundSelected : 'transparent' },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold" themeColor={isFocused ? 'text' : 'textSecondary'}>
        {children}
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
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <ThemedText type="label" themeColor="textSecondary" style={styles.brand}>
          ESLT
        </ThemedText>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    height: '100%',
  },
  dock: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: Spacing.three,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    paddingLeft: Spacing.four,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexGrow: 1,
    maxWidth: MaxContentWidth,
  },
  brand: {
    marginRight: 'auto',
  },
  tabButton: {
    minHeight: MinTouchTarget - 8,
    paddingHorizontal: Spacing.four,
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
});
