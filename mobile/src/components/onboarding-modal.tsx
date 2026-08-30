import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Motion, Radius, Space } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { SettingsStore } from '@/storage/settings-store';

/**
 * Three cards, shown once.
 *
 * Each one says what a person can do, and nothing says what the app is. An
 * introduction is the worst place to spend somebody's attention on explanation:
 * they came to try it.
 */
const STEPS: Array<{ icon: IconName; title: string; body: string }> = [
  {
    icon: 'camera',
    title: 'Point and read',
    body: 'Hold the camera up to the signer. Words appear as they are read.',
  },
  {
    icon: 'globe',
    title: 'Three languages',
    body: 'English, Amharic and Afaan Oromo — read on screen or aloud.',
  },
  {
    icon: 'target',
    title: 'Learn it yourself',
    body: 'Practise with the camera and build a streak, a few signs a day.',
  },
];

export function OnboardingModal() {
  const theme = useTheme();
  const { margin, bottom } = useLayout();
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);

  const enter = useRef(new Animated.Value(0)).current;
  const swap = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    return SettingsStore.subscribe((settings) => {
      const shouldShow = !settings.onboardingCompleted;
      setVisible(shouldShow);
      if (shouldShow) {
        setStep(0);
        enter.setValue(0);
        Animated.timing(enter, {
          toValue: 1,
          duration: Motion.sheet,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    });
  }, [enter]);

  const goTo = (next: number) => {
    Animated.timing(swap, {
      toValue: 0,
      duration: Motion.instant,
      useNativeDriver: true,
    }).start(() => {
      setStep(next);
      Animated.timing(swap, {
        toValue: 1,
        duration: Motion.quick,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  };

  const dismiss = () => {
    setVisible(false);
    SettingsStore.update({ onboardingCompleted: true });
  };

  if (!visible) return null;

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={dismiss}>
      <View style={[styles.scrim, { backgroundColor: theme.scrimStrong }]}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              marginHorizontal: margin,
              marginBottom: bottom + Space.lg,
              opacity: enter,
              transform: [
                { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
              ],
            },
          ]}>
          <Animated.View style={[styles.body, { opacity: swap }]}>
            <View style={[styles.glyph, { backgroundColor: theme.tintQuiet }]}>
              <Icon name={current.icon} size={28} color={theme.tint} strokeWidth={1.8} />
            </View>
            <View style={styles.text}>
              <ThemedText type="title2">{current.title}</ThemedText>
              <ThemedText type="callout" color="textSecondary">
                {current.body}
              </ThemedText>
            </View>
          </Animated.View>

          <View style={styles.dots}>
            {STEPS.map((s, i) => (
              <View
                key={s.title}
                style={[
                  styles.dot,
                  {
                    backgroundColor: i === step ? theme.tint : theme.surfaceActive,
                    width: i === step ? 18 : 6,
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.actions}>
            {!last ? (
              <Pressable
                accessibilityRole="button"
                onPress={dismiss}
                style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
                <ThemedText type="headline" color="textSecondary">
                  Skip
                </ThemedText>
              </Pressable>
            ) : null}
            <Button
              label={last ? 'Start' : 'Next'}
              onPress={() => (last ? dismiss() : goTo(step + 1))}
              style={styles.next}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  card: {
    borderRadius: Radius.panel,
    padding: Space.xxl,
    gap: Space.xl,
  },
  body: {
    gap: Space.lg,
  },
  glyph: {
    width: 60,
    height: 60,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    gap: Space.sm,
  },
  dots: {
    flexDirection: 'row',
    gap: Space.xs,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  skip: {
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  next: {
    flex: 1,
  },
  pressed: {
    opacity: 0.5,
  },
});
