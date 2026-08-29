import { StyleSheet, View } from 'react-native';

import { ThemedText, type ThemedTextProps } from './themed-text';

import { ETHIOPIC_FONT, Spacing } from '@/constants/theme';

/**
 * Text in Ethiopic script.
 *
 * Amharic has to be rendered with the bundled font explicitly. Left to the
 * system font it becomes a row of empty boxes on most Android devices — and
 * that failure looks like corrupted data rather than a missing font, so it gets
 * misdiagnosed every time.
 */
export function AmharicText({ style, ...rest }: ThemedTextProps) {
  return <ThemedText {...rest} style={[styles.ethiopic, style]} />;
}

export type TrilingualProps = {
  english: string;
  amharic: string;
  /** Latin spelling of the Amharic, for someone who cannot read Ethiopic. */
  transliteration?: string;
  oromo: string;
  /** `large` is the translation readout; `compact` is a list row. */
  size?: 'large' | 'compact';
};

/**
 * The app's output: one meaning in three languages.
 *
 * English leads because it is the source, then Amharic with its transliteration
 * underneath, then Afaan Oromo. The language names are always shown — without
 * them a reader who knows only one of the three cannot tell which line is
 * theirs.
 */
export function Trilingual({
  english,
  amharic,
  transliteration,
  oromo,
  size = 'large',
}: TrilingualProps) {
  const large = size === 'large';

  return (
    <View style={large ? styles.stackLarge : styles.stackCompact}>
      <Line label="English" large={large}>
        <ThemedText type={large ? 'subtitle' : 'default'}>{english}</ThemedText>
      </Line>

      <Line label="አማርኛ Amharic" large={large}>
        <AmharicText type={large ? 'subtitle' : 'default'}>{amharic}</AmharicText>
        {transliteration !== undefined && transliteration.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {transliteration}
          </ThemedText>
        )}
      </Line>

      <Line label="Afaan Oromoo" large={large}>
        <ThemedText type={large ? 'subtitle' : 'default'}>{oromo}</ThemedText>
      </Line>
    </View>
  );
}

function Line({
  label,
  large,
  children,
}: {
  label: string;
  large: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.line}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ethiopic: {
    fontFamily: ETHIOPIC_FONT,
  },
  stackLarge: {
    gap: Spacing.four,
  },
  stackCompact: {
    gap: Spacing.twoHalf,
  },
  line: {
    gap: Spacing.half,
  },
  label: {
    // Uppercase would mangle the Ethiopic in the label itself.
    opacity: 0.85,
  },
});
