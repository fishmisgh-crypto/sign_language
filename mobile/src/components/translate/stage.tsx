import { useCallback, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { SkeletonOverlay } from '../vision/skeleton-overlay';
import { ThemedText } from '../themed-text';
import { Button } from '../ui/button';
import { Icon } from '../ui/icon';

import { Radius, Space } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import type { GateDecision } from '@/vision/letter-gate';
import type { CameraFacing } from '@/vision/recognizer';

/**
 * The camera surface. Everything else on the screen floats over it.
 *
 * THE CENTRE STAYS EMPTY. The person is looking at a hand, not at the phone, and
 * anything drawn in the middle of the frame covers the exact thing the app is asking
 * them to aim. The frame is four corner brackets that take their colour from what the
 * reader is doing, so state arrives in peripheral vision without a single word.
 */

export type StageState = 'off' | 'starting' | 'live' | 'demo';

export function Stage({
  state,
  facing,
  landmarks,
  decision,
  frameProcessor,
  children,
}: {
  state: StageState;
  facing: CameraFacing;
  landmarks?: Array<{ x: number; y: number; z?: number }> | null;
  decision?: GateDecision;
  frameProcessor?: unknown;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);

  const live = state === 'live';

  const bracket =
    decision?.kind === 'commit'
      ? theme.success
      : decision?.kind === 'holding'
        ? theme.tint
        : decision?.kind === 'unsure'
          ? theme.warning
          : 'rgba(255,255,255,0.22)';

  return (
    <View style={[styles.stage, { backgroundColor: theme.background }]} onLayout={onLayout}>
      {live ? <CameraSurface facing={facing} frameProcessor={frameProcessor} /> : null}

      {live ? (
        <>
          <CornerFrame color={bracket} />
          <SkeletonOverlay
            landmarks={landmarks ?? null}
            width={size.width}
            height={size.height}
            accent={bracket}
          />
        </>
      ) : null}

      {state === 'demo' ? <Placeholder icon="play" caption="Demo" tone={theme.warning} /> : null}
      {state === 'starting' ? (
        <Placeholder icon="sparkle" caption="Opening the camera" tone={theme.tint} />
      ) : null}
      {state === 'off' ? (
        <Placeholder icon="camera-off" caption="Camera off" tone={theme.textTertiary} />
      ) : null}

      {children}
    </View>
  );
}

/**
 * VisionCamera, resolved once at module load.
 *
 * Deliberately not per render. Writing `visionCamera?.useCameraDevice(...)` makes a
 * hook call conditional on something React cannot see, and React counts hooks — the
 * first render where the module resolved differently throws.
 */
const VisionCamera: typeof import('react-native-vision-camera') | null = (() => {
  if (Platform.OS === 'web') return null;
  try {
    return require('react-native-vision-camera');
  } catch {
    return null;
  }
})();

function CameraSurface({
  facing,
  frameProcessor,
}: {
  facing: CameraFacing;
  frameProcessor?: unknown;
}) {
  if (Platform.OS === 'web') return <WebCameraSurface facing={facing} />;
  if (VisionCamera === null) return null;
  return <NativeCameraSurface facing={facing} frameProcessor={frameProcessor} />;
}

function NativeCameraSurface({
  facing,
  frameProcessor,
}: {
  facing: CameraFacing;
  frameProcessor?: unknown;
}) {
  const { Camera, useCameraDevice, useCameraFormat } =
    VisionCamera as NonNullable<typeof VisionCamera>;

  const device = useCameraDevice(facing === 'front' ? 'front' : 'back');

  // Cap the analysed stream at 720p. Reading a full-resolution frame costs more than
  // the gap between frames, and when the reader falls behind, the camera exhausts its
  // image buffer and drops everything. A hand fills far more than enough of 720p.
  const format = useCameraFormat(device, [
    { videoResolution: { width: 1280, height: 720 } },
    { fps: 30 },
  ]);

  if (device === undefined) {
    return (
      <View style={styles.centre}>
        <ThemedText type="subhead" color="textSecondary">
          No {facing} camera on this device.
        </ThemedText>
      </View>
    );
  }

  return (
    <Camera
      style={StyleSheet.absoluteFill}
      device={device}
      isActive
      format={format}
      // RGBA out, because the reader builds its bitmap from the first plane. On the
      // default format it would be handed a luminance plane and track nothing.
      pixelFormat="rgb"
      frameProcessor={frameProcessor as never}
      // The front preview is mirrored, because that is what a self view means. The
      // analysed buffer is untouched; the chirality rule reconciles the two.
      isMirrored={facing === 'front'}
    />
  );
}

function WebCameraSurface({ facing }: { facing: CameraFacing }) {
  const React = require('react') as typeof import('react');
  const { PREVIEW_ELEMENT_ID } =
    require('@/vision/mediapipe-web-recognizer') as typeof import('@/vision/mediapipe-web-recognizer');

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {React.createElement('video', {
        id: PREVIEW_ELEMENT_ID,
        autoPlay: true,
        playsInline: true,
        muted: true,
        style: {
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: facing === 'front' ? 'scaleX(-1)' : 'none',
        },
      })}
    </View>
  );
}

