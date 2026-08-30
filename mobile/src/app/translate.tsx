import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PhraseSheet } from '@/components/translate/phrase-sheet';
import { PermissionGate, Stage, type StageState } from '@/components/translate/stage';
import { TranslationPanel } from '@/components/translate/translation-panel';
import { Button, GlassButton } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { HIT, Radius, Space } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useRecognitionSession } from '@/hooks/use-recognition-session';
import { useTheme } from '@/hooks/use-theme';
import {
  LANGUAGE_ENDONYMS,
  NO_VOICES,
  SPEECH_LANGUAGES,
  type SpeechLanguage,
  type SpeechPlan,
  type VoiceAvailability,
} from '@/speech/policy';
import { Speaker } from '@/speech/speaker';
import { HistoryStore } from '@/storage/history-store';
import { SettingsStore } from '@/storage/settings-store';
import { MockRecognizer, scriptFrom } from '@/vision/mock-recognizer';
import type { NativeRecognizer } from '@/vision/android-native-recognizer.ts';
import { useCameraFrameProcessor } from '@/vision/native-camera.ts';
import {
  RecognizerUnavailableError,
  createRecognizer,
  type CameraFacing,
  type Recognizer,
} from '@/vision/recognizer';
import type { GateSpeed } from '@/vision/letter-gate';
import type { Utterance } from '@/vision/session';

const KEEP_AWAKE_TAG = 'eslt-reading';

type PermissionStatus = 'granted' | 'undetermined' | 'denied';

/**
 * The screen the product is named for.
 *
 * Full-bleed camera with two floating controls over it and one panel beneath. The
 * video is edge to edge because the camera is the product, not a preview of it, and
 * the panel is capped so a long translation can never squeeze the frame into a strip.
 */
