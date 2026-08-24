library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import 'glass_surface.dart';

class GlassActionCard extends StatelessWidget {
  const GlassActionCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.onTap,
    this.accent = AppColors.accentLive,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final VoidCallback onTap;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: '$title. $subtitle',
      excludeSemantics: true,
      child: ClipRRect(
        borderRadius: Radii.lgAll,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            child: GlassSurface(
              raised: true,
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  minHeight: Spacing.minTouchTarget,
                ),
                child: Row(
                  children: <Widget>[
                    Container(
                      width: Spacing.huge,
                      height: Spacing.huge,
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.16),
                        borderRadius: Radii.mdAll,
                        border: Border.all(color: accent.withValues(alpha: 0.4)),
                      ),
                      child: Icon(icon, color: accent, size: 26),
                    ),
                    const SizedBox(width: Spacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Text(title, style: AppText.title),
                          const SizedBox(height: Spacing.xxs),
                          Text(subtitle, style: AppText.caption),
                        ],
                      ),
                    ),
                    const Icon(
                      Icons.chevron_right,
                      color: AppColors.contentMuted,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class GlassListRow extends StatelessWidget {
  const GlassListRow({
    super.key,
    required this.title,
    this.subtitle,
    this.leading,
    this.trailing,
    this.onTap,
  });

  final Widget title;
  final Widget? subtitle;
  final IconData? leading;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final content = ConstrainedBox(
      constraints: const BoxConstraints(minHeight: Spacing.minTouchTarget),
      child: Row(
        children: <Widget>[
          if (leading != null) ...<Widget>[
            Icon(leading, color: AppColors.contentSecondary),
            const SizedBox(width: Spacing.sm),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                title,
                if (subtitle != null) ...<Widget>[
                  const SizedBox(height: Spacing.xxs),
                  subtitle!,
                ],
              ],
            ),
          ),
          if (trailing != null) ...<Widget>[
            const SizedBox(width: Spacing.sm),
            trailing!,
          ],
        ],
      ),
    );

    final panel = GlassSurface(
      padding: const EdgeInsets.symmetric(
        horizontal: Spacing.md,
        vertical: Spacing.sm,
      ),
      borderRadius: Radii.mdAll,
      child: content,
    );

    if (onTap == null) return panel;
    return ClipRRect(
      borderRadius: Radii.mdAll,
      child: Material(
        color: Colors.transparent,
        child: InkWell(onTap: onTap, child: panel),
      ),
    );
  }
}
