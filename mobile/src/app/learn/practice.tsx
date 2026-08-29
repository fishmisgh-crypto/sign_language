/**
 * Interactive Real-Time Practice Mode.
 *
 * Evaluates live user signing against target signs (both static handshapes
 * and dynamic motion gestures) using on-device neural landmark classification.
 */
import { Image } from 'expo-image';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useState, useEffect, useMemo } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { DirectionPill, Stage } from '@/components/translate/stage';
import { SIGNS, illustrationName, isRecognizable } from '@/data/content';
import { useTheme } from '@/hooks/use-theme';
import { Spacing, Radius } from '@/constants/theme';
import { useRecognitionSession } from '@/hooks/use-recognition-session';
import { createRecognizer, type CameraFacing } from '@/vision/recognizer';
import { MockRecognizer, scriptFrom } from '@/vision/mock-recognizer';

// Use the shared generated map keyed by @/assets aliases, which Metro can resolve.

export default function PracticeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();

  // Filter only recognizable signs (static alphabet + verified temporal signs)
  const practiceSigns = useMemo(() => SIGNS.filter(isRecognizable), []);

  const initialIndex = useMemo(() => {
    if (!params.id) return 0;
    const found = practiceSigns.findIndex((s) => s.id.toUpperCase() === params.id?.toUpperCase());
    return found >= 0 ? found : 0;
  }, [params.id, practiceSigns]);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const currentSign = practiceSigns[currentIndex] || practiceSigns[0];
  const targetLetter = currentSign.id.toUpperCase();

  const [facing, setFacing] = useState<CameraFacing>('front');
  const [recognizer, setRecognizer] = useState<any>(null);
  const [matched, setMatched] = useState(false);
  const [score, setScore] = useState(0);

  const { state } = useRecognitionSession(recognizer);

  // Start camera on mount
  useEffect(() => {
    try {
      const rec = createRecognizer(facing);
      setRecognizer(rec);
    } catch {
      // Fallback to simulated practice script
      setRecognizer(new MockRecognizer(scriptFrom(`${targetLetter}..${targetLetter}..`), { loop: true }));
    }
  }, [facing, targetLetter]);

  // Evaluate matching score against target
  useEffect(() => {
    // 1. Check static decision matching
    if (state.decision.kind === 'holding' || state.decision.kind === 'commit') {
      if (state.decision.label === targetLetter) {
        const conf = state.decision.confidence || 0.85;
        setScore(conf);
        if (conf >= 0.7) {
          setMatched(true);
        }
      } else {
        setScore(0.2);
        setMatched(false);
      }
      return;
    }

    // 2. Check temporal whole-word match
    if (state.lastUtterance && state.lastUtterance.text.toUpperCase() === targetLetter) {
      setScore(0.9);
      setMatched(true);
      return;
    }

    setScore(0);
    setMatched(false);
  }, [state.decision, state.lastUtterance, targetLetter]);

  const handleNext = () => {
    setMatched(false);
    setScore(0);
    setCurrentIndex((prev) => (prev + 1) % practiceSigns.length);
  };

  const handlePrev = () => {
    setMatched(false);
    setScore(0);
    setCurrentIndex((prev) => (prev - 1 + practiceSigns.length) % practiceSigns.length);
  };

  const illustrationKey = illustrationName(currentSign);
  const illustration = illustrationKey ? SIGN_ILLUSTRATIONS[illustrationKey] : null;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Top HUD */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.two, borderColor: theme.border }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}>
          <Icon name="x" size={16} color={theme.text} />
        </Pressable>
        <ThemedText type="smallBold">Practice Mode</ThemedText>
        <DirectionPill facing={facing} />
      </View>

      {/* Target Sign Reference Card */}
      <View style={[styles.targetCard, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
        {illustration && (
          <Image source={illustration} style={styles.targetImage} contentFit="contain" />
        )}
        <View style={styles.targetDetails}>
          <View style={styles.targetTitleRow}>
            <ThemedText type="subtitle">
              {currentSign.category === 'Alphabet' ? `Letter ${currentSign.title}` : currentSign.title}
            </ThemedText>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: matched ? `${theme.brand}22` : `${theme.surfaceInteractive}`,
                  borderColor: matched ? theme.brand : theme.border,
                },
              ]}>
              <Icon
                name={matched ? 'check' : 'target'}
                size={12}
                color={matched ? theme.brand : theme.textSecondary}
              />
              <ThemedText
                type="label"
                style={{ color: matched ? theme.brand : theme.textSecondary }}>
                {matched
                  ? 'MATCHED'
                  : currentSign.isMotionSign
                  ? 'PERFORM MOVEMENT'
                  : 'HOLD POSE'}
              </ThemedText>
            </View>
          </View>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {currentSign.cue}
          </ThemedText>
        </View>
      </View>

      {/* Live Camera Practice Viewport */}
      <View style={styles.stageWrap}>
        <Stage
          live={recognizer?.isLive ?? false}
          facing={facing}
          landmarks={state.rawLandmarks}
          placeholder="Camera initializing…">
          {/* Match feedback banner */}
          {matched && (
            <View
              style={[
                styles.matchBanner,
                { backgroundColor: `${theme.brand}ee`, borderColor: theme.brand },
              ]}>
              <Icon name="check" size={18} color="#FFFFFF" />
              <ThemedText type="smallBold" style={{ color: '#FFFFFF' }}>
                Great Job! Sign Recognized
              </ThemedText>
            </View>
          )}

          {/* Accuracy progress bar */}
          <View style={styles.accuracyWrap}>
            <View style={[styles.accuracyTrack, { backgroundColor: `${theme.surfaceInteractive}aa` }]}>
              <View
                style={[
                  styles.accuracyFill,
                  {
                    width: `${Math.round(score * 100)}%`,
                    backgroundColor: matched ? theme.brand : theme.textSecondary,
                  },
                ]}
              />
            </View>
          </View>
        </Stage>
      </View>

      {/* Bottom Practice Controls */}
      <View
        style={[
          styles.bottomControls,
          { paddingBottom: insets.bottom + Spacing.three, backgroundColor: theme.surfacePrimary, borderColor: theme.border },
        ]}>
        <Pressable
          accessibilityRole="button"
          onPress={handlePrev}
          style={({ pressed }) => [styles.ctrlBtn, { backgroundColor: theme.surfaceInteractive }, pressed && styles.pressed]}>
          <Icon name="arrow-right" size={16} color={theme.text} style={{ transform: [{ rotate: '180deg' }] }} />
          <ThemedText type="smallBold">Previous</ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
          style={({ pressed }) => [styles.flipBtn, { backgroundColor: theme.surfaceInteractive }, pressed && styles.pressed]}>
          <Icon name="camera-flip" size={18} color={theme.brand} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={handleNext}
          style={({ pressed }) => [
            styles.ctrlBtn,
            styles.nextBtn,
            { backgroundColor: matched ? theme.brand : theme.surfaceInteractive },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold" style={{ color: matched ? '#080C14' : theme.text }}>
            Next Sign
          </ThemedText>
          <Icon name="arrow-right" size={16} color={matched ? '#080C14' : theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    borderBottomWidth: 1,
  },
  navBtn: {
    padding: Spacing.two,
    borderRadius: Radius.pill,
  },
  targetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: Spacing.four,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Spacing.three,
  },
  targetImage: {
    width: 56,
    height: 56,
    borderRadius: Radius.sm,
    backgroundColor: '#00000033',
  },
  targetDetails: {
    flex: 1,
    gap: Spacing.one,
  },
  targetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  stageWrap: {
    flex: 1,
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.four,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  matchBanner: {
    position: 'absolute',
    top: Spacing.four,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
    zIndex: 10,
  },
  accuracyWrap: {
    position: 'absolute',
    bottom: Spacing.four,
    left: Spacing.four,
    right: Spacing.four,
    zIndex: 10,
  },
  accuracyTrack: {
    height: 6,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  accuracyFill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  bottomControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: 1,
    gap: Spacing.three,
  },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 4,
    borderRadius: Radius.md,
  },
  nextBtn: {
    flex: 1,
    justifyContent: 'center',
  },
  flipBtn: {
    padding: Spacing.two + 4,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: 0.75,
  },
});
