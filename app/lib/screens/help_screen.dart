library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../routes.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_action_card.dart';
import '../widgets/glass_surface.dart';

class HelpScreen extends StatelessWidget {
  const HelpScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return AppScreen(
      title: 'How to use it',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const SizedBox(height: Spacing.md),
          const _HelpSection(
            label: 'The two views',
            items: <_HelpItem>[
              _HelpItem(
                icon: Icons.person_outline,
                title: 'Self View',
                body:
                    'The front camera, shown as a mirror so your hands look '
                    'the way you expect. Use it to check your framing while '
                    'you sign.',
              ),
              _HelpItem(
                icon: Icons.groups_outlined,
                title: 'Bystander View',
                body:
                    'The rear camera. The recognized word fills the screen so '
                    'the other person can read it at arm\'s length. Turn the '
                    'phone around and hand it over.',
              ),
            ],
          ),
          const SizedBox(height: Spacing.xl),
          const _HelpSection(
            label: 'Getting a result',
            items: <_HelpItem>[
              _HelpItem(
                icon: Icons.pan_tool_outlined,
                title: 'Keep both hands in the frame',
                body:
                    'If part of a hand leaves the picture, the app tells you '
                    'so. Bring them back in and sign again.',
              ),
              _HelpItem(
                icon: Icons.timer_outlined,
                title: 'Wait for the ring to fill',
                body:
                    'The app watches for about two seconds at a time. The '
                    'ring shows how far along it is. Signing again on top of '
                    'it starts over.',
              ),
              _HelpItem(
                icon: Icons.help_outline,
                title: 'If it says it is not sure',
                body:
                    'It will not speak an uncertain word on its own. Sign it '
                    'again, or tap "Speak anyway" if the word is right.',
              ),
              _HelpItem(
                icon: Icons.hourglass_empty,
                title: 'If nothing appears at all',
                body:
                    'The app shows nothing rather than guessing. Check the '
                    'word is on the word list — it only knows those.',
              ),
            ],
          ),
          const SizedBox(height: Spacing.xl),
          const SectionLabel('What it cannot do'),
          GlassSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  'It is not a translator.',
                  style: AppText.title.copyWith(
                    color: AppColors.stateUncertain,
                  ),
                ),
                const SizedBox(height: Spacing.xs),
                Text(
                  'It recognizes single words from a fixed list. It does not '
                  'understand sentences or grammar, it cannot read '
                  'fingerspelling, and it does not use facial expression or '
                  'body position — only your hands. Do not rely on it for '
                  'anything you cannot afford to have misunderstood.',
                  style: AppText.body,
                ),
              ],
            ),
          ),
          const SizedBox(height: Spacing.md),
          GlassListRow(
            leading: Icons.list_alt_outlined,
            title: const Text('See the word list'),
            onTap: () => Navigator.of(context).pushNamed(AppRoutes.vocabulary),
          ),
        ],
      ),
    );
  }
}

class _HelpItem {
  const _HelpItem({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;
}

class _HelpSection extends StatelessWidget {
  const _HelpSection({required this.label, required this.items});

  final String label;
  final List<_HelpItem> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        SectionLabel(label),
        for (final item in items) ...<Widget>[
          GlassSurface(
            padding: const EdgeInsets.all(Spacing.md),
            borderRadius: Radii.mdAll,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Icon(item.icon, size: 22, color: AppColors.accentLive),
                const SizedBox(width: Spacing.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(item.title, style: AppText.title),
                      const SizedBox(height: Spacing.xxs),
                      Text(item.body, style: AppText.body),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: Spacing.xs),
        ],
      ],
    );
  }
}
