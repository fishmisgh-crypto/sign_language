library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../routes.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_action_card.dart';
import '../widgets/glass_surface.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return AppScreen(
      showBack: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const SizedBox(height: Spacing.huge),
          Text('ASL to Amharic', style: AppText.heading),
          const SizedBox(height: Spacing.xs),
          Text(
            'Recognizes one signed word at a time from a fixed word list, '
            'and shows it in English and Amharic. It does not translate '
            'sentences.',
            style: AppText.body,
          ),
          const SizedBox(height: Spacing.xl),
          GlassActionCard(
            icon: Icons.person_outline,
            title: 'Self View',
            subtitle: 'Front camera. Watch your own hands while you sign.',
            onTap: () => Navigator.of(context).pushNamed(AppRoutes.selfView),
          ),
          const SizedBox(height: Spacing.sm),
          GlassActionCard(
            icon: Icons.groups_outlined,
            title: 'Bystander View',
            subtitle:
                'Rear camera. Large word for the person you are talking to.',
            onTap: () =>
                Navigator.of(context).pushNamed(AppRoutes.bystanderView),
          ),
          const SizedBox(height: Spacing.xl),
          const SectionLabel('More'),
          GlassListRow(
            leading: Icons.list_alt_outlined,
            title: const Text('Word list'),
            subtitle: const Text('Every word the app can recognize'),
            onTap: () => Navigator.of(context).pushNamed(AppRoutes.vocabulary),
          ),
          const SizedBox(height: Spacing.xs),
          GlassListRow(
            leading: Icons.help_outline,
            title: const Text('How to use it'),
            onTap: () => Navigator.of(context).pushNamed(AppRoutes.help),
          ),
          const SizedBox(height: Spacing.xs),
          GlassListRow(
            leading: Icons.settings_outlined,
            title: const Text('Settings'),
            onTap: () => Navigator.of(context).pushNamed(AppRoutes.settings),
          ),
          const SizedBox(height: Spacing.xl),
          GlassSurface(
            padding: const EdgeInsets.all(Spacing.md),
            borderRadius: Radii.mdAll,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                const Icon(
                  Icons.wifi_off_outlined,
                  size: 18,
                  color: AppColors.contentMuted,
                ),
                const SizedBox(width: Spacing.xs),
                Expanded(
                  child: Text(
                    'Works fully offline. Nothing is recorded or sent.',
                    style: AppText.caption,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
