library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../routes.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_surface.dart';
import 'vocabulary_source.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({
    super.key,
    this.source = const BundledVocabularySource(),
    this.nextRoute = AppRoutes.permissionRequest,
  });

  final VocabularySource source;
  final String nextRoute;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  int? _wordCount;

  @override
  void initState() {
    super.initState();
    widget.source.load().then((List<VocabularyEntry> entries) {
      if (mounted) setState(() => _wordCount = entries.length);
    });
  }

  String get _scopeCopy {
    final count = _wordCount;
    final words = count == null ? 'a fixed list of words' : '$count words';
    return 'It recognizes $words, one at a time. It does not understand '
        'sentences, grammar, or fingerspelling. Do not rely on it to carry a '
        'whole conversation.';
  }

  @override
  Widget build(BuildContext context) {
    return AppScreen(
      showBack: false,
      bottomBar: SizedBox(
        width: double.infinity,
        child: FilledButton(
          onPressed: () =>
              Navigator.of(context).pushReplacementNamed(widget.nextRoute),
          child: const Text('Continue'),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const SizedBox(height: Spacing.huge),
          Text('Before you start', style: AppText.heading),
          const SizedBox(height: Spacing.xl),
          const _OnboardingCard(
            icon: Icons.pan_tool_outlined,
            title: 'One word at a time',
            body:
                'Sign a word to the camera. The app shows it in English and '
                'Amharic, and can say it out loud for the person you are '
                'talking to.',
          ),
          const SizedBox(height: Spacing.md),
          _OnboardingCard(
            icon: Icons.info_outline,
            title: 'This is not a translator',
            body: _scopeCopy,
            accent: AppColors.stateUncertain,
          ),
          const SizedBox(height: Spacing.md),
          const _OnboardingCard(
            icon: Icons.help_outline,
            title: 'It will sometimes be unsure',
            body:
                'When the app is not confident, it marks the word and does '
                'not speak it. You decide whether to say it out loud.',
          ),
          const SizedBox(height: Spacing.md),
          TextButton(
            onPressed: () =>
                Navigator.of(context).pushNamed(AppRoutes.vocabulary),
            child: const Text('See the word list'),
          ),
        ],
      ),
    );
  }
}

class _OnboardingCard extends StatelessWidget {
  const _OnboardingCard({
    required this.icon,
    required this.title,
    required this.body,
    this.accent = AppColors.accentLive,
  });

  final IconData icon;
  final String title;
  final String body;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return GlassSurface(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Icon(icon, color: accent, size: 22),
              const SizedBox(width: Spacing.xs),
              Expanded(child: Text(title, style: AppText.title)),
            ],
          ),
          const SizedBox(height: Spacing.xs),
          Text(body, style: AppText.body),
        ],
      ),
    );
  }
}
