library;

import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../design/tokens.dart';

enum ScrimWeight {

  display,

  chrome,

  opaque,
}

class ScrimBox extends StatelessWidget {
  const ScrimBox({
    super.key,
    required this.child,
    this.weight = ScrimWeight.chrome,
    this.padding = const EdgeInsets.all(Spacing.md),
    this.borderRadius = Radii.mdAll,
    this.width,
  });

  final Widget child;
  final ScrimWeight weight;
  final EdgeInsetsGeometry padding;
  final BorderRadius borderRadius;
  final double? width;

  static Color colorFor(ScrimWeight weight) => switch (weight) {
    ScrimWeight.display => Scrims.display,
    ScrimWeight.chrome => Scrims.chrome,
    ScrimWeight.opaque => AppColors.bgSurface,
  };

  @override
  Widget build(BuildContext context) {
    final panel = Container(
      width: width,
      padding: padding,
      decoration: BoxDecoration(
        color: colorFor(weight),
        borderRadius: borderRadius,
        border: Border.all(color: Glass.border),
      ),
      child: child,
    );

    if (weight == ScrimWeight.opaque) {
      return ClipRRect(borderRadius: borderRadius, child: panel);
    }

    return ClipRRect(
      borderRadius: borderRadius,
      child: BackdropFilter(
        filter: ui.ImageFilter.blur(
          sigmaX: Scrims.cameraBlurSigma,
          sigmaY: Scrims.cameraBlurSigma,
        ),
        child: panel,
      ),
    );
  }
}