export default function TranslateScreen() {
  const theme = useTheme();
  const { margin, top, bottom } = useLayout();

  const [facing, setFacing] = useState<CameraFacing>('front');
  const [recognizer, setRecognizer] = useState<Recognizer | null>(null);
  const [starting, setStarting] = useState(false);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [spoken, setSpoken] = useState<SpeechPlan | null>(null);
  const [voices, setVoices] = useState<VoiceAvailability>(NO_VOICES);
  const [phrasesOpen, setPhrasesOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [permission, setPermission] = useState<PermissionStatus>('granted');
  const [speed, setSpeed] = useState<GateSpeed>(SettingsStore.get().readingSpeed);
  const [language, setLanguage] = useState<SpeechLanguage>(SettingsStore.get().speechLanguage);

  const speaker = useRef(new Speaker()).current;
  const live = recognizer?.isLive ?? false;

  const frameProcessor = useCameraFrameProcessor(
    live ? (recognizer as NativeRecognizer) : null,
    live,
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

  // Reading speed is a Settings value and the session has to be rebuilt to take it,
  // so subscribing rather than reading once means a change lands on the next start
  // instead of the next launch.
  useEffect(
    () =>
      SettingsStore.subscribe((next) => {
        setSpeed(next.readingSpeed);
        setLanguage(next.speechLanguage);
      }),
    [],
  );

  useEffect(() => {
    void currentPermission().then(setPermission);
  }, []);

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

  const { session, state } = useRecognitionSession(recognizer, handleUtterance, speed);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2000);
  }, []);

  const start = useCallback(async (next: CameraFacing) => {
    setStarting(true);
    try {
      const status = await requestPermission();
      setPermission(status);
      if (status !== 'granted') return;

      setRecognizer(createRecognizer(next));
      setUnavailable(null);
      setSpoken(null);
    } catch (error) {
      setRecognizer(null);
      setUnavailable(
        error instanceof RecognizerUnavailableError
          ? error.message
          : 'The camera could not be started.',
      );
    } finally {
      setStarting(false);
    }
  }, []);

  const startDemo = useCallback(() => {
    setRecognizer(new MockRecognizer(scriptFrom('WATER..HELLO..THANKYOU..'), { loop: true }));
    setUnavailable(null);
    setSpoken(null);
  }, []);

  const flip = useCallback(() => {
    const next: CameraFacing = facing === 'front' ? 'back' : 'front';
    setFacing(next);
    if (recognizer?.isLive === true) void start(next);
  }, [facing, recognizer, start]);

  const stop = useCallback(() => {
    speaker.stop();
    setRecognizer(null);
    setSpoken(null);
  }, [speaker]);

  const save = useCallback(() => {
    const text = state.text.trim();
    if (text.length === 0) return;
    HistoryStore.addEntry(text, state.match);
    showToast('Saved');
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [state.text, state.match, showToast]);

  const running = state.running;

  useEffect(() => {
    if (!running) return;
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [running]);

  const stageState: StageState = useMemo(() => {
    if (starting) return 'starting';
    if (recognizer === null) return 'off';
    return live ? 'live' : 'demo';
  }, [starting, recognizer, live]);

  if (permission !== 'granted' && Platform.OS !== 'web') {
    return (
      <PermissionGate
        status={permission}
        onRequest={() => void requestPermission().then(setPermission)}
        onOpenSettings={() => void Linking.openSettings()}
      />
    );
  }

  const hasText = state.text.trim().length > 0;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <Stage
        state={stageState}
        facing={facing}
        landmarks={state.rawLandmarks}
        decision={state.decision}
        frameProcessor={frameProcessor}>
        {stageState !== 'off' ? (
          <View style={[styles.overlay, { top: top + Space.sm, paddingHorizontal: margin }]}>
            <StatusPill state={stageState} facing={facing} />
            {live ? <GlassButton icon="camera-flip" label="Switch camera" onPress={flip} /> : null}
          </View>
        ) : null}

        {toast !== null ? (
          <View style={[styles.toast, { top: top + 64, backgroundColor: theme.scrimStrong }]}>
            <Icon name="check" size={14} color={theme.live} strokeWidth={2.6} />
            <ThemedText type="footnote">{toast}</ThemedText>
          </View>
        ) : null}
      </Stage>

      {running ? (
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
          <TranslationPanel
            state={state}
            language={language}
            spoken={spoken}
            voiceUnavailable={!voices.am && !voices.om && !voices.en}
            onAcceptUnsure={() => session?.acceptUnsure()}
            onAcceptWord={() => session?.acceptWordSuggestion()}
            onDismissWord={() => session?.dismissWordSuggestion()}
            onUseSuggestion={(word) => session?.completeWord(word)}
          />

          <LanguageSwitch
            value={language}
            onChange={(next) => SettingsStore.update({ speechLanguage: next })}
          />

          <View style={styles.actions}>
            <Action icon="message" label="Phrases" onPress={() => setPhrasesOpen(true)} />
            <Action
              icon="undo"
              label="Undo"
              disabled={!hasText}
              onPress={() => session?.backspace()}
            />
            <Action icon="bookmark" label="Save" disabled={!hasText} onPress={save} />
            <Action
              icon="trash"
              label="Clear"
              disabled={!hasText}
              onPress={() => session?.clear()}
            />
            <Action icon="stop" label="Stop" tone="danger" onPress={stop} />
          </View>
        </View>
      ) : (
        <StartPanel
          unavailable={unavailable}
          busy={starting}
          onStart={() => void start(facing)}
          onDemo={startDemo}
        />
      )}

      <PhraseSheet
        visible={phrasesOpen}
        language={language}
        onClose={() => setPhrasesOpen(false)}
        onSpeak={(phrase) => {
          const settings = SettingsStore.get();
          const match = {
            entry: {
              label: phrase.id,
              english: phrase.english,
              amharic: phrase.amharic,
              transliteration: '',
              oromo: phrase.oromo,
              note: null,
            },
            matched: phrase.english,
          };
          setSpoken(speaker.speak({ text: phrase.english, match }, settings.speechLanguage));
          HistoryStore.addEntry(phrase.english, match);
        }}
      />
    </View>
  );
}

/* ── Permission ──────────────────────────────────────────────────────────── */

/**
 * Three states rather than a boolean: "not asked" and "refused" need different
 * buttons, because asking again after a refusal silently does nothing.
 */
async function currentPermission(): Promise<PermissionStatus> {
  if (Platform.OS === 'web') return 'granted';
  try {
    const { Camera } =
      require('react-native-vision-camera') as typeof import('react-native-vision-camera');
    return normalize(Camera.getCameraPermissionStatus());
  } catch {
    return 'granted';
  }
}

async function requestPermission(): Promise<PermissionStatus> {
  if (Platform.OS === 'web') return 'granted';
  try {
    const { Camera } =
      require('react-native-vision-camera') as typeof import('react-native-vision-camera');
    if (Camera.getCameraPermissionStatus() === 'granted') return 'granted';
    return normalize(await Camera.requestCameraPermission());
  } catch {
    return 'granted';
  }
}

