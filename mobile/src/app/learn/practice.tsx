import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PermissionGate, Stage, type StageState } from '@/components/translate/stage';
import { Icon } from '@/components/ui/icon';
import { HIT, Radius, Space } from '@/constants/theme';
import { illustrationName, isRecognizable, SIGNS } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useLayout } from '@/hooks/use-layout';
import { useRecognitionSession } from '@/hooks/use-recognition-session';
import { useTheme } from '@/hooks/use-theme';
import { ProgressStore } from '@/storage/progress-store';
import { SettingsStore } from '@/storage/settings-store';
import type { NativeRecognizer } from '@/vision/android-native-recognizer.ts';
import { useCameraFrameProcessor } from '@/vision/native-camera.ts';
import {
  RecognizerUnavailableError,
  createRecognizer,
  type CameraFacing,
  type Recognizer,
} from '@/vision/recognizer';

type PermissionStatus = 'granted' | 'undetermined' | 'denied';

/**
 * Practice: hold a sign, and the camera tells you when you have it.
 *
 * The camera starts once and lives for the whole session. Moving to the next sign is
 * ordinary state — an earlier version rebuilt the reader inside an effect keyed on
 * the target, so every "next" tore down and restarted the camera.
 */
export default function PracticeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { margin, top, bottom } = useLayout();
  const params = useLocalSearchParams<{ id?: string }>();

  const signs = useMemo(() => SIGNS.filter(isRecognizable), []);

  const [index, setIndex] = useState(() => {
    if (params.id === undefined) return 0;
    const found = signs.findIndex((s) => s.id.toUpperCase() === params.id?.toUpperCase());
    return found >= 0 ? found : 0;
  });

  const [facing, setFacing] = useState<CameraFacing>('front');
  const [recognizer, setRecognizer] = useState<Recognizer | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [permission, setPermission] = useState<PermissionStatus>('granted');
  const [cleared, setCleared] = useState(false);

  const sign = signs[index] ?? signs[0];
  const target = sign.id.toUpperCase();

  const live = recognizer?.isLive ?? false;
  const frameProcessor = useCameraFrameProcessor(
    live ? (recognizer as NativeRecognizer) : null,
    live,
  );
  const { state } = useRecognitionSession(recognizer, undefined, SettingsStore.get().readingSpeed);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const status = await askCamera();
      if (cancelled) return;
      setPermission(status);
      if (status !== 'granted') return;
      try {
        const next = createRecognizer(facing);
        if (cancelled) return;
        setRecognizer(next);
        setUnavailable(null);
      } catch (error) {
        if (cancelled) return;
        setRecognizer(null);
        setUnavailable(
          error instanceof RecognizerUnavailableError
            ? error.message
            : 'The camera could not be started.',
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [facing]);

  /** How close the live reading is to the target. Nothing here flatters a near miss. */
  const { score, matched } = useMemo(() => {
    if (sign.category !== 'Alphabet' || sign.isMotionSign) {
      if (state.wordSuggestion?.word === target) {
        return { score: state.wordSuggestion.confidence, matched: true };
      }
      return { score: state.readingMotion ? 0.2 : 0, matched: false };
    }
    const decision = state.decision;
    if (decision.kind === 'idle' || decision.label !== target) return { score: 0, matched: false };
    return {
      score: decision.confidence,
      matched: decision.kind === 'commit' || decision.kind === 'holding',
    };
  }, [state.decision, state.wordSuggestion, state.readingMotion, sign, target]);

  // Fires once per sign, on the transition into a match.
  const wasMatched = useRef(false);
  useEffect(() => {
    if (matched && !wasMatched.current) {
      setCleared(true);
      ProgressStore.markLearned(sign.id);
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }
    wasMatched.current = matched;
  }, [matched, sign.id]);

  const go = useCallback(
    (delta: number) => {
      wasMatched.current = false;
      setCleared(false);
      setIndex((prev) => (prev + delta + signs.length) % signs.length);
    },
    [signs.length],
  );

  if (permission !== 'granted' && Platform.OS !== 'web') {
    return (
      <PermissionGate
        status={permission}
        onRequest={() => void askCamera().then(setPermission)}
        onOpenSettings={() => void Linking.openSettings()}
      />
    );
  }

  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];
  const stageState: StageState = live ? 'live' : recognizer === null ? 'starting' : 'demo';

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <Stage
        state={stageState}
        facing={facing}
        landmarks={state.rawLandmarks}
        decision={state.decision}
        frameProcessor={frameProcessor}>
        <View style={[styles.top, { paddingTop: top + Space.sm, paddingHorizontal: margin }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close practice"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.circle,
              { backgroundColor: pressed ? theme.scrimStrong : theme.scrim },
            ]}>
            <Icon name="x" size={18} color="#FFFFFF" strokeWidth={2.4} />
          </Pressable>

          <View style={[styles.counter, { backgroundColor: theme.scrim }]}>
            <ThemedText type="subhead" style={{ color: '#FFFFFF' }}>
              {index + 1} of {signs.length}
            </ThemedText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch camera"
            onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
            style={({ pressed }) => [
              styles.circle,
              { backgroundColor: pressed ? theme.scrimStrong : theme.scrim },
            ]}>
            <Icon name="camera-flip" size={18} color="#FFFFFF" strokeWidth={2} />
          </Pressable>
        </View>

        {cleared ? (
          <View style={[styles.banner, { backgroundColor: theme.live }]}>
            <Icon name="check" size={17} color={theme.onTint} strokeWidth={3} />
            <ThemedText type="headline" style={{ color: theme.onTint }}>
              {sign.title} — got it
            </ThemedText>
          </View>
        ) : null}
      </Stage>

      <View
        style={[
          styles.panel,
          {
            backgroundColor: theme.background,
            borderTopColor: theme.separator,
            paddingHorizontal: margin,
            paddingBottom: bottom + Space.sm,
          },
        ]}>
        <View style={styles.prompt}>
          <View style={[styles.promptArt, { backgroundColor: theme.surface }]}>
            {source === null || source === undefined ? (
              <ThemedText type="title2">{sign.title.slice(0, 2)}</ThemedText>
            ) : (
              <Image source={source} style={styles.promptImage} contentFit="contain" />
            )}
          </View>

          <View style={styles.promptText}>
            <ThemedText type="title3">{sign.title}</ThemedText>
            <ThemedText type="subhead" color="textSecondary" numberOfLines={2}>
              {sign.cue}
            </ThemedText>
          </View>
        </View>

        <View style={[styles.meterTrack, { backgroundColor: theme.surface }]}>
          <View
            style={[
              styles.meterFill,
              {
                width: `${Math.round(Math.min(1, score) * 100)}%`,
                backgroundColor: matched ? theme.live : theme.tint,
              },
            ]}
          />
        </View>

        {unavailable !== null ? (
          <ThemedText type="footnote" color="textSecondary">
            {unavailable}
          </ThemedText>
        ) : null}

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous sign"
            onPress={() => go(-1)}
            style={({ pressed }) => [
              styles.nav,
              { backgroundColor: pressed ? theme.surfaceActive : theme.surface },
            ]}>
            <Icon name="chevron-left" size={20} color={theme.text} strokeWidth={2.4} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next sign"
            onPress={() => go(1)}
            style={({ pressed }) => [
              styles.next,
              {
                backgroundColor: cleared
                  ? pressed
                    ? theme.tintPressed
                    : theme.tint
                  : pressed
                    ? theme.surfaceActive
                    : theme.surface,
              },
            ]}>
            <ThemedText type="headline" style={{ color: cleared ? theme.onTint : theme.text }}>
              Next sign
            </ThemedText>
            <Icon
              name="arrow-right"
              size={17}
              color={cleared ? theme.onTint : theme.text}
              strokeWidth={2.2}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

async function askCamera(): Promise<PermissionStatus> {
  if (Platform.OS === 'web') return 'granted';
  try {
    const { Camera } =
      require('react-native-vision-camera') as typeof import('react-native-vision-camera');
    const current = Camera.getCameraPermissionStatus();
    if (current === 'granted') return 'granted';
    if (current === 'not-determined') {
      return (await Camera.requestCameraPermission()) === 'granted' ? 'granted' : 'denied';
    }
    return 'denied';
  } catch {
    return 'granted';
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  circle: {
    width: HIT,
    height: HIT,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: Space.md,
    borderRadius: Radius.pill,
  },
  banner: {
    position: 'absolute',
    bottom: Space.xl,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    height: 40,
    paddingHorizontal: Space.xl,
    borderRadius: Radius.pill,
    zIndex: 20,
  },
  panel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: Space.lg,
    gap: Space.lg,
  },
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
  },
  promptArt: {
    width: 64,
    height: 64,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptImage: {
    width: 52,
    height: 52,
  },
  promptText: {
    flex: 1,
    gap: 2,
  },
  meterTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 3,
  },
  controls: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  nav: {
    width: 56,
    minHeight: 52,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    borderRadius: Radius.card,
  },
});
