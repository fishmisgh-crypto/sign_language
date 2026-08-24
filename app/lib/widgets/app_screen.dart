library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import 'glass_surface.dart';

class AppScreen extends StatelessWidget {
  const AppScreen({
    super.key,
    required this.child,
    this.title,
    this.showBack = true,
    this.gutter = Spacing.screenGutter,
    this.scrollable = true,
    this.bottomBar,
  });

  final Widget child;
  final String? title;
  final bool showBack;
  final double gutter;
  final bool scrollable;
  final Widget? bottomBar;

  @override
  Widget build(BuildContext context) {
    final canPop = showBack && Navigator.of(context).canPop();

    final bar = bottomBar;
    final body = Padding(
      padding: EdgeInsets.symmetric(horizontal: gutter),
      child: child,
    );

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: true,
      appBar: title == null && !canPop
          ? null
          : AppBar(
              backgroundColor: Colors.transparent,
              automaticallyImplyLeading: canPop,
              title: title == null ? null : Text(title!, style: AppText.title),
            ),
      body: AmbientBackdrop(
        child: SafeArea(
          child: scrollable
              ? SingleChildScrollView(
                  padding: const EdgeInsets.only(bottom: Spacing.xxl),
                  child: body,
                )
              : body,
        ),
      ),
      bottomNavigationBar: bar == null
          ? null
          : SafeArea(
              minimum: EdgeInsets.fromLTRB(
                gutter,
                Spacing.sm,
                gutter,
                Spacing.md,
              ),
              child: bar,
            ),
    );
  }
}

class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.xs),
      child: Text(
        text.toUpperCase(),
        style: AppText.caption.copyWith(color: AppColors.contentMuted),
      ),
    );
  }
}
