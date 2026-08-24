library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_action_card.dart';
import '../widgets/glass_surface.dart';

class _Prefs {
  bool speakAutomatically = true;
  bool hapticFeedback = true;
  double displayScale = 1;
}

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final _Prefs _prefs = _Prefs();

  @override
  Widget build(BuildContext context) {
    final reducedMotion = ReducedMotion.of(context);
    return AppScreen(
      title: 'Settings',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const SizedBox(height: Spacing.md),
          const SectionLabel('Speech'),
          GlassListRow(
            leading: Icons.volume_up_outlined,
            title: const Text('Speak recognized words'),
            subtitle: const Text(
              'Only when the app is confident. Uncertain words are never '
              'spoken on their own — you tap "Speak anyway".',
            ),
            trailing: Switch(
              value: _prefs.speakAutomatically,
              onChanged: (bool value) =>
                  setState(() => _prefs.speakAutomatically = value),
            ),
          ),
          const SizedBox(height: Spacing.xl),
          const SectionLabel('Feedback'),
          GlassListRow(
            leading: Icons.vibration,
            title: const Text('Vibrate on a result'),
            subtitle: const Text(
              'Useful in Self View, where you are watching your hands rather '
              'than the screen.',
            ),
            trailing: Switch(
              value: _prefs.hapticFeedback,
              onChanged: (bool value) =>
                  setState(() => _prefs.hapticFeedback = value),
            ),
          ),
          const SizedBox(height: Spacing.xl),
          const SectionLabel('Display'),
          GlassSurface(
            padding: const EdgeInsets.all(Spacing.md),
            borderRadius: Radii.mdAll,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text('Recognized word size', style: AppText.title),
                const SizedBox(height: Spacing.xxs),
                Text(
                  'In Bystander View you can also pinch the word to resize it '
                  'mid-conversation.',
                  style: AppText.caption,
                ),
                Slider(
                  value: _prefs.displayScale,
                  min: 0.5,
                  max: 1.5,
                  divisions: 4,
                  label: '${(_prefs.displayScale * 100).round()}%',
                  onChanged: (double value) =>
                      setState(() => _prefs.displayScale = value),
                ),
              ],
            ),
          ),
          const SizedBox(height: Spacing.xl),
          const SectionLabel('Accessibility'),
          GlassListRow(
            leading: Icons.motion_photos_off_outlined,
            title: const Text('Reduced motion'),
            subtitle: Text(
              reducedMotion
                  ? 'On. Following your system setting: animations are off, '
                        'but every state change still shows.'
                  : 'Off. Following your system setting. Turn it on in '
                        'Android accessibility settings.',
            ),
            trailing: Icon(
              reducedMotion ? Icons.check_circle : Icons.circle_outlined,
              color: reducedMotion
                  ? AppColors.accentLive
                  : AppColors.contentMuted,
            ),
          ),
          const SizedBox(height: Spacing.xl),
          const SectionLabel('About'),
          GlassSurface(
            padding: const EdgeInsets.all(Spacing.md),
            borderRadius: Radii.mdAll,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  'Recognition runs entirely on this phone. No video leaves '
                  'the device and no internet connection is used.',
                  style: AppText.body,
                ),
                const SizedBox(height: Spacing.xs),
                Text(
                  'Recognizes isolated words only — not sentences, grammar, '
                  'or fingerspelling.',
                  style: AppText.caption,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
