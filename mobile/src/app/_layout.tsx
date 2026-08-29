import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { ETHIOPIC_FONT } from '@/constants/theme';
import { HistoryStore } from '@/storage/history-store';
import { SettingsStore } from '@/storage/settings-store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  // Amharic is half of what this app outputs. Without this font every Ethiopic
  // character renders as an empty box — a failure that reads as corrupted data
  // rather than a missing font, and gets misdiagnosed every time. So the splash
  // stays up until the font is in.
  const [fontsLoaded, fontError] = useFonts({
    [ETHIOPIC_FONT]: require('@/assets/fonts/NotoSansEthiopic-VF.ttf'),
  });

  useEffect(() => {
    // A font that fails to load is bad but survivable: Amharic degrades and the
    // rest of the app works. It must not strand the user on a splash screen.
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  // On native, hydrate stores from AsyncStorage at startup.
  // On web the stores loaded synchronously from localStorage already.
  useEffect(() => {
    if (Platform.OS !== 'web') {
      void SettingsStore.hydrate();
      void HistoryStore.hydrate();
    }
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}
