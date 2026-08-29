/**
 * HandSign Design System — Second Pass
 *
 * Design constraints, in order of importance:
 *
 * 1. The camera IS the product. Everything else serves the live video feed.
 *    Dark-first palette. High contrast at every surface depth.
 * 2. Two people read this phone — signer and reader — sometimes at arm's
 *    length and at an angle. Translation output is the largest type.
 * 3. Nobody can tap while signing. Colour carries recognition state.
 * 4. Ethiopian sign language outputs (Amharic, Afaan Oromo) require
 *    NotoSansEthiopic for proper script rendering.
 *
 * One styling system: StyleSheet + these tokens. No frameworks, no Tailwind.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0D1520',
    textSecondary: '#4A5568',
    textTertiary: '#8A9AB0',
    background: '#FFFFFF',
    backgroundElement: '#F8FAFB',
    backgroundSelected: '#D6E3FA',
    /** Primary surface — cards, sheets */
    surfacePrimary: '#F8FAFB',
    /** Secondary surface — nested containers */
    surfaceSecondary: '#EDF0F4',
    /** Interactive surface — tappable rows, chips */
    surfaceInteractive: '#E4E9F0',
    /** Selected / active surface */
    surfaceSelected: '#D6E3FA',
    border: '#D4DADF',
    borderSubtle: '#E8ECF0',
    brand: '#1D5EE8',
    onBrand: '#FFFFFF',
    /** Camera active indicator */
    live: '#0D8C6E',
    /** Committed letter glow */
    success: '#0F7B45',
    /** Motion sign / low confidence */
    warning: '#975A00',
    danger: '#C42B1C',
    scrim: 'rgba(6, 9, 15, 0.60)',
    /** Camera reticle guide */
    reticle: 'rgba(29, 94, 232, 0.8)',
  },
  dark: {
    text: '#EEF2F7',
    textSecondary: '#8B9BB4',
    textTertiary: '#546175',
    background: '#080C14',
    backgroundElement: '#101726',
    backgroundSelected: '#1E3358',
    /** Primary surface — cards, sheets */
    surfacePrimary: '#101726',
    /** Secondary surface — nested containers */
    surfaceSecondary: '#162030',
    /** Interactive surface — tappable rows, chips */
    surfaceInteractive: '#1B2840',
    /** Selected / active surface */
    surfaceSelected: '#1E3358',
    border: '#1E2A3D',
    borderSubtle: '#151E2C',
    brand: '#3B82F6',
    onBrand: '#FFFFFF',
    /** Camera active — teal for visibility over video */
    live: '#14B8A6',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
    scrim: 'rgba(3, 6, 12, 0.70)',
    reticle: 'rgba(59, 130, 246, 0.9)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Ethiopic script font. Must match the registration key from fonts.
 */
export const ETHIOPIC_FONT = 'NotoSansEthiopic';

/**
 * System font stack. On iOS we prefer the SF system stack; elsewhere we fall
 * back to platform defaults. Web uses CSS variables wired to Inter.
 */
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

/**
 * Strict 8pt spacing scale. Every value is a multiple of 4.
 * Named semantically so intent is clear at the usage site.
 */
export const Spacing = {
  /** 2px — hairline-adjacent micro gap */
  half: 2,
  /** 4px — icon/text padding within a chip */
  one: 4,
  /** 8px — internal element gap */
  two: 8,
  /** 12px — compact section gap */
  twoHalf: 12,
  /** 16px — standard component padding */
  three: 16,
  /** 20px — comfortable row gap */
  threeHalf: 20,
  /** 24px — section margin */
  four: 24,
  /** 32px — large section gap */
  five: 32,
  /** 48px — screen section separator */
  fiveHalf: 48,
  /** 64px — screen-level vertical rhythm */
  six: 64,
} as const;

/**
 * Consistent corner radius vocabulary.
 * Do not use arbitrary values outside this set.
 */
export const Radius = {
  /** 6px — inner chips, small tags */
  xs: 6,
  /** 10px — buttons, input fields */
  sm: 10,
  /** 14px — cards, surface containers */
  md: 14,
  /** 20px — sheets, large surfaces */
  lg: 20,
  /** 28px — extra-large surfaces */
  xl: 28,
  /** 999px — fully rounded pills */
  pill: 999,
} as const;

/** Minimum tap target size. Per WCAG 2.5.5, at least 44×44pt. */
export const MinTouchTarget = 48;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 680;

/** Narrowest test device: 320dp width. Layouts are verified at this width. */
export const NarrowScreenWidth = 320;

/** Transition durations. Short because they track a live camera feed. */
export const Motion = {
  /** 100ms — immediate state feedback (pressed states) */
  instant: 100,
  /** 160ms — fast micro-transitions (badge, icon swap) */
  fast: 160,
  /** 240ms — standard element transitions */
  base: 240,
  /** 360ms — larger surface reveals (result panel) */
  slow: 360,
} as const;