function normalize(status: string): PermissionStatus {
  if (status === 'granted') return 'granted';
  if (status === 'not-determined') return 'undetermined';
  return 'denied';
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

function StatusPill({ state, facing }: { state: StageState; facing: CameraFacing }) {
  const theme = useTheme();

  const { dot, label } =
    state === 'live'
      ? { dot: theme.live, label: facing === 'front' ? 'Reading · front' : 'Reading · back' }
      : state === 'demo'
        ? { dot: theme.warning, label: 'Demo' }
        : { dot: theme.tint, label: 'Starting' };

  return (
    <View style={[styles.pill, { backgroundColor: theme.scrim }]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <ThemedText type="subhead" style={{ color: '#FFFFFF' }}>
        {label}
      </ThemedText>
    </View>
  );
}

/**
 * The output language, as a segmented control.
 *
 * Each option is written in its own script, because a person looking for Amharic is
 * looking for አማርኛ. Naming languages in English is a habit that quietly assumes the
 * reader already speaks it.
 */
function LanguageSwitch({
  value,
  onChange,
}: {
  value: SpeechLanguage;
  onChange: (next: SpeechLanguage) => void;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.segmented, { backgroundColor: theme.surface }]}>
      {SPEECH_LANGUAGES.map((code) => {
        const selected = code === value;
        return (
          <Pressable
            key={code}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`Show and speak in ${LANGUAGE_ENDONYMS[code]}`}
            onPress={() => onChange(code)}
            style={[
              styles.segment,
              selected && { backgroundColor: theme.surfaceActive },
            ]}>
            <ThemedText
              type="subhead"
              ethiopic={code === 'am'}
              color={selected ? 'text' : 'textSecondary'}
              numberOfLines={1}>
              {LANGUAGE_ENDONYMS[code]}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  disabled = false,
  tone,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'danger';
}) {
  const theme = useTheme();
  const colour = tone === 'danger' ? theme.danger : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: pressed ? theme.surfaceActive : theme.surface },
        disabled && styles.off,
      ]}>
      <Icon name={icon} size={19} color={colour} strokeWidth={2} />
      <ThemedText type="caption2" style={{ color: colour }} numberOfLines={1}>
        {label.toUpperCase()}
      </ThemedText>
    </Pressable>
  );
}

function StartPanel({
  unavailable,
  busy,
  onStart,
  onDemo,
}: {
  unavailable: string | null;
  busy: boolean;
  onStart: () => void;
  onDemo: () => void;
}) {
  const theme = useTheme();
  const { margin, bottom } = useLayout();

  return (
    <View
      style={[
        styles.start,
        {
          backgroundColor: theme.background,
          borderTopColor: theme.separator,
          paddingHorizontal: margin,
          paddingBottom: bottom + Space.md,
        },
      ]}>
      <View style={styles.startText}>
        <ThemedText type="title2">Read sign language</ThemedText>
        <ThemedText type="callout" color="textSecondary">
          Point the camera at the signer.
        </ThemedText>
      </View>

      {unavailable !== null ? (
        <View style={[styles.notice, { backgroundColor: theme.surface }]}>
          <Icon name="info" size={16} color={theme.warning} strokeWidth={2} />
          <ThemedText type="footnote" color="textSecondary" style={styles.noticeText}>
            {unavailable}
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.startButtons}>
        <Button
          label={busy ? 'Starting' : 'Start camera'}
          icon="camera"
          size="large"
          loading={busy}
          onPress={onStart}
          style={styles.startPrimary}
        />
        <Button label="Demo" variant="tinted" size="large" onPress={onDemo} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    zIndex: 20,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    height: 34,
    paddingHorizontal: Space.md,
    borderRadius: Radius.pill,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    height: 34,
    paddingHorizontal: Space.lg,
    borderRadius: Radius.pill,
    zIndex: 30,
  },
  panel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: Space.lg,
    gap: Space.md,
    // A hard ceiling. Without it a long translation pushes the camera into a strip,
    // which is backwards for an app whose sensor is the camera.
    maxHeight: '54%',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: Radius.chip,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.chip - 2,
    paddingHorizontal: Space.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  action: {
    flex: 1,
    minHeight: HIT + 8,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  off: {
    opacity: 0.35,
  },
  start: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radius.panel,
    borderTopRightRadius: Radius.panel,
    paddingTop: Space.xxl,
    gap: Space.lg,
  },
  startText: {
    gap: Space.xs,
  },
  startButtons: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  startPrimary: {
    flex: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.md,
    borderRadius: Radius.control,
  },
  noticeText: {
    flex: 1,
  },
});
