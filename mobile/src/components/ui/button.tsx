import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '../themed-text';
import { Icon, type IconName } from './icon';

import { HIT, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'filled' | 'tinted' | 'plain' | 'destructive';
type Size = 'regular' | 'large';

/**
 * Buttons, in Apple's three weights plus a destructive one.
 *
 * There is exactly one filled button per screen. A screen with two filled buttons
 * has not decided what it wants the person to do, and hands them the decision
 * instead — which is the opposite of what a primary action is for.
 *
 * Press feedback is opacity plus a fill change, never a scale transform: a control
 * that shrinks under a fingertip reads as a toy.
 */
export function Button({
  label,
  icon,
  variant = 'filled',
  size = 'regular',
  loading = false,
  disabled = false,
  fullWidth = false,
  onPress,
  style,
}: {
  label: string;
  icon?: IconName;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const off = disabled || loading;

  const palette: Record<Variant, { bg: string; pressedBg: string; fg: string }> = {
    filled: { bg: theme.tint, pressedBg: theme.tintPressed, fg: theme.onTint },
    tinted: { bg: theme.tintQuiet, pressedBg: theme.surfaceActive, fg: theme.tint },
    plain: { bg: 'transparent', pressedBg: theme.surfaceActive, fg: theme.tint },
    destructive: { bg: theme.dangerQuiet, pressedBg: theme.surfaceActive, fg: theme.danger },
  };
  const { bg, pressedBg, fg } = palette[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === 'large' ? styles.large : styles.regular,
        { backgroundColor: pressed ? pressedBg : bg },
        fullWidth && styles.fullWidth,
        off && styles.off,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View style={styles.content}>
          {icon !== undefined ? <Icon name={icon} size={17} color={fg} strokeWidth={2.2} /> : null}
          <ThemedText type="headline" style={{ color: fg }} numberOfLines={1}>
            {label}
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

/**
 * A circular control floating over the camera.
 *
 * Over video there is no reliable background, so the fill is a scrim rather than a
 * surface colour: it stays legible against a white wall and a dark room alike.
 */
export function GlassButton({
  icon,
  label,
  onPress,
  active = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.glass,
        {
          backgroundColor: active ? theme.tint : pressed ? theme.scrimStrong : theme.scrim,
        },
      ]}>
      <Icon name={icon} size={20} color={theme.onTint} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xl,
  },
  regular: {
    minHeight: HIT,
  },
  large: {
    minHeight: 52,
    borderRadius: Radius.card,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  off: {
    opacity: 0.4,
  },
  glass: {
    width: HIT,
    height: HIT,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
