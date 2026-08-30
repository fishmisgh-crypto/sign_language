import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '../themed-text';

import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GateDecision } from '@/vision/letter-gate';

/**
 * What the camera is reading, right now.
 *
 * Deliberately not centred on the video. The person is watching their own hand, so
 * this sits at the edge where it can be caught in peripheral vision and looked at
 * directly without anything having to move.
 *
 * The ring fills while a shape is being held. It exists so that a deliberate pause
 * reads as *deciding* rather than as *not working* — which is the whole difference
 * between someone holding still for another half-second and someone concluding the
 * app is broken.
 */

const SIZE = 60;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ReadingDial({ decision }: { decision: GateDecision }) {
  const theme = useTheme();

  const accent =
    decision.kind === 'commit'
      ? theme.success
      : decision.kind === 'unsure'
        ? theme.warning
        : decision.kind === 'holding'
          ? theme.tint
          : theme.textTertiary;

  const progress =
    decision.kind === 'holding' ? decision.progress : decision.kind === 'commit' ? 1 : 0;

  const glyph = decision.kind === 'idle' ? '' : glyphFor(decision.label);

  return (
    <View style={styles.wrap}>
      <View style={styles.dial}>
        <Svg width={SIZE} height={SIZE}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={theme.surfaceRaised}
            strokeWidth={STROKE}
            fill="none"
          />
          {progress > 0 ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={accent}
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
              // Sweep from twelve o'clock, not three.
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ) : null}
        </Svg>

        <View style={styles.glyphLayer} pointerEvents="none">
          {glyph.length === 0 ? (
            <View style={[styles.restDot, { backgroundColor: theme.surfaceActive }]} />
          ) : (
            <ThemedText
              type={glyph.length > 1 ? 'title3' : 'title1'}
              style={{ color: accent }}
              numberOfLines={1}>
              {glyph}
            </ThemedText>
          )}
        </View>
      </View>

      <ThemedText type="caption2" style={{ color: accent }} numberOfLines={1}>
        {captionFor(decision)}
      </ThemedText>
    </View>
  );
}

/** Space and delete are readings like any other, but they are not letters. */
function glyphFor(label: string): string {
  if (label === 'space') return '␣';
  if (label === 'del') return '⌫';
  return label;
}

function captionFor(decision: GateDecision): string {
  switch (decision.kind) {
    case 'commit':
      return 'ADDED';
    case 'holding':
      return 'HOLD';
    case 'unsure':
      return 'TAP TO ADD';
    default:
      return 'READY';
  }
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: Space.xs,
    width: SIZE,
  },
  dial: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
