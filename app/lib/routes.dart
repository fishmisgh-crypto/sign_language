library;

import 'package:flutter/material.dart';

import 'design/tokens.dart';
import 'screens/bystander_view_screen.dart';
import 'screens/error_screen.dart';
import 'screens/help_screen.dart';
import 'screens/home_screen.dart';
import 'screens/onboarding_screen.dart';
import 'screens/permission_denied_screen.dart';
import 'screens/permission_request_screen.dart';
import 'screens/self_view_screen.dart';
import 'screens/settings_screen.dart';
import 'screens/splash_screen.dart';
import 'screens/vocabulary_list_screen.dart';

abstract final class AppRoutes {
  static const String splash = '/';
  static const String onboarding = '/onboarding';
  static const String permissionRequest = '/permission';
  static const String permissionDenied = '/permission-denied';
  static const String home = '/home';
  static const String selfView = '/self-view';
  static const String bystanderView = '/bystander-view';
  static const String vocabulary = '/vocabulary';
  static const String settings = '/settings';
  static const String error = '/error';
  static const String help = '/help';

  static Map<String, WidgetBuilder> get builders => <String, WidgetBuilder>{
    splash: (_) => const SplashScreen(),
    onboarding: (_) => const OnboardingScreen(),
    permissionRequest: (_) => const PermissionRequestScreen(),
    permissionDenied: (_) => const PermissionDeniedScreen(),
    home: (_) => const HomeScreen(),
    selfView: (_) => const SelfViewScreen(),
    bystanderView: (_) => const BystanderViewScreen(),
    vocabulary: (_) => const VocabularyListScreen(),
    settings: (_) => const SettingsScreen(),
    help: (_) => const HelpScreen(),
    error: (_) => const ErrorScreen(kind: AppErrorKind.modelLoad),
  };

  static Route<dynamic>? onGenerateRoute(RouteSettings settings) {
    final WidgetBuilder builder;
    switch (settings.name) {
      case error:

        final kind = settings.arguments is AppErrorKind
            ? settings.arguments! as AppErrorKind
            : AppErrorKind.modelLoad;
        builder = (_) => ErrorScreen(kind: kind);
      default:
        final known = builders[settings.name];
        if (known == null) return null;
        builder = known;
    }
    return SharedAxisRoute<dynamic>(builder: builder, settings: settings);
  }
}

class SharedAxisRoute<T> extends PageRouteBuilder<T> {
  SharedAxisRoute({required WidgetBuilder builder, super.settings})
    : super(
        transitionDuration: _duration,
        reverseTransitionDuration: _duration,
        pageBuilder: (BuildContext context, _, _) => builder(context),
        transitionsBuilder:
            (
              BuildContext context,
              Animation<double> animation,
              Animation<double> secondaryAnimation,
              Widget child,
            ) {
              final reduced = ReducedMotion.of(context);
              final fade = CurvedAnimation(
                parent: animation,
                curve: Motion.standard,
              );
              if (reduced) {
                return FadeTransition(opacity: fade, child: child);
              }
              return FadeTransition(
                opacity: fade,
                child: SlideTransition(
                  position: Tween<Offset>(
                    begin: const Offset(0.15, 0),
                    end: Offset.zero,
                  ).animate(fade),
                  child: child,
                ),
              );
            },
      );

  static Duration get _duration =>
      WidgetsBinding.instance.platformDispatcher.accessibilityFeatures
          .disableAnimations
      ? Motion.reducedFadeCap
      : Motion.slow;
}
