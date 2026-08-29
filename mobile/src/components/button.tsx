import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { ThemedText } from './themed-text';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = Omit<PressableProps, 'style'> & {
  label: string;
  variant?: Variant;
  /** Fills the row it is in. */
  grow?: boolean;
};

/**
 * One button, four looks. Every target is at least 48dp tall because these get
 * pressed one-handed, often while the other hand is signing.
 */
export function Button({
  label,
  variant = 'secondary',
  grow = false,
  disabled = false,
  ...rest
}: ButtonProps) {
  const theme = useTheme();

  const background =
    variant === 'primary'
      ? theme.brand
      : variant === 'ghost'
        ? 'transparent'
        : theme.backgroundElement;

  const color =
    variant === 'primary' ? theme.onBrand : variant === 'danger' ? theme.danger : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      disabled={disabled === true}
      style={({ pressed }) => [
        styles.base,
        grow && styles.grow,
        {
          backgroundColor: background,
          borderColor: variant === 'ghost' ? theme.border : 'transparent',
        },
        pressed && styles.pressed,
        disabled === true && styles.disabled,
      ]}
      {...rest}>
      <View style={styles.content}>
        <ThemedText type="smallBold" style={{ color }}>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.45,
  },
});
