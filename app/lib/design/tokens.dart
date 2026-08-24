library;

import 'package:flutter/widgets.dart';

abstract final class Spacing {

  static const double none = 0;

  static const double xxs = 4;

  static const double xs = 8;

  static const double sm = 12;

  static const double md = 16;

  static const double lg = 20;

  static const double xl = 24;

  static const double xxl = 32;

  static const double huge = 48;

  static const double giant = 64;

  static const double screenGutter = md;

  static const double bystanderGutter = xl;

  static const double minTouchTarget = 48;
}

abstract final class AppColors {

  static const Color bgBase = Color(0xFF0B0D0F);

  static const Color bgSurface = Color(0xFF171A1F);

  static const Color contentPrimary = Color(0xFFF4F6F8);

  static const Color contentSecondary = Color(0xFFCACCCE);

  static const Color contentTertiary = Color(0xFFAEB0B2);

  static const Color contentMuted = Color(0xFF97999B);

  static const Color contentDisabled = Color(0xFF747678);

  static const Color borderHairline = Color(0xFF27292B);

  static const Color borderSubtle = Color(0xFF1E2022);

  static const Color accentLive = Color(0xFF5AA9FF);

  static const Color stateUncertain = Color(0xFFFFB84D);

  static const Color stateError = Color(0xFFFF6B5A);

  static const Color onFilled = bgBase;

  static const double lowConfidenceOpacity = 0.70;
}

abstract final class Scrims {

  static const double displayOpacity = 0.85;

  static const double chromeOpacity = 0.80;

  static const Color display = Color(0xD90B0D0F);

  static const Color chrome = Color(0xCC0B0D0F);

  static const double cameraBlurSigma = 12;
}

abstract final class Glass {

  static const double surfaceAlpha = 0.06;

  static const double raisedAlpha = 0.10;

  static const double borderAlpha = 0.14;

  static const double borderActiveAlpha = 0.22;

  static const double blurSigma = 18;

  static const double ambientWashAlpha = 0.08;

  static const bool bystanderIsOpaque = true;

  static Color fill(double alpha) => const Color(0xFFFFFFFF).withValues(
    alpha: alpha,
  );

  static Color get surface => fill(surfaceAlpha);

  static Color get raised => fill(raisedAlpha);

  static Color get border => fill(borderAlpha);

  static Color get borderActive => fill(borderActiveAlpha);
}

abstract final class Radii {

  static const double xs = 4;

  static const double sm = 8;

  static const double md = 12;

  static const double lg = 16;

  static const double pill = 999;

  static const BorderRadius xsAll = BorderRadius.all(Radius.circular(xs));
  static const BorderRadius smAll = BorderRadius.all(Radius.circular(sm));
  static const BorderRadius mdAll = BorderRadius.all(Radius.circular(md));
  static const BorderRadius lgAll = BorderRadius.all(Radius.circular(lg));
  static const BorderRadius pillAll = BorderRadius.all(Radius.circular(pill));
}

abstract final class Elevation {

  static const BoxDecoration level1 = BoxDecoration(
    color: AppColors.bgSurface,
    borderRadius: Radii.lgAll,
    border: Border.fromBorderSide(BorderSide(color: AppColors.borderHairline)),
  );

  static const List<BoxShadow> shadow2 = <BoxShadow>[
    BoxShadow(color: Color(0x66000000), blurRadius: 12, offset: Offset(0, 4)),
  ];

  static const List<BoxShadow> shadow3 = <BoxShadow>[
    BoxShadow(color: Color(0x8C000000), blurRadius: 24, offset: Offset(0, 8)),
  ];
}

abstract final class Motion {

  static const Cubic standard = Cubic(0.2, 0, 0, 1);

  static const Cubic enter = Cubic(0.05, 0.7, 0.1, 1);

  static const Cubic exit = Cubic(0.3, 0, 0.8, 0.15);

  static const Cubic linear = Cubic(0, 0, 1, 1);

  static const Duration instant = Duration(milliseconds: 100);

  static const Duration fast = Duration(milliseconds: 150);

  static const Duration result = Duration(milliseconds: 220);

  static const Duration resultReplace = Duration(milliseconds: 180);

  static const Duration normal = Duration(milliseconds: 300);

  static const Duration slow = Duration(milliseconds: 400);

  static const Duration pulse = Duration(milliseconds: 1600);

  static const Duration reducedFadeCap = Duration(milliseconds: 100);

  static const Duration resultMinimumDwell = Duration(milliseconds: 1200);

  static const double resultEnterOffset = 8;

  static const double resultEnterScale = 0.98;
}

abstract final class ReducedMotion {

  static bool of(BuildContext context) =>
      MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  static Duration transform(BuildContext context, Duration base) =>
      of(context) ? Duration.zero : base;

  static Duration fade(BuildContext context, Duration base) => of(context)
      ? (base < Motion.reducedFadeCap ? base : Motion.reducedFadeCap)
      : base;
}
