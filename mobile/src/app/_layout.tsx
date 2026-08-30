import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { ETHIOPIC_FONT } from '@/constants/theme';
import { HistoryStore } from '@/storage/history-store';
import { ProgressStore } from '@/storage/progress-store';
import { SettingsStore } from '@/storage/settings-store';

/*
  THESIS: A translator whose interface is the camera and whose chrome is a single
  panel beneath it. Refuses the dashboard arrangement — a grid of feature cards over
  a boxed preview — that a multi-feature app reaches for by default.

  OWN-WORLD: Apple's semantic palette on true black, one indigo tint carrying every
  interactive element, green reserved for "reading now", the iOS type scale with its
  real tracking, inset grouped lists, 4pt spacing, continuous radii.

  STORY: Someone points a phone at a person signing, watches words appear, and reads
  the meaning in three languages — then finds a course that teaches them to sign back.

  FIRST VIEWPORT: Edge-to-edge video. One status capsule top-left, one camera switch
  top-right, four corner brackets marking the working area and nothing in its middle.
  Beneath it a panel: the live reading dial, the line being built, then the translation
  at the largest size in the product.

  FORM: Apple's app language, pinned by the brief; seed a609d752, which assigned
  grounded candidate 3 and was overridden by the pin. Raised by the declined
  seven-segment challenger: absence is drawn as deliberately as presence, so every
  empty and resting state is composed rather than left blank.

  FINISH: unreviewed and undocumented is unfinished; this build ends with the finish
  review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
*/

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();

  // Amharic is a third of what this app outputs. Without the Ethiopic face every
  // Fidel character renders as an empty box — a failure that reads as corrupted data
  // rather than a missing font, and gets misdiagnosed every single time. So the
  // splash holds until the font is in.
  const [fontsLoaded, fontError] = useFonts({
    [ETHIOPIC_FONT]: require('@/assets/fonts/NotoSansEthiopic-VF.ttf'),
  });

  useEffect(() => {
    // A font that fails to load is bad but survivable: Amharic degrades and the rest
    // of the app works. It must never strand somebody on a splash screen.
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void SettingsStore.hydrate();
    void HistoryStore.hydrate();
    void ProgressStore.hydrate();
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={scheme === 'light' ? DefaultTheme : DarkTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}
