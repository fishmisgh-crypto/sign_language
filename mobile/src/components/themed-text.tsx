import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * The type scale.
 *
 * `display` and `lead` are much larger than a normal app's body text on
 * purpose: the translation is read across a table by someone who is not
 * holding the phone, and often at an angle.
 */
export type TextType =
  /** The translated word. The biggest thing on the screen. */
  | 'display'
  /** Screen titles. */
  | 'title'
  /** Section headings, and the spelled letters. */
  | 'subtitle'
  /** A translation line under the display word. */
  | 'lead'
  | 'default'
  | 'small'
  | 'smallBold'
  /** Small, wide-tracked caps for field labels. */
  | 'label'
  | 'link'
  | 'linkPrimary'
  | 'code';

export type ThemedTextProps = TextProps & {
  type?: TextType;
  themeColor?: ThemeColor;
};

export function ThemedText({
  style,
  type = 'default',
  themeColor,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  display: {
    fontSize: 44,
    lineHeight: 52,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '700',
  },
  lead: {
    fontSize: 19,
    lineHeight: 28,
    fontWeight: '600',
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  link: {
    fontSize: 14,
    lineHeight: 30,
  },
  linkPrimary: {
    fontSize: 14,
    lineHeight: 30,
    color: '#4DA3FF',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: '700' }) ?? '500',
    fontSize: 12,
  },
});
