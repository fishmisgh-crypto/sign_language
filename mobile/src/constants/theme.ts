/**
 * ESLT design system.
 *
 * The world is Apple's: semantic colour, the iOS type scale with the tracking it
 * actually ships, a 4pt spatial grid, continuous corner radii. What Apple leaves
 * open — the tint, the motion, the one signature surface — is where this product
 * gets a voice.
 *
 * Two rules the rest of the app inherits:
 *
 *   1. **Type sizes are fixed; the reader's chosen size scales them.** React Native
 *      applies the system font scale to every `<Text>` unless told not to, so every
 *      layout here has to survive text at 130%. Nothing disables it.
 *   2. **Absence is drawn as deliberately as presence.** A camera app spends most of
 *      its life with nothing in frame, and an empty state that looks like a fault is
 *      the fastest way to lose someone.
 */

import '@/global.css';

import { Platform, PixelRatio } from 'react-native';

/* ── Colour ──────────────────────────────────────────────────────────────── */

/**
 * A background stack, a label stack, fills, separators, and exactly one tint that
 * means "you can touch this".
 *
 * Dark is the shipped appearance, and the scene decides it: two people talking with
 * a live camera between them. Bright chrome beside a video feed fights the only
 * thing on screen that matters.
 */
export const Colors = {
  dark: {
    /** Page ground. True black, so the camera is the brightest thing on screen. */
    background: '#000000',
    /** Cards, sheets, grouped rows. */
    surface: '#1C1C1E',
    /** A layer above a card: nested rows, chips, wells. */
    surfaceRaised: '#2C2C2E',
    /** Pressed and selected fills. */
    surfaceActive: '#3A3A3C',

    text: '#FFFFFF',
    textSecondary: 'rgba(235,235,245,0.62)',
    /** Marks and glyphs only. Anything with words in it uses `textSecondary`. */
    textTertiary: 'rgba(235,235,245,0.40)',
    /** On the tint, or on any saturated ground. */
    onTint: '#FFFFFF',

    separator: 'rgba(84,84,88,0.60)',
    separatorOpaque: '#38383A',

    /** The one interactive colour. Indigo, not the reflex blue. */
    tint: '#6E6BFF',
    tintPressed: '#5A57E6',
    tintQuiet: 'rgba(110,107,255,0.18)',

    /** Reading, right now. Semantic only — never decoration. */
    live: '#30D158',
    liveQuiet: 'rgba(48,209,88,0.18)',
    success: '#30D158',
    warning: '#FFD60A',
    danger: '#FF453A',
    dangerQuiet: 'rgba(255,69,58,0.16)',

    /** Over video: dark enough to carry white text at 4.5:1. */
    scrim: 'rgba(0,0,0,0.55)',
    scrimStrong: 'rgba(0,0,0,0.78)',
  },

  light: {
    background: '#FFFFFF',
    surface: '#F2F2F7',
    surfaceRaised: '#FFFFFF',
    surfaceActive: '#E5E5EA',

    text: '#000000',
    textSecondary: 'rgba(60,60,67,0.62)',
    /** Marks and glyphs only. Anything with words in it uses `textSecondary`. */
    textTertiary: 'rgba(60,60,67,0.40)',
    onTint: '#FFFFFF',

    separator: 'rgba(60,60,67,0.29)',
    separatorOpaque: '#C6C6C8',

    tint: '#4F4CD9',
    tintPressed: '#3F3CC4',
    tintQuiet: 'rgba(79,76,217,0.12)',

    live: '#248A3D',
    liveQuiet: 'rgba(36,138,61,0.14)',
    success: '#248A3D',
    warning: '#A05A00',
    danger: '#D70015',
    dangerQuiet: 'rgba(215,0,21,0.12)',

    scrim: 'rgba(0,0,0,0.55)',
    scrimStrong: 'rgba(0,0,0,0.78)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.dark & keyof typeof Colors.light;
export type Theme = typeof Colors.dark;

/* ── Type ────────────────────────────────────────────────────────────────── */

/**
 * The iOS text styles, carrying the tracking Apple actually ships.
 *
 * Tracking is the half of this scale that usually gets dropped, and dropping it is
 * most of why a carefully built layout still reads as generic: large text tightens,
 * small caps open out, and the difference is legible at a glance to someone who
 * could not name what they are seeing.
 */
export const Type = {
  /** Screen titles on top-level surfaces. */
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.26 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: -0.45 },
  /** The emphasis weight. Reach for this before reaching for colour. */
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.43 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', letterSpacing: -0.43 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.31 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.23 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0 },
  /** Grouped-list section headers. The only place small caps belong. */
  caption2: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.34 },

  /**
   * Past the system scale: the translated line, read across a table by someone who
   * is not holding the phone. Tracking goes negative because optical spacing
   * loosens as size climbs.
   */
  display: { fontSize: 40, lineHeight: 47, fontWeight: '700', letterSpacing: -1.1 },
  displayLarge: { fontSize: 52, lineHeight: 58, fontWeight: '700', letterSpacing: -1.6 },
} as const;

