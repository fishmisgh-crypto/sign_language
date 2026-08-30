import { Text, type TextProps } from 'react-native';

import { ETHIOPIC_FONT, Type, type ThemeColor, type TypeStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  /** A step on the type scale. Defaults to `body`. */
  type?: TypeStyle;
  /** A semantic colour. Defaults to the primary label. */
  color?: ThemeColor;
  /**
   * Ethiopic script. Amharic renders as empty boxes in the system face, so text
   * that may contain Fidel has to opt in.
   */
  ethiopic?: boolean;
};

/**
 * How far each step may grow when somebody has set their phone to large text.
 *
 * Not a refusal to scale — a ceiling. Text set at 17pt has room to reach 21 and
 * still sit in its row; a 40pt translation growing by the same proportion stops
 * being a translation and becomes two clipped words. The big steps are already large
 * for the reason the reader needs them large, so they need the least help.
 *
 * Everything smaller than body scales furthest, because that is where a reading
 * preference actually matters.
 */
const MAX_SCALE: Record<TypeStyle, number> = {
  displayLarge: 1.1,
  display: 1.15,
  largeTitle: 1.15,
  title1: 1.2,
  title2: 1.2,
  title3: 1.25,
  headline: 1.3,
  body: 1.3,
  callout: 1.3,
  subhead: 1.35,
  footnote: 1.4,
  caption: 1.4,
  caption2: 1.4,
};

/**
 * Every piece of text in the app.
 *
 * Nothing sets `fontSize` at a call site. A scale exists so that six sizes read as
 * six decisions rather than sixty, and the moment one screen invents a 15.5 the
 * hierarchy stops meaning anything.
 */
export function ThemedText({
  style,
  type = 'body',
  color,
  ethiopic = false,
  maxFontSizeMultiplier,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();
  const scale = Type[type];

  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? MAX_SCALE[type]}
      style={[
        scale,
        { color: theme[color ?? 'text'] },
        // Ethiopic glyphs are taller than Latin at the same point size, so two lines
        // of Amharic collide at a leading two lines of English sit comfortably in.
        ethiopic && { fontFamily: ETHIOPIC_FONT, lineHeight: scale.lineHeight * 1.18 },
        style,
      ]}
      {...rest}
    />
  );
}
