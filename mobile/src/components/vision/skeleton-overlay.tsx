import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

type Landmark = { x: number; y: number; z?: number };

/**
 * The 21 hand landmarks, drawn over the camera.
 *
 * This is the app's most important honesty signal, not decoration. When the
 * skeleton sits on the user's fingers, the pipeline is demonstrably working;
 * when it drifts, mirrors, or freezes, the user can see exactly what the model
 * is seeing. Every coordinate bug in this pipeline — rotation, mirroring, stride
 * padding — shows up here first and nowhere else.
 *
 * Drawn with `react-native-svg`. The previous version used DOM `<svg>`/`<circle>`
 * elements, which do not exist in React Native, so it rendered nothing on device.
 */

/** MediaPipe hand bone pairs [from, to]. */
const BONES: ReadonlyArray<readonly [number, number]> = [
  // Palm
  [0, 1], [1, 5], [5, 9], [9, 13], [13, 17], [17, 0],
  // Thumb
  [1, 2], [2, 3], [3, 4],
  // Index
  [5, 6], [6, 7], [7, 8],
  // Middle
  [9, 10], [10, 11], [11, 12],
  // Ring
  [13, 14], [14, 15], [15, 16],
  // Pinky
  [17, 18], [18, 19], [19, 20],
];

const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

export function SkeletonOverlay({
  landmarks,
  width,
  height,
  accent,
}: {
  landmarks: Landmark[] | null;
  /** Measured, not assumed — the camera surface is whatever the layout gives it. */
  width: number;
  height: number;
  /** Tint, so the skeleton carries recognition state as well as position. */
  accent?: string;
}) {
  const theme = useTheme();

  if (landmarks === null || landmarks.length < 21) return null;
  if (width <= 0 || height <= 0) return null;

  const stroke = accent ?? theme.live;
  const points = landmarks.map((lm) => ({ x: lm.x * width, y: lm.y * height }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Glow pass: wide and faint, so the skeleton stays legible against a
            bright palm or a blown-out window behind the signer. */}
        {BONES.map(([from, to], i) => (
          <Line
            key={`glow-${i}`}
            x1={points[from].x}
            y1={points[from].y}
            x2={points[to].x}
            y2={points[to].y}
            stroke={stroke}
            strokeOpacity={0.18}
            strokeWidth={7}
            strokeLinecap="round"
          />
        ))}

        {BONES.map(([from, to], i) => (
          <Line
            key={`bone-${i}`}
            x1={points[from].x}
            y1={points[from].y}
            x2={points[to].x}
            y2={points[to].y}
            stroke={stroke}
            strokeOpacity={0.85}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}

        {points.map((pt, i) => (
          <Circle
            key={`joint-${i}`}
            cx={pt.x}
            cy={pt.y}
            r={FINGERTIPS.has(i) ? 4.5 : 2.5}
            fill={FINGERTIPS.has(i) ? stroke : stroke}
            fillOpacity={FINGERTIPS.has(i) ? 1 : 0.75}
          />
        ))}

        {/* The wrist is the origin every feature is measured from, so it reads
            as the anchor rather than as one more joint. */}
        <Circle
          cx={points[0].x}
          cy={points[0].y}
          r={6}
          fill="none"
          stroke={stroke}
          strokeWidth={2}
        />
      </Svg>
    </View>
  );
}
