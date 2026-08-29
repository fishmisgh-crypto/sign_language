import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type BadgeTone = 'live' | 'warning' | 'muted' | 'brand' | 'success' | 'danger';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
};

/**
 * Compact status indicator pill.
 *
 * Tones map directly to semantic theme colors so every badge
 * reads consistently regardless of color scheme.
 */
export function Badge({ label, tone = 'muted' }: BadgeProps) {
  const theme = useTheme();

  const toneStyles: Record<BadgeTone, { bg: string; text: string }> = {
    live: { bg: `${theme.live}22`, text: theme.live },
    success: { bg: `${theme.success}22`, text: theme.success },
    warning: { bg: `${theme.warning}22`, text: theme.warning },
    danger: { bg: `${theme.danger}22`, text: theme.danger },
    brand: { bg: `${theme.brand}22`, text: theme.brand },
    muted: { bg: theme.surfaceInteractive, text: theme.textSecondary },
  };

  const { bg, text } = toneStyles[tone];

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <ThemedText type="label" style={{ color: text }}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
});