export type TypeStyle = keyof typeof Type;

/** Ethiopic script. Without it every Amharic character renders as an empty box. */
export const ETHIOPIC_FONT = 'NotoSansEthiopic';

/* ── Space ───────────────────────────────────────────────────────────────── */

/** 4pt grid, named by size. `Spacing.four` never told anybody anything. */
export const Space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 44,
} as const;

/**
 * Continuous corner radii, chosen by the size of the thing being rounded. A 12pt
 * radius on a 44pt control and on a full-width sheet are not the same shape.
 */
export const Radius = {
  chip: 8,
  control: 12,
  card: 16,
  sheet: 20,
  panel: 28,
  pill: 999,
} as const;

/** 44pt, the size of a fingertip. Nothing tappable goes under it. */
export const HIT = 44;

/* ── Screen size ─────────────────────────────────────────────────────────── */

/**
 * Layout margin by device width, the way size classes work: the gutter grows with
 * the screen, the reading size does not. A 320pt phone and a 430pt phone want the
 * same body text and very different margins.
 */
export function screenMargin(width: number): number {
  if (width < 380) return Space.lg;
  if (width < 430) return Space.xl;
  return Space.xxl;
}

/** Small phones lose one column and one line of luxury, never legibility. */
export function isCompact(width: number): boolean {
  return width < 375;
}

/** Tall enough to spend vertical space on air rather than on content. */
export function isTall(height: number): boolean {
  return height >= 800;
}

/** Reading width, so a tablet or unfolded phone never stretches a line to 120 characters. */
export const MAX_READING_WIDTH = 620;

/** How far the reader has scaled system text. Fixed-height rows budget with this. */
export function fontScale(): number {
  return PixelRatio.getFontScale();
}

/* ── Motion ──────────────────────────────────────────────────────────────── */

/**
 * Durations in Apple's register: fast enough to read as a response, never as a
 * performance. Everything eases out, because motion that decelerates into place
 * reads as physical while linear motion reads as a progress bar.
 */
export const Motion = {
  /** Press feedback. */
  instant: 120,
  /** Chips, badges, small swaps. */
  quick: 200,
  /** The standard element transition. */
  base: 280,
  /** A sheet or panel arriving. */
  sheet: 380,
} as const;

/* ── Elevation ───────────────────────────────────────────────────────────── */

/**
 * Shadow with a real offset and a real blur. A zero-offset coloured halo is
 * decoration wearing depth's clothes — and on a black ground it does nothing at
 * all, which is why the dark appearance separates surfaces by lightness instead.
 */
export const Shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOpacity: 0.18,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
    },
    default: { elevation: 3 },
  }),
  sheet: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOpacity: 0.32,
      shadowRadius: 28,
      shadowOffset: { width: 0, height: -8 },
    },
    default: { elevation: 12 },
  }),
} as const;
