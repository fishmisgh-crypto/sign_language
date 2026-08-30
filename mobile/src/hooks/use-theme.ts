import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * The active colour set.
 *
 * `useColorScheme` returns `'light' | 'dark' | null` — null while the system
 * value is still unknown, which happens on the first frame and on web before
 * hydration. Indexing `Colors` with that null yields `undefined`, and the very
 * next `theme.background` throws, so every screen has to survive it.
 *
 * The fallback is **dark** rather than light because `app.json` pins
 * `userInterfaceStyle: "dark"` and the whole design is built around a camera
 * feed. A light flash before the real value arrives would be the wrong answer
 * even for the instant it lasted.
 */
export function useTheme() {
  const scheme = useColorScheme();
  return scheme === 'light' ? Colors.light : Colors.dark;
}
