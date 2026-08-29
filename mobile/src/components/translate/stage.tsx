import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '../themed-text';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GateDecision } from '@/vision/letter-gate';
import type { CameraFacing } from '@/vision/recognizer';

/**
 * The camera surface: everything else in Translate floats on top of it.
 *
 * There is no preview until the native build, so this paints an explicit
 * placeholder rather than a black rectangle — a black rectangle is exactly what
 * a broken camera looks like, and the difference matters when someone is
 * deciding whether the app is working.
 */
export function Stage({
  live,
  placeholder,
  children,
}: {
  live: boolean;
  placeholder: string;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.stage, { backgroundColor: theme.backgroundElement }]}>
      {!live && (
        <View style={styles.placeholder} pointerEvents="none">
          <ThemedText type="label" themeColor="textSecondary">
            {placeholder}
          </ThemedText>
        </View>
      )}
      {children}
    </View>
  );
}

/**
 * The one thing the signer looks at: which letter is being read, and how close
 * it is to being accepted.
 *
 * The tile fills from the bottom as the letter is held. That fill is the whole
 * feedback loop — it teaches the rhythm of the gate without a word of
 * instruction, and it is the reason nobody needs to press anything.
 */
export function Reticle({ decision }: { decision: GateDecision }) {
  const theme = useTheme();

  if (decision.kind === 'idle') {
    return (
      <View style={styles.reticleArea}>
        <View style={[styles.tile, styles.tileIdle, { borderColor: theme.border }]}>
          <ThemedText type="label" themeColor="textSecondary" style={styles.idleHint}>
            Show a hand
          </ThemedText>
        </View>
      </View>
    );
  }

  const unsure = decision.kind === 'unsure';
  const accent = unsure
    ? theme.warning
    : decision.kind === 'commit'
      ? theme.success
      : theme.live;

  const progress = decision.kind === 'holding' ? decision.progress : 1;

  return (
    <View style={styles.reticleArea}>
      <View
        style={[
          styles.tile,
          {
            borderColor: accent,
            backgroundColor: theme.background,
            // Dotted is the app's single, consistent signal for "shown, not
            // accepted". It is used nowhere else.
            borderStyle: unsure ? 'dotted' : 'solid',
          },
        ]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: accent, height: `${progress * 100}%`, opacity: unsure ? 0.14 : 0.22 },
          ]}
          pointerEvents="none"
        />
        <ThemedText style={[styles.letter, { color: accent }]}>
          {glyphFor(decision.label)}
        </ThemedText>
      </View>

      <View style={[styles.caption, { backgroundColor: theme.scrim }]}>
        <ThemedText type="smallBold" style={{ color: accent }}>
          {captionFor(decision)}
        </ThemedText>
      </View>
    </View>
  );
}

/** `del` and `space` are actions, not letters, and must not read as words. */
function glyphFor(label: string): string {
  if (label === 'space') return '␣';
  if (label === 'del') return '⌫';
  return label;
}

function captionFor(decision: GateDecision): string {
  switch (decision.kind) {
    case 'commit':
      return 'Added';
    case 'holding':
      return 'Hold';
    case 'unsure':
      return decision.reason === 'motion' ? 'Drawn in the air — tap to add' : 'Not sure — tap to add';
    default:
      return '';
  }
}

/**
 * Which way the phone is looking, said in terms of who is signing rather than
 * which lens is on. "Back camera" means nothing mid-conversation; "Reading
 * them" does.
 */
export function DirectionPill({ facing }: { facing: CameraFacing }) {
  const theme = useTheme();

  return (
    <View style={[styles.pill, { backgroundColor: theme.scrim }]}>
      <View style={[styles.dot, { backgroundColor: theme.live }]} />
      <ThemedText type="smallBold" style={{ color: theme.text }}>
        {facing === 'front' ? 'You are signing' : 'Reading their signs'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    position: 'absolute',
    top: Spacing.four,
    alignSelf: 'center',
  },
  reticleArea: {
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  tile: {
    width: 132,
    height: 132,
    borderRadius: Radius.xl,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileIdle: {
    borderStyle: 'dashed',
    borderWidth: 2,
    backgroundColor: 'transparent',
  },
  idleHint: {
    textAlign: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  letter: {
    fontSize: 72,
    lineHeight: 84,
    fontWeight: '800',
  },
  caption: {
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
});
