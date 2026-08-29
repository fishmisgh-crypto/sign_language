import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera } from 'react-native-vision-camera';

import { ThemedText } from '@/components/themed-text';
import { LiveLine } from '@/components/translate/live-line';
import { PhraseSheet } from '@/components/translate/phrase-sheet';
import { DirectionPill, Reticle, Stage } from '@/components/translate/stage';
import { Icon } from '@/components/ui/icon';
import { Badge } from '@/components/ui/badge';
import { BottomTabInset, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useRecognitionSession } from '@/hooks/use-recognition-session';
import { useTheme } from '@/hooks/use-theme';
import { NO_VOICES, type SpeechPlan, type VoiceAvailability } from '@/speech/policy';
import { Speaker } from '@/speech/speaker';
import { HistoryStore } from '@/storage/history-store';
import { SettingsStore } from '@/storage/settings-store';
import { MockRecognizer, scriptFrom } from '@/vision/mock-recognizer';
import {
  RecognizerUnavailableError,
  createRecognizer,
  type CameraFacing,
  type Recognizer,
} from '@/vision/recognizer';
import { useCameraFrameProcessor } from '@/vision/native-camera.ts';
import type { Utterance } from '@/vision/session';
import type { AndroidNativeRecognizer } from '@/vision/android-native-recognizer.ts';

const KEEP_AWAKE_TAG = 'handsign-translating';

