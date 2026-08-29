import { StyleSheet, View, type ViewStyle } from 'react-native';

export type IconName =
  | 'home'
  | 'hand'
  | 'camera'
  | 'camera-flip'
  | 'book-open'
  | 'clock'
  | 'settings'
  | 'volume-2'
  | 'volume-x'
  | 'copy'
  | 'trash'
  | 'search'
  | 'check'
  | 'x'
  | 'arrow-right'
  | 'target'
  | 'shield-check'
  | 'info'
  | 'refresh-cw'
  | 'undo'
  | 'bookmark'
  | 'play'
  | 'square'
  | 'message-square'
  | 'sparkles'
  | 'chevron-right';

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: ViewStyle;
};

// SVG Path definitions for 24x24 viewBox
const ICON_PATHS: Record<IconName, string[]> = {
  home: [
    'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    'M9 22V12h6v10',
  ],
  hand: [
    'M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0',
    'M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2',
    'M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8',
    'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15',
  ],
  camera: [
    'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z',
    'M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  ],
  'camera-flip': [
    'M20 10V7a2 2 0 0 0-2-2H8',
    'M4 14v3a2 2 0 0 0 2 2h10',
    'M11 2L8 5l3 3',
    'M13 22l3-3-3-3',
  ],
  'book-open': [
    'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z',
    'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z',
  ],
  clock: [
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    'M12 6v6l4 2',
  ],
  settings: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z',
  ],
  'volume-2': [
    'M11 5L6 9H2v6h4l5 4V5z',
    'M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07',
  ],
  'volume-x': [
    'M11 5L6 9H2v6h4l5 4V5z',
    'M23 9l-6 6M17 9l6 6',
  ],
  copy: [
    'M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z',
    'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  ],
  trash: [
    'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
    'M10 11v6M14 11v6',
  ],
  search: [
    'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
    'M21 21l-4.35-4.35',
  ],
  check: ['M20 6L9 17l-5-5'],
  x: ['M18 6L6 18M6 6l12 12'],
  'arrow-right': ['M5 12h14M12 5l7 7-7 7'],
  target: [
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z',
    'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  ],
  'shield-check': [
    'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    'M9 12l2 2 4-4',
  ],
  info: [
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    'M12 16v-4',
    'M12 8h.01',
  ],
  'refresh-cw': [
    'M23 4v6h-6',
    'M1 20v-6h6',
    'M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  ],
  undo: [
    'M3 7v6h6',
    'M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13',
  ],
  bookmark: ['M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'],
  play: ['M5 3l14 9-14 9V3z'],
  square: ['M3 3h18v18H3z'],
  'message-square': [
    'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  ],
  sparkles: [
    'M12 3v4M12 17v4M3 12h4M17 12h4',
    'M18.36 5.64l-2.83 2.83M8.46 15.54l-2.83 2.83M5.64 5.64l2.83 2.83M15.54 15.54l2.83 2.83',
  ],
  'chevron-right': ['M9 18l6-6-6-6'],
};

export function Icon({
  name,
  size = 20,
  color = '#FFFFFF',
  strokeWidth = 2,
  style,
}: IconProps) {
  const paths = ICON_PATHS[name] || ICON_PATHS.info;

  // On Web: render crisp inline SVG
  if (typeof document !== 'undefined') {
    return (
      <View style={[styles.container, { width: size, height: size }, style]}>
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ display: 'block', overflow: 'visible' }}>
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </svg>
      </View>
    );
  }

  // Fallback for native view containment
  return (
    <View style={[styles.container, { width: size, height: size }, style]} />
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    display: 'flex',
  },
});
