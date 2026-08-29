import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Motion, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type CardVariant = 'default' | 'selected' | 'ghost';

type CardProps = {
  children: React.ReactNode;
  variant?: CardVariant;
  style?: ViewStyle | ViewStyle[];
  onPress?: () => void;
  accessibilityLabel?: string;
};

/**
 * Surface container.
 *
 * `default` — standard elevated surface for content.
 * `selected` — active / highlighted state, e.g. active category.
 * `ghost` — borderless inset, for nested containers.
 */
export function Card({
  children,
  variant = 'default',
  style,
  onPress,
  accessibilityLabel,
}: CardProps) {
  const theme = useTheme();

  const backgroundByVariant: Record<CardVariant, string> = {
    default: theme.surfacePrimary,
    selected: theme.surfaceSelected,
    ghost: 'transparent',
  };

  const borderColorByVariant: Record<CardVariant, string> = {
    default: theme.border,
    selected: theme.brand,
    ghost: 'transparent',
  };

  const container: ViewStyle = {
    backgroundColor: backgroundByVariant[variant],
    borderColor: borderColorByVariant[variant],
    borderWidth: variant === 'ghost' ? 0 : StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    padding: Spacing.three,
  };

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [container, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }

  return <View style={[container, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
});
