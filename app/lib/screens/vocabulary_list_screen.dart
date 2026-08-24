library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_action_card.dart';
import '../widgets/glass_surface.dart';
import 'vocabulary_source.dart';

class VocabularyListScreen extends StatefulWidget {
  const VocabularyListScreen({
    super.key,
    this.source = const BundledVocabularySource(),
  });

  final VocabularySource source;

  @override
  State<VocabularyListScreen> createState() => _VocabularyListScreenState();
}

class _VocabularyListScreenState extends State<VocabularyListScreen> {
  List<VocabularyEntry>? _entries;

  @override
  void initState() {
    super.initState();
    widget.source.load().then((List<VocabularyEntry> entries) {
      if (mounted) setState(() => _entries = entries);
    });
  }

  @override
  Widget build(BuildContext context) {
    final entries = _entries;
    return AppScreen(
      title: 'Word list',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const SizedBox(height: Spacing.md),
          GlassSurface(
            padding: const EdgeInsets.all(Spacing.md),
            borderRadius: Radii.mdAll,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  'The app can only recognize these words.',
                  style: AppText.title,
                ),
                const SizedBox(height: Spacing.xxs),
                Text(
                  'Signing anything else produces no result. That is the app '
                  'working correctly, not a fault.',
                  style: AppText.body,
                ),
              ],
            ),
          ),
          const SizedBox(height: Spacing.lg),
          if (entries == null)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: Spacing.xxl),
              child: Center(child: CircularProgressIndicator()),
            )
          else ...<Widget>[
            SectionLabel('${entries.length} words'),
            for (final entry in entries) ...<Widget>[
              _VocabularyRow(entry: entry),
              const SizedBox(height: Spacing.xs),
            ],
          ],
        ],
      ),
    );
  }
}

class _VocabularyRow extends StatelessWidget {
  const _VocabularyRow({required this.entry});

  final VocabularyEntry entry;

  @override
  Widget build(BuildContext context) {

    final strut = AppText.displayStrut(TypeScale.title);
    return GlassListRow(
      title: Text(
        entry.displayEnglish,
        style: AppText.title,
        strutStyle: strut,
      ),
      subtitle: entry.hasAmharic
          ? Text(
              entry.amharic,
              style: AppText.ethiopic(
                AppText.title.copyWith(color: AppColors.contentSecondary),
              ),
              strutStyle: strut,
            )
          : Text(
              'Amharic form not available yet',
              style: AppText.caption.copyWith(
                color: AppColors.stateUncertain,
              ),
              strutStyle: strut,
            ),
    );
  }
}
