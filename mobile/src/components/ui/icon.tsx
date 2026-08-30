import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * The icon set.
 *
 * One 24pt grid, one stroke language, round caps and joins throughout. The value of
 * an icon system is its consistency rather than any single drawing: mixing two
 * libraries, or dropping an emoji in where a glyph is missing, is visible instantly
 * even to someone who could not say what changed.
 */
export type IconName = keyof typeof PATHS;

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  /** Fill colour. These are stroked outlines, so it defaults to none. */
  fill?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
};

const PATHS = {
  /* Navigation */
  'chevron-right': ['M9 18l6-6-6-6'],
  'chevron-left': ['M15 18l-6-6 6-6'],
  'chevron-down': ['M6 9l6 6 6-6'],
  'chevron-up': ['M18 15l-6-6-6 6'],
  'arrow-right': ['M5 12h14M13 6l6 6-6 6'],
  'arrow-left': ['M19 12H5M11 18l-6-6 6-6'],
  x: ['M18 6L6 18M6 6l12 12'],
  check: ['M20 6L9 17l-5-5'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  more: [
    'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
    'M19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
    'M5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  ],

  /* Tabs and places */
  home: ['M3 10.2L12 3l9 7.2V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],
  hand: [
    'M18 11V6.5a1.5 1.5 0 0 0-3 0V11',
    'M15 11V4.5a1.5 1.5 0 0 0-3 0V11',
    'M12 11V5.5a1.5 1.5 0 0 0-3 0V14',
    'M18 8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.3-1.8l-3.6-3.7a1.6 1.6 0 0 1 2.3-2.3L9 15.2',
  ],
  book: [
    'M3 4.5h5.5A3.5 3.5 0 0 1 12 8v12a3 3 0 0 0-3-3H3z',
    'M21 4.5h-5.5A3.5 3.5 0 0 0 12 8v12a3 3 0 0 1 3-3h6z',
  ],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 1.8'],
  settings: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  ],

  /* Camera */
  camera: [
    'M3 8.5A2.5 2.5 0 0 1 5.5 6h1.9a1 1 0 0 0 .83-.45l.94-1.4A1 1 0 0 1 10 3.7h4a1 1 0 0 1 .83.45l.94 1.4A1 1 0 0 0 16.6 6h1.9A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z',
    'M12 16.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5z',
  ],
  'camera-flip': [
    'M20 10V7.5A2.5 2.5 0 0 0 17.5 5H9',
    'M4 14v2.5A2.5 2.5 0 0 0 6.5 19H15',
    'M11.5 2L8.5 5l3 3',
    'M12.5 22l3-3-3-3',
  ],
  'camera-off': [
    'M3 8.5A2.5 2.5 0 0 1 5.5 6H8',
    'M21 17.5v-9A2.5 2.5 0 0 0 18.5 6h-1.9a1 1 0 0 1-.83-.45l-.94-1.4A1 1 0 0 0 14 3.7h-4',
    'M3 3l18 18',
    'M9.9 9.95a3.75 3.75 0 0 0 5.2 5.2',
    'M3 12v5.5A2.5 2.5 0 0 0 5.5 20h13',
  ],
  sparkle: [
    'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z',
    'M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  ],

  /* Speech */
  'volume-2': [
    'M11 5.5L6.5 9.2H3v5.6h3.5L11 18.5z',
    'M15.6 8.7a4.6 4.6 0 0 1 0 6.6M18.6 5.7a8.8 8.8 0 0 1 0 12.6',
  ],
  'volume-off': ['M11 5.5L6.5 9.2H3v5.6h3.5L11 18.5z', 'M16 9.5l5 5M21 9.5l-5 5'],
  waveform: ['M4 10.5v3', 'M8 7.5v9', 'M12 4.5v15', 'M16 8.5v7', 'M20 10.5v3'],

  /* Actions */
  play: ['M7 4.8v14.4l12-7.2z'],
  pause: ['M9 5v14M15 5v14'],
  stop: ['M6.5 6.5h11v11h-11z'],
  undo: ['M9 14L4 9l5-5', 'M20 20v-6a5 5 0 0 0-5-5H4'],
  trash: [
    'M4 7h16',
    'M10 4h4a1 1 0 0 1 1 1v2H9V5a1 1 0 0 1 1-1z',
    'M6.5 7l.8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7',
  ],
  copy: [
    'M9.5 9.5h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z',
    'M5.5 15.5h-1a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  ],
  bookmark: ['M6 4.5h12a1 1 0 0 1 1 1V21l-7-4.5L5 21V5.5a1 1 0 0 1 1-1z'],
  share: ['M12 3v13', 'M8 7l4-4 4 4', 'M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3'],
  refresh: [
    'M20 5v6h-6',
    'M4 19v-6h6',
    'M19.5 11a8 8 0 0 0-14-3.3L4 9',
    'M4.5 13a8 8 0 0 0 14 3.3L20 15',
  ],
  message: ['M20 15.5a2.5 2.5 0 0 1-2.5 2.5H8l-4 3.5V5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5z'],

  /* Learn */
  target: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
    'M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  ],
  flame: [
    'M12 22a6.5 6.5 0 0 0 6.5-6.5c0-4.5-4-6-4-9.5 0 0-2.5 1.5-2.5 4.5 0-2-1-3.5-2.5-4.5 0 3-3.5 4.5-3.5 9.5A6.5 6.5 0 0 0 12 22z',
  ],
  star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z'],
  lock: [
    'M7 10.5V8a5 5 0 0 1 10 0v2.5',
    'M6 10.5h12a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8.5a1 1 0 0 1 1-1z',
  ],
  trophy: [
    'M8 4h8v5a4 4 0 0 1-8 0z',
    'M8 5.5H5.5A1.5 1.5 0 0 0 4 7c0 2 1.6 3.5 4 3.5',
    'M16 5.5h2.5A1.5 1.5 0 0 1 20 7c0 2-1.6 3.5-4 3.5',
    'M12 13v4',
    'M8.5 20.5h7',
  ],
  layers: ['M12 3l9 4.5-9 4.5-9-4.5z', 'M3 16.5L12 21l9-4.5', 'M3 12l9 4.5L21 12'],

  /* Status */
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16.5V11.5', 'M12 8h.01'],
  shield: ['M12 21.5s7.5-3.6 7.5-9.2V5.6L12 2.8 4.5 5.6v6.7c0 5.6 7.5 9.2 7.5 9.2z', 'M9 12l2 2 4-4'],
  globe: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M3.5 9h17M3.5 15h17',
    'M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z',
  ],
} as const;

export function Icon({
  name,
  size = 20,
  color = '#FFFFFF',
  fill = 'none',
  strokeWidth = 1.9,
  style,
}: IconProps) {
  // An unknown name draws the info glyph. A missing icon should read as a gap in the
  // design, not as a broken screen.
  const paths: readonly string[] = PATHS[name] ?? PATHS.info;

  return (
    <View style={[styles.box, { width: size, height: size }, style]}>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={fill}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round">
        {paths.map((d, i) => (
          <Path key={i} d={d} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
