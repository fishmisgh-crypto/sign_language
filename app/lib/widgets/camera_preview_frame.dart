library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';

class CameraPreviewFrame extends StatelessWidget {
  const CameraPreviewFrame({
    super.key,
    required this.mirrored,
    this.preview,
    this.overlay,
    this.borderRadius,
  });

  final bool mirrored;

  final Widget? preview;

  final Widget? overlay;

  final BorderRadius? borderRadius;

  @override
  Widget build(BuildContext context) {
    final surface = preview ?? const _PreviewPlaceholder();
    final mirroredSurface = mirrored
        ? Transform(
            alignment: Alignment.center,
            transform: Matrix4.identity()..scaleByDouble(-1.0, 1.0, 1.0, 1.0),
            child: surface,
          )
        : surface;

    final stack = Stack(
      fit: StackFit.expand,
      children: <Widget>[
        mirroredSurface,
        ?overlay,
      ],
    );

    if (borderRadius == null) return stack;
    return ClipRRect(borderRadius: borderRadius!, child: stack);
  }
}

class _PreviewPlaceholder extends StatelessWidget {
  const _PreviewPlaceholder();

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.bgSurface,
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            const Icon(
              Icons.videocam_outlined,
              size: 32,
              color: AppColors.contentMuted,
            ),
            const SizedBox(height: Spacing.xs),
            Text('Camera preview', style: AppText.caption),
          ],
        ),
      ),
    );
  }
}
