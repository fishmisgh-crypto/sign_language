/**
 * ESLT's design system.
 *
 * The constraints that produced it, in order of how much they mattered:
 *
 * 1. The camera is the screen. Everything else floats over live video, so the
 *    palette is dark and the contrast is high enough to survive a bright
 *    kitchen or a dim room.
 * 2. Two people read this phone, often at arm's length and often at an angle.
 *    The output type is far larger than a normal app's, and the translation is
 *    the biggest thing on the screen.
 * 3. Nobody can tap while signing. Colour carries state — reading, unsure,
 *    committed — because there is no button to look at.
 *
 * One styling system: StyleSheet plus these tokens. No second one.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0B1220',
    textSecondary: '#5A687F',
    background: '#FFFFFF',
    backgroundElement: '#F2F5F9',
    backgroundSelected: '#E3E9F2',

    /** Hairlines and card edges. */
    border: '#DCE3ED',
    /** Primary action and focus. */
    brand: '#1B6BE0',
    /** Text and icons on top of `brand`. */
    onBrand: '#FFFFFF',
    /** The camera is reading right now. */
    live: '#0A7F63',
    /** A letter the app accepted. */
    success: '#0F7B45',
    /** Shown but not accepted: J and Z, and anything low-confidence. */
    warning: '#8A5000',
    /** Permission denied, model missing. */
    danger: '#C42B1C',
    /** Under text that sits on top of video. */
    scrim: 'rgba(6, 9, 15, 0.55)',
  },
  dark: {
    text: '#F7F9FC',
    textSecondary: '#98A4B8',
    background: '#06090F',
    backgroundElement: '#10151F',
    backgroundSelected: '#1B2434',

    border: '#232C3D',
    brand: '#4DA3FF',
    onBrand: '#04121F',
    live: '#22D3A7',
    success: '#3DD68C',
    warning: '#FFB020',
    danger: '#FF7A7A',
    scrim: 'rgba(3, 6, 12, 0.62)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * The Ethiopic family name. On Android the family name comes from the filename,
 * so this string must match the key the font is registered under.
 */
export const ETHIOPIC_FONT = 'NotoSansEthiopic';

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** A 4pt scale. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  twoHalf: 12,
  three: 16,
  threeHalf: 20,
  four: 24,
  fourHalf: 28,
  five: 32,
  fiveHalf: 48,
  six: 64,
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  /** Fully rounded, for the floating camera controls. */
  pill: 999,
} as const;

/**
 * The smallest control we ship. These get pressed one-handed, often while the
 * other hand is still signing.
 */
export const MinTouchTarget = 48;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 720;

/**
 * The narrowest screen this app is verified on — the test device is 320dp
 * wide. Layouts are checked against that, not against a comfortable phone.
 */
export const NarrowScreenWidth = 340;

/** How long state changes take. Short, because they report a live camera. */
export const Motion = {
  fast: 120,
  base: 200,
  slow: 320,
} as const;
