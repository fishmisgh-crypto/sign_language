library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../routes.dart';
import '../widgets/glass_surface.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({
    super.key,
    this.autoAdvance = true,
    this.delay = const Duration(milliseconds: 1200),
    this.nextRoute = AppRoutes.onboarding,
  });

  final bool autoAdvance;
  final Duration delay;
  final String nextRoute;

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (!widget.autoAdvance) return;
    _timer = Timer(widget.delay, () {
      if (!mounted) return;
      Navigator.of(context).pushReplacementNamed(widget.nextRoute);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AmbientBackdrop(
        child: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: Spacing.screenGutter,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  GlassSurface(
                    raised: true,
                    borderRadius: Radii.lgAll,
                    padding: const EdgeInsets.all(Spacing.xl),
                    child: const Icon(
                      Icons.sign_language_outlined,
                      size: 48,
                      color: AppColors.accentLive,
                    ),
                  ),
                  const SizedBox(height: Spacing.xl),
                  Text(
                    'ASL to Amharic',
                    style: AppText.heading,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: Spacing.xs),
                  Text(
                    'Recognizes single signed words and shows them in '
                    'English and Amharic. It is not a sentence translator.',
                    style: AppText.body,
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
