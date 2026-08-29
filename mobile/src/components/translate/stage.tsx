import React, { type ReactNode, useRef } from 'react';
import { StyleSheet, View, Platform, Pressable } from 'react-native';
import { Camera, useCameraPermission, useCameraDevice } from 'react-native-vision-camera';

import { SkeletonOverlay } from '../vision/skeleton-overlay';
import { ThemedText } from '../themed-text';
import { Icon } from '../ui/icon';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GateDecision } from '@/vision/letter-gate';
import type { CameraFacing } from '@/vision/recognizer';

/**
 * The camera surface: everything else in Translate floats on top of it.
 * Supports both Web (MediaPipe video) and Native Android/iOS (react-native-vision-camera).
 */
export function Stage({
  live,
  placeholder,
  landmarks,
  facing = 'front',
  onCameraRef,
  children,
}: {
  live: boolean;
  placeholder: string;
  landmarks?: Array<{ x: number; y: number; z?: number }> | null;
  facing?: CameraFacing;
  onCameraRef?: (ref: React.RefObject<Camera>) => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const cameraRef = useRef<Camera>(null);
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice(facing === 'front' ? 'front' : 'back');

  const isNative = Platform.OS === 'android' || Platform.OS === 'ios';

  // Notify parent of camera ref for frame processor attachment
  React.useEffect(() => {
    onCameraRef?.(cameraRef);
  }, [onCameraRef]);

  return (
    <View style={[styles.stage, { backgroundColor: theme.backgroundElement }]}>
      {/* Native Hardware Camera View on Android / iOS using Vision Camera */}
      {isNative && live && hasPermission && device && (
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={live}
          photo={false}
          video={false}
          audio={false}
          frameProcessor={undefined}
        />
      )}

      {/* Permission Request Prompt on Native if not yet granted */}
      {isNative && !hasPermission && (
        <View style={styles.permissionPrompt}>
          <Icon name="camera" size={32} color={theme.brand} />
          <ThemedText type="smallBold" style={{ textAlign: 'center' }}>
            Camera Permission Required
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', maxWidth: 260 }}>
            HandSign recognizes signs from your camera. All processing happens on your phone.
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={requestPermission}
            style={({ pressed }) => [
              styles.grantBtn,
              { backgroundColor: theme.brand },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: '#080C14' }}>
              Enable Camera
            </ThemedText>
          </Pressable>
        </View>
      )}

      {/* Hand guide background frame when camera is live */}
      {live && (
        <View style={styles.guideContainer} pointerEvents="none">
          <View style={[styles.guideBox, { borderColor: `${theme.brand}44` }]}>
            <ThemedText type="label" themeColor="textTertiary" style={styles.guideText}>
              KEEP HAND CENTERED
            </ThemedText>
          </View>
        </View>
      )}

      {/* Real-time skeleton visualization */}
      {live && landmarks && (
        <SkeletonOverlay
          landmarks={landmarks}
          width={360}
          height={480}
        />
      )}

      {!live && (!isNative || hasPermission) && (
        <View style={styles.placeholder} pointerEvents="none">
          <View style={[styles.cameraOffIcon, { borderColor: theme.border, backgroundColor: theme.surfacePrimary }]}>
            <Icon name="camera" size={24} color={theme.textTertiary} strokeWidth={1.5} />
          </View>
          <ThemedText type="label" themeColor="textTertiary" style={styles.placeholderText}>
            {placeholder}
          </ThemedText>
        </View>
      )}
      {children}
    </View>
  );
}

/**
 * The centered reticle showing the letter being read, holding progress,
 * and recognition state.
 */
export function Reticle({ decision }: { decision: GateDecision }) {
  const theme = useTheme();

  if (decision.kind === 'idle') {
    return (
      <View style={styles.reticleArea}>
        <View style={[styles.tile, styles.tileIdle, { borderColor: theme.border }]}>
          <ThemedText type="label" themeColor="textTertiary" style={styles.idleHint}>
            POSITION HAND
          </ThemedText>
        </View>
      </View>
    );
  }

  const unsure = decision.kind === 'unsure';
  const accent = unsure
    ? theme.warning
    : decision.kind === 'commit'
      ? theme.brand
      : theme.live;

  const progress = decision.kind === 'holding' ? decision.progress : 1;

  return (
    <View style={styles.reticleArea}>
      <View
        style={[
          styles.tile,
          {
            borderColor: accent,
            backgroundColor: theme.surfacePrimary,
            borderStyle: unsure ? 'dotted' : 'solid',
            shadowColor: accent,
            shadowOpacity: 0.25,
            shadowRadius: 12,
          },
        ]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: accent, height: `${progress * 100}%`, opacity: unsure ? 0.16 : 0.26 },
          ]}
          pointerEvents="none"
        />
        <ThemedText style={[styles.letter, { color: accent }]}>
          {glyphFor(decision.label)}
        </ThemedText>
      </View>

      <View style={[styles.caption, { backgroundColor: theme.surfaceInteractive }]}>
        <ThemedText type="smallBold" style={{ color: accent }}>
          {captionFor(decision)}
        </ThemedText>
      </View>
    </View>
  );
}

function glyphFor(label: string): string {
  if (label === 'space') return 'SPACE';
  if (label === 'del') return 'DEL';
  return label;
}

function captionFor(decision: GateDecision): string {
  switch (decision.kind) {
    case 'commit':
      return 'Committed';
    case 'holding':
      return 'Hold steady…';
    case 'unsure':
      return decision.reason === 'motion' ? 'Motion sign — tap to add' : 'Low confidence — tap to add';
    default:
      return '';
  }
}

export function DirectionPill({ facing }: { facing: CameraFacing }) {
  const theme = useTheme();

  return (
    <View style={[styles.pill, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
      <View style={[styles.dot, { backgroundColor: theme.live }]} />
      <ThemedText type="smallBold" style={{ color: theme.text }}>
        {facing === 'front' ? 'Front (Self)' : 'Rear (Bystander)'}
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
    position: 'relative',
  },
  permissionPrompt: {
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    zIndex: 20,
  },
  grantBtn: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 4,
    borderRadius: Radius.pill,
  },
  guideContainer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideBox: {
    width: 260,
    height: 320,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: Radius.xl,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: Spacing.three,
    opacity: 0.6,
  },
  guideText: {
    letterSpacing: 1.5,
  },
  placeholder: {
    position: 'absolute',
    top: Spacing.five,
    alignItems: 'center',
    gap: Spacing.two,
  },
  cameraOffIcon: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    textAlign: 'center',
    maxWidth: 260,
    letterSpacing: 1,
  },
  reticleArea: {
    alignItems: 'center',
    gap: Spacing.twoHalf,
    zIndex: 10,
  },
  tile: {
    width: 140,
    height: 140,
    borderRadius: Radius.xl,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileIdle: {
    borderStyle: 'dashed',
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  idleHint: {
    textAlign: 'center',
    letterSpacing: 1.2,
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  letter: {
    fontSize: 54,
    lineHeight: 64,
    fontWeight: '800',
  },
  caption: {
    paddingHorizontal: Spacing.three,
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
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.75,
  },
});
