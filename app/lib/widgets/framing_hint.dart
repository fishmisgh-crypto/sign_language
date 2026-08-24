library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../models/framing_quality.dart';
import 'scrim.dart';
import 'status_chip.dart';

abstract final class FramingCopy {

  static String? titleFor(FramingIssue issue) => switch (issue) {
    FramingIssue.none => null,
    FramingIssue.noHands => 'No hands in view',
    FramingIssue.tooFar => 'Hands are far away',
    FramingIssue.tooClose => 'Hands are very close',
    FramingIssue.partlyOutOfFrame => 'Hands are partly out of view',

    FramingIssue.poorTracking => 'Having trouble seeing your hands',
  };

  static String? actionFor(FramingIssue issue) => switch (issue) {
    FramingIssue.none => null,
    FramingIssue.noHands => 'Show your hands to the camera.',
    FramingIssue.tooFar => 'Move a little closer to the camera.',
    FramingIssue.tooClose => 'Move back a little.',
    FramingIssue.partlyOutOfFrame =>
      'Bring both hands fully inside the frame.',
    FramingIssue.poorTracking =>
      'Try holding steadier, or change the angle of your hands.',
  };
}

class FramingHint extends StatelessWidget {
  const FramingHint({super.key, required this.issue, this.compact = false});

  final FramingIssue issue;

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final title = FramingCopy.titleFor(issue);
    final action = FramingCopy.actionFor(issue);
    if (title == null) return const SizedBox.shrink();

    return ScrimBox(
      weight: ScrimWeight.chrome,
      padding: const EdgeInsets.symmetric(
        horizontal: Spacing.md,
        vertical: Spacing.sm,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          if (!compact) ...<Widget>[
            StatusChip(kind: StatusChipKind.neutral, label: title),
            const SizedBox(height: Spacing.xs),
          ] else
            Text(title, style: AppText.title),
          if (action != null)
            Text(
              action,
              style: AppText.body.copyWith(color: AppColors.contentSecondary),
            ),
        ],
      ),
    );
  }
}
