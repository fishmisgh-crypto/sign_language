import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhraseSheet } from '@/components/translate/phrase-sheet';
import { LiveLine } from '@/components/translate/live-line';
import { DirectionPill, Reticle, Stage } from '@/components/translate/stage';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useRecognitionSession } from '@/hooks/use-recognition-session';
import { useTheme } from '@/hooks/use-theme';
import { NO_VOICES, type SpeechPlan, type VoiceAvailability } from '@/speech/policy';
import { Speaker } from '@/speech/speaker';
import { MockRecognizer, scriptFrom } from '@/vision/mock-recognizer';
import {
  RecognizerUnavailableError,
  createRecognizer,
  type CameraFacing,
  type Recognizer,
} from '@/vision/recognizer';
import type { Utterance } from '@/vision/session';

/** Names the wake lock so it is released by the same handle that took it. */
const KEEP_AWAKE_TAG = 'eslt-translating';

/**
 * Translate — the whole product.
 *
 * One surface, two directions. Point the front camera at yourself and your
 * signs are spoken aloud; flip to the back camera and someone else's signs are
 * read for you. It is the same pipeline either way — the flip only changes
 * whether the frame is mirrored, which the chirality rule already handles.
 *
 * Nothing here requires a tap. You cannot press a button while signing, so
 * letters land on their own, dropping your hand finishes the word, and the word
 * is spoken. The controls exist only for correction.
 */
export default function TranslateScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [facing, setFacing] = useState<CameraFacing>('front');
  const [recognizer, setRecognizer] = useState<Recognizer | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [spoken, setSpoken] = useState<SpeechPlan | null>(null);
  const [voices, setVoices] = useState<VoiceAvailability>(NO_VOICES);
  const [phrasesOpen, setPhrasesOpen] = useState(false);

  const speaker = useRef(new Speaker()).current;

  // Ask the OS once what it can say. The answer decides whether the app can
  // speak Amharic at all, and it is shown rather than hidden.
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
      setSpoken(speaker.speak(utterance, 'am'));
      // The person signing is Deaf and cannot hear the speech. A pulse is their
      // only confirmation that the word actually went out — without it they are
      // signing into a void.
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    },
    [speaker],
  );

  const { session, state } = useRecognitionSession(recognizer, handleUtterance);

  const start = useCallback((next: CameraFacing) => {
    try {
      setRecognizer(createRecognizer(next));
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
    // Explicit, named, greppable. The only way the mock ever runs.
    setRecognizer(new MockRecognizer(scriptFrom('WATER..MILK..'), { loop: true }));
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

  const running = state.running;
  const live = recognizer?.isLive ?? false;

  // The screen must not sleep mid-conversation, because signing never touches
  // it — but only while translating. Holding the wake lock for the whole time
  // the app is open would flatten the battery on a screen nobody is using.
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
        placeholder={
          recognizer === null
            ? 'Camera off'
            : live
              ? ''
              : 'Scripted demo — no camera is being read'
        }>
        <View style={[styles.topRow, { paddingTop: insets.top + Spacing.two }]}>
          <DirectionPill facing={facing} />
          <FloatingButton label="Flip" onPress={flip} />
        </View>

        <Reticle decision={state.decision} />

        {state.decision.kind === 'unsure' && (
          // J and Z are drawn in the air and can never be committed from a
          // still frame. Without this they are simply unspellable.
          <Pressable
            accessibilityRole="button"
            onPress={() => session?.acceptUnsure()}
            style={({ pressed }) => [
              styles.acceptButton,
              { backgroundColor: theme.warning },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: theme.onBrand }}>
              Add {state.decision.label}
            </ThemedText>
          </Pressable>
        )}

        <View style={styles.bottomRow}>
          <FloatingButton label="Phrases" onPress={() => setPhrasesOpen(true)} />
          {state.text.length > 0 && (
            <>
              <FloatingButton label="Undo" onPress={() => session?.backspace()} />
              <FloatingButton label="Clear" onPress={() => session?.clear()} />
            </>
          )}
        </View>
      </Stage>

      {!running && (
        <StartPanel
          unavailable={unavailable}
          onStart={() => start(facing)}
          onDemo={startDemo}
        />
      )}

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
            <ThemedText type="smallBold" themeColor="textSecondary">
              Stop
            </ThemedText>
          </Pressable>
        </View>
      )}

      <PhraseSheet
        visible={phrasesOpen}
        onClose={() => setPhrasesOpen(false)}
        onSpeak={(phrase) => {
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
              'am',
            ),
          );
        }}
      />
    </View>
  );
}

/** The state before anything is running: what this app is, and how to begin. */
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
          backgroundColor: theme.background,
          borderColor: theme.border,
          paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
        },
      ]}>
      <ThemedText type="title">Point and translate</ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        Fingerspell a word and drop your hand. ESLT reads the letters, shows the
        word in Amharic and Afaan Oromo, and speaks it aloud. No buttons.
      </ThemedText>

      {unavailable !== null && (
        <View style={[styles.notice, { borderColor: theme.warning }]}>
          <ThemedText type="smallBold" themeColor="warning">
            Live camera is not in this build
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
            styles.primary,
            { backgroundColor: theme.brand },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold" style={{ color: theme.onBrand }}>
            Start camera
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onDemo}
          style={({ pressed }) => [
            styles.secondary,
            { borderColor: theme.border },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold">Watch a demo</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

function FloatingButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.floating,
        { backgroundColor: theme.scrim },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold" style={{ color: theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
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
    gap: Spacing.two,
  },
  bottomRow: {
    position: 'absolute',
    bottom: Spacing.three,
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    gap: Spacing.two,
  },
  floating: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    marginTop: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.twoHalf,
    borderRadius: Radius.pill,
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
  primary: {
    flex: 1,
    minHeight: 52,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: {
    minHeight: 52,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopRow: {
    alignItems: 'center',
    paddingVertical: Spacing.twoHalf,
  },
});
