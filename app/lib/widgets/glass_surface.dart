library;

import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../design/tokens.dart';

class GlassSurface extends StatelessWidget {
  const GlassSurface({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(Spacing.lg),
    this.borderRadius = Radii.lgAll,
    this.raised = false,
    this.active = false,
    this.blurSigma = Glass.blurSigma,
    this.width,
    this.height,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final BorderRadius borderRadius;

  final bool raised;

  final bool active;

  final double blurSigma;
  final double? width;
  final double? height;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: borderRadius,
      child: BackdropFilter(
        filter: ui.ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
        child: Container(
          width: width,
          height: height,
          padding: padding,
          decoration: BoxDecoration(
            color: raised ? Glass.raised : Glass.surface,
            borderRadius: borderRadius,
            border: Border.all(
              color: active ? Glass.borderActive : Glass.border,
            ),
          ),
          child: child,
        ),
      ),
    );
  }
}

class AmbientBackdrop extends StatelessWidget {
  const AmbientBackdrop({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(color: AppColors.bgBase),
      child: Stack(
        children: <Widget>[
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(-0.7, -0.9),
                  radius: 1.2,
                  colors: <Color>[
                    AppColors.accentLive.withValues(
                      alpha: Glass.ambientWashAlpha,
                    ),
                    AppColors.accentLive.withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(0.9, 0.8),
                  radius: 1.1,
                  colors: <Color>[
                    AppColors.accentLive.withValues(
                      alpha: Glass.ambientWashAlpha * 0.75,
                    ),
                    AppColors.accentLive.withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Positioned.fill(child: child),
        ],
      ),
    );
  }
}
