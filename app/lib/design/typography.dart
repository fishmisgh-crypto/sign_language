library;

import 'package:flutter/widgets.dart';

import 'tokens.dart';

abstract final class AppFonts {

  static const String? latinFamily = null;

  static const String ethiopicFamily = 'NotoSansEthiopic';

  static const List<String> ethiopicFallback = <String>[ethiopicFamily];
}

abstract final class TypeScale {

  static const double display = 72;

  static const double displayStep1 = 60;

  static const double displayStep2 = 48;

  static const double displaySmall = 40;

  static const List<double> displayLadder = <double>[
    display,
    displayStep1,
    displayStep2,
    displaySmall,
  ];

  static const double heading = 28;
  static const double title = 20;
  static const double body = 17;
  static const double label = 15;
  static const double caption = 13;

  static const double displayLineHeight = 1.20;
}

abstract final class AppText {
  static const TextStyle display = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.display,
    fontWeight: FontWeight.w700,
    height: TypeScale.displayLineHeight,
    letterSpacing: TypeScale.display * -0.02,
    color: AppColors.contentPrimary,
  );

  static const TextStyle displaySmall = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.displaySmall,
    fontWeight: FontWeight.w700,
    height: TypeScale.displayLineHeight,
    letterSpacing: TypeScale.displaySmall * -0.015,
    color: AppColors.contentPrimary,
  );

  static const TextStyle heading = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.heading,
    fontWeight: FontWeight.w600,
    height: 1.25,
    letterSpacing: TypeScale.heading * -0.01,
    color: AppColors.contentPrimary,
  );

  static const TextStyle title = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.title,
    fontWeight: FontWeight.w600,
    height: 1.30,
    color: AppColors.contentPrimary,
  );

  static const TextStyle body = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.body,
    fontWeight: FontWeight.w400,
    height: 1.45,
    color: AppColors.contentSecondary,
  );

  static const TextStyle label = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.label,
    fontWeight: FontWeight.w600,
    height: 1.30,
    letterSpacing: TypeScale.label * 0.01,
    color: AppColors.contentPrimary,
  );

  static const TextStyle caption = TextStyle(
    fontFamily: AppFonts.latinFamily,
    fontSize: TypeScale.caption,
    fontWeight: FontWeight.w500,
    height: 1.35,
    letterSpacing: TypeScale.caption * 0.02,
    color: AppColors.contentMuted,
  );

  static TextStyle displayAt(double fontSize) => display.copyWith(
    fontSize: fontSize,
    letterSpacing: fontSize * -0.02,
  );

  static TextStyle ethiopic(TextStyle base) => base.copyWith(
    fontFamily: AppFonts.ethiopicFamily,
    fontFamilyFallback: AppFonts.ethiopicFallback,
    letterSpacing: 0,
  );

  static StrutStyle displayStrut(double fontSize) => StrutStyle(
    fontFamily: AppFonts.ethiopicFamily,
    fontFamilyFallback: AppFonts.ethiopicFallback,
    fontSize: fontSize,
    height: TypeScale.displayLineHeight,
    leading: 0,
    forceStrutHeight: true,
  );

  static double lineHeightFor(double fontSize) =>
      fontSize * TypeScale.displayLineHeight;
}