export default function TranslateScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [facing, setFacing] = useState<CameraFacing>('front');
  const [recognizer, setRecognizer] = useState<Recognizer | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [spoken, setSpoken] = useState<SpeechPlan | null>(null);
  const [voices, setVoices] = useState<VoiceAvailability>(NO_VOICES);
  const [phrasesOpen, setPhrasesOpen] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const speaker = useRef(new Speaker()).current;
  const cameraRef = useRef<Camera>(null);

  // Attach frame processor to camera when recognizer changes
  useCameraFrameProcessor(
    cameraRef,
    recognizer as AndroidNativeRecognizer | null,
    recognizer?.isLive ?? false
  );

  useEffect(() => {
    let alive = true;
    void speaker.prepare().then((available) => {
      if (alive) setVoices(available);
    });
    return () => {
      alive = false;
    };
  }, [speaker]);

  const handleUtterance = useCallback(
    (utterance: Utterance) => {
      const settings = SettingsStore.get();
      if (settings.speechEnabled) {
        setSpoken(speaker.speak(utterance, settings.speechLanguage));
      }
      HistoryStore.addEntry(utterance.text, utterance.match);
      if (Platform.OS !== 'web' && settings.hapticsEnabled) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    },
    [speaker],
  );

  const { session, state } = useRecognitionSession(recognizer, handleUtterance);

  const start = useCallback((next: CameraFacing) => {
    try {
      const rec = createRecognizer(next);
      setRecognizer(rec);
      setUnavailable(null);
    } catch (error) {
      setUnavailable(
        error instanceof RecognizerUnavailableError
          ? error.message
          : 'The camera could not be started.',
      );
    }
  }, []);

  const startDemo = useCallback(() => {
    setRecognizer(new MockRecognizer(scriptFrom('WATER..HELLO..THANKYOU..'), { loop: true }));
    setUnavailable(null);
  }, []);

  const flip = useCallback(() => {
    const next: CameraFacing = facing === 'front' ? 'back' : 'front';
    setFacing(next);
    if (recognizer?.isLive === true) start(next);
  }, [facing, recognizer, start]);

  const stop = useCallback(() => {
    speaker.stop();
    setRecognizer(null);
    setSpoken(null);
  }, [speaker]);

  const handleManualSave = useCallback(() => {
    if (state.text.trim().length > 0) {
      HistoryStore.addEntry(state.text.trim(), state.match);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2200);
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }
  }, [state.text, state.match]);

  const running = state.running;
  const live = recognizer?.isLive ?? false;

  useEffect(() => {
    if (!running) return;
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [running]);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <Stage
        live={live}
        facing={facing}
        landmarks={state.rawLandmarks}
        onCameraRef={() => cameraRef}
        placeholder={
          recognizer === null
            ? 'Camera standby'
            : live
              ? ''
              : 'Demo Mode'
        }>

        {/* Top row — direction pill + secondary actions */}
        <View style={[styles.topRow, { paddingTop: insets.top + Spacing.two }]}>
          <DirectionPill facing={facing} />
          <View style={styles.topRightActions}>
            {!live && running && (
              <Badge label="DEMO" tone="warning" />
            )}
            <CamButton
              icon="camera-flip"
              label="Flip camera"
              onPress={flip}
            />
          </View>
        </View>

        {/* Recognition reticle */}
        <Reticle decision={state.decision} />

        {/* Unsure tap-to-accept overlay */}
        {state.decision.kind === 'unsure' && (
          <Pressable
            accessibilityRole="button"
            onPress={() => session?.acceptUnsure()}
            style={({ pressed }) => [
              styles.acceptButton,
              { backgroundColor: theme.warning },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: '#000' }}>
              Tap to add {state.decision.label}
            </ThemedText>
          </Pressable>
        )}

        {/* Floating action row — bottom of camera stage */}
        <View style={styles.bottomOverlayRow}>
          <CamButton
            icon="message-square"
            label="Quick phrases"
            onPress={() => setPhrasesOpen(true)}
          />
          {state.text.length > 0 && (
            <>
              <CamButton icon="undo" label="Undo" onPress={() => session?.backspace()} />
              <CamButton icon="bookmark" label="Save" onPress={handleManualSave} />
              <CamButton icon="x" label="Clear" onPress={() => session?.clear()} />
            </>
          )}
        </View>

        {/* Saved confirmation toast */}
        {savedBanner && (
          <View style={[styles.savedToast, { backgroundColor: theme.success, borderColor: `${theme.success}66` }]}>
            <Icon name="check" size={13} color={theme.onBrand} />
            <ThemedText type="label" style={{ color: theme.onBrand }}>
              Saved to history
            </ThemedText>
          </View>
        )}
      </Stage>

      {/* Start panel */}
      {!running && (
        <StartPanel
          unavailable={unavailable}
          onStart={() => start(facing)}
          onDemo={startDemo}
        />
      )}

      {/* Live output panel */}
      {running && (
        <View style={{ paddingBottom: insets.bottom + BottomTabInset }}>
          <LiveLine
            state={state}
            spoken={spoken}
            voiceUnavailable={!voices.am && !voices.om && !voices.en}
          />
          <Pressable
            accessibilityRole="button"
            onPress={stop}
            style={({ pressed }) => [styles.stopRow, pressed && styles.pressed]}>
            <Icon name="square" size={12} color={theme.danger} />
            <ThemedText type="smallBold" themeColor="danger">
              Stop translating
            </ThemedText>
          </Pressable>
        </View>
      )}

      <PhraseSheet
        visible={phrasesOpen}
        onClose={() => setPhrasesOpen(false)}
        onSpeak={(phrase) => {
          const settings = SettingsStore.get();
          setSpoken(
            speaker.speak(
              {
                text: phrase.english,
                match: {
                  entry: {
                    label: phrase.id,
                    english: phrase.english,
                    amharic: phrase.amharic,
                    transliteration: '',
                    oromo: phrase.oromo,
                    note: null,
                  },
                  matched: phrase.english,
                },
              },
              settings.speechLanguage,
            ),
          );
          HistoryStore.addEntry(phrase.english, {
            entry: {
              label: phrase.id,
              english: phrase.english,
              amharic: phrase.amharic,
              transliteration: '',
              oromo: phrase.oromo,
              note: null,
            },
            matched: phrase.english,
          });
        }}
      />
    </View>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function CamButton({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.camButton,
        { backgroundColor: theme.scrim, borderColor: `${theme.text}22` },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={16} color={theme.text} />
    </Pressable>
  );
}

function StartPanel({
  unavailable,
  onStart,
  onDemo,
}: {
  unavailable: string | null;
  onStart: () => void;
  onDemo: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.startPanel,
        {
          backgroundColor: theme.surfacePrimary,
          borderColor: theme.border,
          paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
        },
      ]}>
      <View style={styles.startTitleRow}>
        <View style={[styles.startIcon, { backgroundColor: theme.surfaceInteractive }]}>
          <Icon name="camera" size={22} color={theme.brand} strokeWidth={1.5} />
        </View>
        <View style={styles.startTitleText}>
          <ThemedText type="subtitle">Camera translation</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Fingerspell into the camera. Drop your hand when done.
          </ThemedText>
        </View>
      </View>

      {unavailable !== null && (
        <View style={[styles.notice, { borderColor: theme.warning, backgroundColor: `${theme.warning}11` }]}>
          <ThemedText type="label" themeColor="warning">
            CAMERA UNAVAILABLE
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {unavailable}
          </ThemedText>
        </View>
      )}

      <View style={styles.startRow}>
        <Pressable
          accessibilityRole="button"
          onPress={onStart}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.brand },
            pressed && styles.pressed,
          ]}>
          <Icon name="camera" size={16} color={theme.onBrand} />
          <ThemedText type="smallBold" style={{ color: theme.onBrand }}>
            Start camera
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onDemo}
          style={({ pressed }) => [
            styles.secondaryBtn,
            {
              borderColor: theme.border,
              backgroundColor: theme.surfaceInteractive,
            },
            pressed && styles.pressed,
          ]}>
          <Icon name="play" size={14} color={theme.textSecondary} />
          <ThemedText type="smallBold" themeColor="textSecondary">
            Demo mode
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    zIndex: 20,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  bottomOverlayRow: {
    position: 'absolute',
    bottom: Spacing.three,
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    zIndex: 20,
  },
  camButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.twoHalf,
    borderRadius: Radius.pill,
    zIndex: 20,
    alignSelf: 'center',
  },
  savedToast: {
    position: 'absolute',
    top: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 30,
    alignSelf: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  startPanel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  startTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  startIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  startTitleText: {
    flex: 1,
    gap: Spacing.one,
  },
  notice: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  startRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  primaryBtn: {
    flex: 1,
    minHeight: MinTouchTarget + 4,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  secondaryBtn: {
    minHeight: MinTouchTarget + 4,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.twoHalf,
  },
});
