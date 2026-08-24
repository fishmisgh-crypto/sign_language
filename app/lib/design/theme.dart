library;

import 'package:flutter/material.dart';

import 'tokens.dart';
import 'typography.dart';

abstract final class AppTheme {

  static const ColorScheme colorScheme = ColorScheme(
    brightness: Brightness.dark,
    primary: AppColors.accentLive,
    onPrimary: AppColors.onFilled,
    secondary: AppColors.accentLive,
    onSecondary: AppColors.onFilled,
    tertiary: AppColors.stateUncertain,
    onTertiary: AppColors.onFilled,
    error: AppColors.stateError,
    onError: AppColors.onFilled,
    surface: AppColors.bgBase,
    onSurface: AppColors.contentPrimary,
    surfaceContainerHighest: AppColors.bgSurface,
    onSurfaceVariant: AppColors.contentSecondary,
    outline: AppColors.borderHairline,
    outlineVariant: AppColors.borderSubtle,
  );

  static const TextTheme textTheme = TextTheme(
    displayLarge: AppText.display,
    displayMedium: AppText.displaySmall,
    displaySmall: AppText.heading,
    headlineLarge: AppText.heading,
    headlineMedium: AppText.heading,
    headlineSmall: AppText.title,
    titleLarge: AppText.title,
    titleMedium: AppText.title,
    titleSmall: AppText.label,
    bodyLarge: AppText.body,
    bodyMedium: AppText.body,
    bodySmall: AppText.caption,
    labelLarge: AppText.label,
    labelMedium: AppText.label,
    labelSmall: AppText.caption,
  );

  static ThemeData get dark => ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    colorScheme: colorScheme,
    textTheme: textTheme,
    scaffoldBackgroundColor: AppColors.bgBase,
    canvasColor: AppColors.bgBase,
    splashColor: AppColors.accentLive.withValues(alpha: 0.12),
    highlightColor: AppColors.accentLive.withValues(alpha: 0.08),

    materialTapTargetSize: MaterialTapTargetSize.padded,
    visualDensity: VisualDensity.standard,
    iconTheme: const IconThemeData(
      color: AppColors.contentPrimary,
      size: 24,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.bgBase,
      surfaceTintColor: Colors.transparent,
      foregroundColor: AppColors.contentPrimary,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: AppText.title,
    ),
    dividerTheme: const DividerThemeData(
      color: AppColors.borderHairline,
      thickness: 1,
      space: 1,
    ),

    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.accentLive,
        foregroundColor: AppColors.onFilled,
        disabledBackgroundColor: AppColors.bgSurface,
        disabledForegroundColor: AppColors.contentDisabled,
        minimumSize: const Size(0, Spacing.minTouchTarget),
        padding: const EdgeInsets.symmetric(
          horizontal: Spacing.xl,
          vertical: Spacing.sm,
        ),
        textStyle: AppText.label,
        shape: const RoundedRectangleBorder(borderRadius: Radii.smAll),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.contentPrimary,
        side: const BorderSide(color: AppColors.borderHairline),
        minimumSize: const Size(0, Spacing.minTouchTarget),
        padding: const EdgeInsets.symmetric(
          horizontal: Spacing.xl,
          vertical: Spacing.sm,
        ),
        textStyle: AppText.label,
        shape: const RoundedRectangleBorder(borderRadius: Radii.smAll),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.accentLive,
        minimumSize: const Size(0, Spacing.minTouchTarget),
        padding: const EdgeInsets.symmetric(horizontal: Spacing.md),
        textStyle: AppText.label,
        shape: const RoundedRectangleBorder(borderRadius: Radii.smAll),
      ),
    ),
    listTileTheme: const ListTileThemeData(
      minVerticalPadding: Spacing.sm,
      iconColor: AppColors.contentSecondary,
      textColor: AppColors.contentPrimary,
      titleTextStyle: AppText.title,
      subtitleTextStyle: AppText.caption,
    ),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: AppColors.bgSurface,
      contentTextStyle: AppText.body,
      behavior: SnackBarBehavior.floating,
      elevation: 0,
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: AppColors.accentLive,
      linearTrackColor: AppColors.borderHairline,
      circularTrackColor: AppColors.borderHairline,
    ),
  );
}
