library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';

enum StatusChipKind {

  listening,

  recognized,

  uncertain,

  neutral,

  error,
}

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.kind, this.label});

  final StatusChipKind kind;

  final String? label;

  static String defaultLabelFor(StatusChipKind kind) => switch (kind) {
    StatusChipKind.listening => 'Listening',
    StatusChipKind.recognized => 'Recognized',
    StatusChipKind.uncertain => 'Not sure — sign again',
    StatusChipKind.neutral => 'Waiting',
    StatusChipKind.error => 'Problem',
  };

  static IconData iconFor(StatusChipKind kind) => switch (kind) {
    StatusChipKind.listening => Icons.circle,
    StatusChipKind.recognized => Icons.check_circle,
    StatusChipKind.uncertain => Icons.help_outline,
    StatusChipKind.neutral => Icons.pan_tool_outlined,
    StatusChipKind.error => Icons.error_outline,
  };

  static bool isFilled(StatusChipKind kind) =>
      kind == StatusChipKind.listening ||
      kind == StatusChipKind.recognized ||
      kind == StatusChipKind.uncertain;

  static Color accentFor(StatusChipKind kind) => switch (kind) {
    StatusChipKind.listening => AppColors.accentLive,
    StatusChipKind.recognized => AppColors.accentLive,
    StatusChipKind.uncertain => AppColors.stateUncertain,
    StatusChipKind.neutral => AppColors.contentMuted,
    StatusChipKind.error => AppColors.stateError,
  };

  @override
  Widget build(BuildContext context) {
    final accent = accentFor(kind);
    final filled = isFilled(kind);
    final foreground = filled ? AppColors.onFilled : accent;
    final text = label ?? defaultLabelFor(kind);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Spacing.sm,
        vertical: Spacing.xs,
      ),
      decoration: BoxDecoration(
        color: filled ? accent : AppColors.bgSurface,
        borderRadius: Radii.pillAll,
        border: Border.all(color: filled ? Glass.border : accent),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(iconFor(kind), size: 18, color: foreground),
          const SizedBox(width: Spacing.xxs),
          Flexible(
            child: Text(
              text,
              style: AppText.label.copyWith(color: foreground),
            ),
          ),
        ],
      ),
    );
  }
}
