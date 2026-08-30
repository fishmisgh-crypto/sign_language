import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isCompact, isTall, screenMargin, Space } from '@/constants/theme';

/**
 * One place that knows how big the screen is.
 *
 * The app ships to whatever phone somebody owns, and the two failure modes are
 * symmetrical: a 320pt screen where a comfortable layout overflows, and a 430pt
 * screen where the same layout floats in the middle looking unfinished. The fix is
 * not a scale factor on everything — that is how type ends up at 15.5pt — it is a
 * gutter that grows and a rhythm that loosens while the reading size holds still.
 */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const compact = isCompact(width);
  const tall = isTall(height);

  return {
    width,
    height,
    insets,
    /** Horizontal page gutter. */
    margin: screenMargin(width),
    /** True below 375pt: drop a column, tighten the rhythm, keep the type. */
    compact,
    /** Vertical rhythm between major blocks — the one thing a tall screen buys. */
    gap: tall ? Space.xxl : Space.xl,
    /** Space above a screen's first element, under the status bar. */
    top: insets.top,
    /** Room to clear the home indicator or the gesture bar. */
    bottom: Math.max(insets.bottom, Space.sm),
  };
}
