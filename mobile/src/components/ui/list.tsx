import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '../themed-text';
import { Icon, type IconName } from './icon';

import { HIT, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * The inset grouped list.
 *
 * This is the single most recognisable structure in Apple's app language, and it is
 * load-bearing rather than decorative: a header in small caps, rounded group, rows
 * separated by a hairline that starts at the text and not at the edge, and a footer
 * in the same quiet grey. Rebuilding settings-shaped content as bespoke cards is the
 * most common way a native app announces that it was drawn in a browser.
 */
export function Section({
  header,
  footer,
  children,
  style,
}: {
  header?: string;
  footer?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.section, style]}>
      {header !== undefined ? (
        <ThemedText type="caption2" color="textSecondary" style={styles.header}>
          {header.toUpperCase()}
        </ThemedText>
      ) : null}

      <View style={[styles.group, { backgroundColor: theme.surface }]}>{children}</View>

      {footer !== undefined ? (
        <ThemedText type="footnote" color="textSecondary" style={styles.footer}>
          {footer}
        </ThemedText>
      ) : null}
    </View>
  );
}

/**
 * One row in a group.
 *
 * `first` is not passed: rows draw their separator on top and the group clips it,
 * so a row can be added or removed without any neighbour knowing.
 */
export function Row({
  icon,
  iconColor,
  title,
  detail,
  value,
  accessory = 'none',
  destructive = false,
  disabled = false,
  onPress,
  children,
}: {
  icon?: IconName;
  /** Tinted icon tile, the way system settings rows are keyed. */
  iconColor?: string;
  title: string;
  /** A second line under the title. */
  detail?: string;
  /** Right-aligned secondary value. */
  value?: string;
  accessory?: 'none' | 'chevron' | 'check';
  destructive?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  /** A control that lives at the trailing edge — a switch, usually. */
  children?: ReactNode;
}) {
  const theme = useTheme();
  const interactive = onPress !== undefined && !disabled;

  const body = (pressed: boolean) => (
    <View
      style={[
        styles.row,
        { backgroundColor: pressed ? theme.surfaceActive : 'transparent' },
        disabled && styles.disabled,
      ]}>
      {icon !== undefined ? (
        <View style={[styles.iconTile, { backgroundColor: iconColor ?? theme.tint }]}>
          <Icon name={icon} size={17} color={theme.onTint} strokeWidth={2.1} />
        </View>
      ) : null}

      <View style={styles.rowText}>
        <ThemedText type="body" color={destructive ? 'danger' : 'text'} numberOfLines={2}>
          {title}
        </ThemedText>
        {detail !== undefined ? (
          <ThemedText type="footnote" color="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>

      {value !== undefined ? (
        <ThemedText type="body" color="textSecondary" numberOfLines={1}>
          {value}
        </ThemedText>
      ) : null}

      {children}

      {accessory === 'chevron' ? (
        <Icon name="chevron-right" size={15} color={theme.textTertiary} strokeWidth={2.6} />
      ) : null}
      {accessory === 'check' ? (
        <Icon name="check" size={17} color={theme.tint} strokeWidth={2.6} />
      ) : null}
    </View>
  );

  if (!interactive) return <View style={styles.rowWrap}>{body(false)}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.rowWrap}>
      {({ pressed }) => body(pressed)}
    </Pressable>
  );
}

/**
 * The hairline between rows.
 *
 * Inset to the text column, not the group edge, because that inset is what makes a
 * list read as one object with divisions rather than a stack of separate strips.
 */
export function RowDivider({ inset = true }: { inset?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.divider,
        { backgroundColor: theme.separator, marginLeft: inset ? Space.lg : 0 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Space.sm,
  },
  header: {
    paddingHorizontal: Space.lg,
  },
  group: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  footer: {
    paddingHorizontal: Space.lg,
    lineHeight: 17,
  },
  rowWrap: {
    minHeight: HIT,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    minHeight: HIT,
    paddingVertical: Space.sm,
    paddingHorizontal: Space.lg,
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
  iconTile: {
    width: 29,
    height: 29,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  disabled: {
    opacity: 0.4,
  },
});
