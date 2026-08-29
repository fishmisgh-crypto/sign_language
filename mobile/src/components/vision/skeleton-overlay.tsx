import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Landmark = { x: number; y: number; z?: number };

type SkeletonOverlayProps = {
  landmarks: Landmark[] | null;
  width: number;
  height: number;
};

/**
 * Hand landmark skeleton renderer.
 *
 * Renders a clean, intentional visualisation of the 21 MediaPipe hand
 * landmarks and their 20 connecting bones. This is a computer-vision
 * product UI element, not a debug overlay.
 *
 * Design goals:
 * - Bones: thin, semi-transparent lines with a subtle glow
 * - Joints: small filled circles, fingertip joints slightly larger
 * - Colour: live-teal theme color for immediate recognition state feedback
 */

/** MediaPipe hand bone pairs [from, to] */
const BONES: Array<[number, number]> = [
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

/** Fingertip indices — rendered slightly larger */
const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

export function SkeletonOverlay({ landmarks, width, height }: SkeletonOverlayProps) {
  const theme = useTheme();

  if (!landmarks || landmarks.length < 21) return null;

  const pts = landmarks.map((lm) => ({
    x: lm.x * width,
    y: lm.y * height,
  }));

  const boneColor = `${theme.live}BB`;
  const jointColor = theme.live;
  const tipColor = theme.brand;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]} pointerEvents="none">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible' }}>
        {/* Glow layer — wider, very transparent */}
        {BONES.map(([from, to], i) => {
          const a = pts[from];
          const b = pts[to];
          if (!a || !b) return null;
          return (
            <line
              key={`glow-${i}`}
              x1={a.x} y1={a.y}
              x2={b.x} y2={b.y}
              stroke={`${theme.live}33`}
              strokeWidth={6}
              strokeLinecap="round"
            />
          );
        })}

        {/* Bone layer */}
        {BONES.map(([from, to], i) => {
          const a = pts[from];
          const b = pts[to];
          if (!a || !b) return null;
          return (
            <line
              key={`bone-${i}`}
              x1={a.x} y1={a.y}
              x2={b.x} y2={b.y}
              stroke={boneColor}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          );
        })}

        {/* Joint layer */}
        {pts.map((pt, i) => {
          const isTip = FINGERTIPS.has(i);
          const r = isTip ? 5 : 3;
          const fill = isTip ? tipColor : jointColor;
          return (
            <circle
              key={`joint-${i}`}
              cx={pt.x}
              cy={pt.y}
              r={r}
              fill={fill}
              opacity={isTip ? 1 : 0.85}
            />
          );
        })}

        {/* Wrist center dot */}
        {pts[0] && (
          <circle
            cx={pts[0].x}
            cy={pts[0].y}
            r={3.5}
            fill={theme.live}
          />
        )}
      </svg>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    pointerEvents: 'none',
  },
});
