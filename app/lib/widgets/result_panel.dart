library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../models/recognition_result.dart';
import 'display_word_block.dart';
import 'scrim.dart';
import 'status_chip.dart';

class SpeakAnywayButton extends StatelessWidget {
  const SpeakAnywayButton({super.key, required this.onPressed});

  final VoidCallback? onPressed;

  static const String label = 'Speak anyway';

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(
        minHeight: Spacing.minTouchTarget,
        minWidth: Spacing.minTouchTarget,
      ),
      child: OutlinedButton.icon(
        onPressed: onPressed,
        icon: const Icon(Icons.volume_up_outlined, size: 20),
        label: const Text(label),
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.stateUncertain,
          side: const BorderSide(color: AppColors.stateUncertain, width: 1.5),
          minimumSize: const Size(0, Spacing.minTouchTarget),
          shape: const RoundedRectangleBorder(borderRadius: Radii.pillAll),
          textStyle: AppText.label,
          padding: const EdgeInsets.symmetric(
            horizontal: Spacing.lg,
            vertical: Spacing.sm,
          ),
        ),
      ),
    );
  }
}

class ResultPanel extends StatelessWidget {
  const ResultPanel({
    super.key,
    required this.result,
    required this.amharic,
    this.onSpeakAnyway,
    this.maxFontSize = TypeScale.display,
    this.scrimWeight = ScrimWeight.display,
    this.showChip = true,
  });

  final RecognitionResult result;

  final String amharic;

  final VoidCallback? onSpeakAnyway;
  final double maxFontSize;
  final ScrimWeight scrimWeight;
  final bool showChip;

  bool get _isLow => result.level == ConfidenceLevel.low;

  @override
  Widget build(BuildContext context) {
    final panel = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (showChip)
          Align(
            alignment: Alignment.centerLeft,
            child: StatusChip(
              kind: _isLow
                  ? StatusChipKind.uncertain
                  : StatusChipKind.recognized,
            ),
          ),
        if (showChip) const SizedBox(height: Spacing.md),
        DisplayWordBlock(
          english: result.label,
          amharic: amharic,
          level: result.level,
          maxFontSize: maxFontSize,
        ),
        if (_isLow) ...<Widget>[
          const SizedBox(height: Spacing.lg),
          Align(
            alignment: Alignment.center,
            child: SpeakAnywayButton(onPressed: onSpeakAnyway),
          ),
        ],
      ],
    );

    return ScrimBox(
      weight: scrimWeight,
      padding: const EdgeInsets.all(Spacing.lg),
      borderRadius: Radii.lgAll,
      child: _isLow ? _LeadingUncertaintyRule(child: panel) : panel,
    );
  }
}

class _LeadingUncertaintyRule extends StatelessWidget {
  const _LeadingUncertaintyRule({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {

    return Stack(
      children: <Widget>[
        Padding(
          padding: const EdgeInsetsDirectional.only(start: 4 + Spacing.md),
          child: child,
        ),
        const PositionedDirectional(
          start: 0,
          top: 0,
          bottom: 0,
          width: 4,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.stateUncertain,
              borderRadius: Radii.xsAll,
            ),
          ),
        ),
      ],
    );
  }
}

class ResultReveal extends StatefulWidget {
  const ResultReveal({super.key, required this.revealKey, required this.child});

  final Object? revealKey;

  final Widget child;

  @override
  State<ResultReveal> createState() => _ResultRevealState();
}

class _ResultRevealState extends State<ResultReveal>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Motion.result,
    value: 1,
  );

  bool _enterMotion = true;

  @override
  void didUpdateWidget(covariant ResultReveal oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.revealKey == widget.revealKey) return;
    if (widget.revealKey == null) {
      _controller.value = 1;
      return;
    }
    _enterMotion = oldWidget.revealKey == null;

    _controller
      ..duration = ReducedMotion.fade(
        context,
        _enterMotion ? Motion.result : Motion.resultReplace,
      )
      ..forward(from: 0);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduced = ReducedMotion.of(context);

    final useTransform = _enterMotion && !reduced;
    final curve = CurvedAnimation(
      parent: _controller,
      curve: _enterMotion ? Motion.enter : Motion.standard,
    );
    return AnimatedBuilder(
      animation: curve,
      builder: (BuildContext context, Widget? child) {
        final t = curve.value;
        Widget content = Opacity(opacity: t.clamp(0.0, 1.0), child: child);
        if (useTransform) {
          content = Transform.translate(
            offset: Offset(0, (1 - t) * Motion.resultEnterOffset),
            child: Transform.scale(
              scale:
                  Motion.resultEnterScale +
                  (1 - Motion.resultEnterScale) * t,
              child: content,
            ),
          );
        }
        return content;
      },
      child: widget.child,
    );
  }
}
