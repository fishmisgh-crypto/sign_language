library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import 'glass_surface.dart';

class MessageLayout extends StatelessWidget {
  const MessageLayout({
    super.key,
    required this.icon,
    required this.heading,
    required this.body,
    this.accent = AppColors.stateError,
    this.detail,
    this.primaryLabel,
    this.onPrimary,
    this.secondaryLabel,
    this.onSecondary,
    this.extra,
  });

  final IconData icon;
  final String heading;
  final String body;

  final Color accent;

  final String? detail;

  final String? primaryLabel;
  final VoidCallback? onPrimary;
  final String? secondaryLabel;
  final VoidCallback? onSecondary;

  final Widget? extra;

  @override
  Widget build(BuildContext context) {
    return _FadeIn(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          const SizedBox(height: Spacing.huge),
          Container(
            width: Spacing.giant,
            height: Spacing.giant,
            decoration: BoxDecoration(
              color: accent.withValues(alpha: 0.14),
              borderRadius: Radii.lgAll,
              border: Border.all(color: accent.withValues(alpha: 0.4)),
            ),
            child: Icon(icon, color: accent, size: 32),
          ),
          const SizedBox(height: Spacing.xl),
          Text(heading, style: AppText.heading),
          const SizedBox(height: Spacing.sm),
          Text(body, style: AppText.body),
          if (detail != null) ...<Widget>[
            const SizedBox(height: Spacing.md),
            GlassSurface(
              padding: const EdgeInsets.all(Spacing.sm),
              borderRadius: Radii.smAll,
              child: Text(detail!, style: AppText.caption),
            ),
          ],
          if (extra != null) ...<Widget>[
            const SizedBox(height: Spacing.xl),
            extra!,
          ],
          const SizedBox(height: Spacing.xxl),
          if (primaryLabel != null)
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: onPrimary,
                child: Text(primaryLabel!),
              ),
            ),
          if (secondaryLabel != null) ...<Widget>[
            const SizedBox(height: Spacing.sm),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: onSecondary,
                child: Text(secondaryLabel!),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _FadeIn extends StatefulWidget {
  const _FadeIn({required this.child});

  final Widget child;

  @override
  State<_FadeIn> createState() => _FadeInState();
}

class _FadeInState extends State<_FadeIn> {
  double _opacity = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() => _opacity = 1);
    });
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedOpacity(
      opacity: _opacity,
      duration: ReducedMotion.fade(context, Motion.normal),
      curve: Motion.standard,
      child: widget.child,
    );
  }
}
