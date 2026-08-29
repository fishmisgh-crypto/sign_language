import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { MinTouchTarget, Motion, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SettingsStore } from '@/storage/settings-store';

const STEPS = [
  {
    icon: 'camera' as const,
    title: 'Your camera is the sensor',
    body: 'HandSign uses your phone\'s front camera to detect hand landmarks in real time. No additional hardware needed — just your hand.',
  },
  {
    icon: 'hand' as const,
    title: 'Sign, and the app listens',
    body: 'Form a handshape from the American manual alphabet and hold it steady inside the frame. The model reads 21 landmarks across your hand and classifies the shape.',
  },
  {
    icon: 'volume-2' as const,
    title: 'Translated into three languages',
    body: 'Recognised letters are assembled into words and translated to English, Amharic, and Afaan Oromo — then read aloud if a voice is installed on this device.',
  },
];

export function OnboardingModal() {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const settings = SettingsStore.get();
    if (!settings.onboardingCompleted) {
      setVisible(true);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: Motion.slow, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: Motion.slow, useNativeDriver: true }),
      ]).start();
    }
  }, []);

  const goToStep = (next: number) => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: Motion.fast, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 8, duration: Motion.fast, useNativeDriver: true }),
    ]).start(() => {
      setStep(next);
      slideAnim.setValue(-8);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: Motion.base, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: Motion.base, useNativeDriver: true }),
      ]).start();
    });
  };

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      goToStep(step + 1);
    } else {
      handleDismiss();
    }
  };

  const handleDismiss = () => {
    Animated.timing(fadeAnim, { toValue: 0, duration: Motion.base, useNativeDriver: true }).start(
      () => {
        setVisible(false);
        SettingsStore.update({ onboardingCompleted: true });
      },
    );
  };

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  if (!visible) return null;

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={handleDismiss}>
      <Animated.View style={[styles.scrim, { opacity: fadeAnim }]}>
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surfacePrimary,
              borderColor: theme.border,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}>

          {/* Dismiss button */}
          <Pressable
            onPress={handleDismiss}
            style={[styles.dismissBtn, { backgroundColor: theme.surfaceInteractive }]}
            accessibilityLabel="Dismiss onboarding">
            <Icon name="x" size={14} color={theme.textSecondary} />
          </Pressable>

          {/* Icon illustration */}
          <View style={[styles.iconWrap, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
            <Icon name={current.icon} size={32} color={theme.brand} strokeWidth={1.5} />
          </View>

          {/* Step content */}
          <View style={styles.content}>
            <ThemedText type="subtitle" style={styles.title}>
              {current.title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.body}>
              {current.body}
            </ThemedText>
          </View>

          {/* Progress indicator */}
          <View style={styles.progress}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.pip,
                  {
                    backgroundColor: i === step ? theme.brand : theme.border,
                    width: i === step ? 20 : 6,
                  },
                ]}
              />
            ))}
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            {!isLast && (
              <Pressable
                onPress={handleDismiss}
                style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}>
                <ThemedText type="small" themeColor="textSecondary">
                  Skip
                </ThemedText>
              </Pressable>
            )}
            <Pressable
              onPress={handleNext}
              style={({ pressed }) => [
                styles.nextBtn,
                { backgroundColor: theme.brand },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.onBrand }}>
                {isLast ? 'Get started' : 'Continue'}
              </ThemedText>
              <Icon name="arrow-right" size={14} color={theme.onBrand} />
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.fiveHalf,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    gap: Spacing.four,
  },
  dismissBtn: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: Spacing.two,
  },
  title: {
    lineHeight: 30,
  },
  body: {
    lineHeight: 22,
  },
  progress: {
    flexDirection: 'row',
    gap: Spacing.one,
    alignItems: 'center',
  },
  pip: {
    height: 6,
    borderRadius: Radius.pill,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.two,
  },
  skipBtn: {
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextBtn: {
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