/** Four corner brackets: the working area marked without being covered. */
function CornerFrame({ color }: { color: string }) {
  return (
    <View style={styles.frameWrap} pointerEvents="none">
      <View style={styles.frame}>
        <View style={[styles.corner, styles.tl, { borderColor: color }]} />
        <View style={[styles.corner, styles.tr, { borderColor: color }]} />
        <View style={[styles.corner, styles.bl, { borderColor: color }]} />
        <View style={[styles.corner, styles.br, { borderColor: color }]} />
      </View>
    </View>
  );
}

/**
 * What the stage shows with no video behind it.
 *
 * Drawn with the same care as the live state. This is what somebody sees first, and
 * an empty rectangle reads as a fault rather than as a camera waiting to be switched
 * on.
 */
function Placeholder({
  icon,
  caption,
  tone,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  caption: string;
  tone: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.centre} pointerEvents="none">
      <View style={[styles.badge, { borderColor: tone, backgroundColor: theme.surface }]}>
        <Icon name={icon} size={24} color={tone} strokeWidth={1.7} />
      </View>
      <ThemedText type="footnote" style={{ color: tone }}>
        {caption}
      </ThemedText>
    </View>
  );
}

/**
 * The camera permission screen.
 *
 * A screen rather than an overlay, because a refusal needs somewhere to go: asking
 * again after a denial does nothing at all, and a button that does nothing twice is
 * worse than no button.
 */
export function PermissionGate({
  status,
  onRequest,
  onOpenSettings,
}: {
  status: 'undetermined' | 'denied';
  onRequest: () => void;
  onOpenSettings: () => void;
}) {
  const theme = useTheme();
  const { margin, top, bottom } = useLayout();
  const denied = status === 'denied';

  return (
    <View
      style={[
        styles.permission,
        {
          backgroundColor: theme.background,
          paddingHorizontal: margin,
          paddingTop: top,
          paddingBottom: bottom,
        },
      ]}>
      <View style={[styles.permissionGlyph, { backgroundColor: theme.tintQuiet }]}>
        <Icon name="camera" size={30} color={theme.tint} strokeWidth={1.8} />
      </View>
      <View style={styles.permissionText}>
        <ThemedText type="title2" style={styles.centreText}>
          {denied ? 'Camera access is off' : 'ESLT needs your camera'}
        </ThemedText>
        <ThemedText type="callout" color="textSecondary" style={styles.centreText}>
          {denied
            ? 'Turn the camera back on for ESLT in your phone settings.'
            : 'The camera is how ESLT reads signing. Nothing it sees leaves your phone.'}
        </ThemedText>
      </View>
      <Button
        label={denied ? 'Open settings' : 'Allow camera'}
        size="large"
        onPress={denied ? onOpenSettings : onRequest}
        style={styles.permissionButton}
      />
    </View>
  );
}

const BRACKET = 30;
const BRACKET_WIDTH = 2.5;

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    overflow: 'hidden',
  },
  centre: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.md,
  },
  badge: {
    width: 62,
    height: 62,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '72%',
    aspectRatio: 0.84,
    maxHeight: '70%',
  },
  corner: {
    position: 'absolute',
    width: BRACKET,
    height: BRACKET,
  },
  tl: {
    top: 0,
    left: 0,
    borderTopWidth: BRACKET_WIDTH,
    borderLeftWidth: BRACKET_WIDTH,
    borderTopLeftRadius: Radius.card,
  },
  tr: {
    top: 0,
    right: 0,
    borderTopWidth: BRACKET_WIDTH,
    borderRightWidth: BRACKET_WIDTH,
    borderTopRightRadius: Radius.card,
  },
  bl: {
    bottom: 0,
    left: 0,
    borderBottomWidth: BRACKET_WIDTH,
    borderLeftWidth: BRACKET_WIDTH,
    borderBottomLeftRadius: Radius.card,
  },
  br: {
    bottom: 0,
    right: 0,
    borderBottomWidth: BRACKET_WIDTH,
    borderRightWidth: BRACKET_WIDTH,
    borderBottomRightRadius: Radius.card,
  },
  permission: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.xl,
  },
  permissionGlyph: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionText: {
    gap: Space.sm,
    maxWidth: 320,
  },
  centreText: {
    textAlign: 'center',
  },
  permissionButton: {
    alignSelf: 'stretch',
    maxWidth: 320,
  },
});
