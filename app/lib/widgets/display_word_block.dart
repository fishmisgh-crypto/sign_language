library;

import 'package:flutter/widgets.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../models/recognition_result.dart';

class DisplayWordBlock extends StatelessWidget {
  const DisplayWordBlock({
    super.key,
    required this.english,
    required this.amharic,
    this.level = ConfidenceLevel.high,
    this.maxFontSize = TypeScale.display,
    this.reserveSlot = true,
    this.textAlign = TextAlign.center,
  });

  final String english;

  final String amharic;

  final ConfidenceLevel level;

  final double maxFontSize;

  final bool reserveSlot;

  final TextAlign textAlign;

  static Color colorFor(ConfidenceLevel level) => level == ConfidenceLevel.low
      ? AppColors.contentPrimary.withValues(
          alpha: AppColors.lowConfidenceOpacity,
        )
      : AppColors.contentPrimary;

  static double resolveFontSize({
    required String english,
    required String amharic,
    required double maxWidth,
    required double maxFontSize,
    required TextScaler textScaler,
  }) {
    final ladder = <double>[
      for (final step in TypeScale.displayLadder)
        if (step <= maxFontSize) step,
    ];
    if (ladder.isEmpty) ladder.add(maxFontSize);
    for (final size in ladder) {
      final latin = AppText.displayAt(size);
      final ethiopic = AppText.ethiopic(latin);
      final strut = AppText.displayStrut(size);
      final fits =
          _intrinsicWidth(english, latin, strut, textScaler) <= maxWidth &&
          _intrinsicWidth(amharic, ethiopic, strut, textScaler) <= maxWidth;
      if (fits) return size;
    }
    return ladder.last;
  }

  static double _intrinsicWidth(
    String text,
    TextStyle style,
    StrutStyle strut,
    TextScaler textScaler,
  ) {
    if (text.isEmpty) return 0;
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      strutStyle: strut,
      textDirection: TextDirection.ltr,
      maxLines: 1,
      textScaler: textScaler,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return width;
  }

  @override
  Widget build(BuildContext context) {
    final textScaler = MediaQuery.textScalerOf(context);
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final maxWidth = constraints.maxWidth.isFinite
            ? constraints.maxWidth
            : MediaQuery.sizeOf(context).width;
        final fontSize = resolveFontSize(
          english: english,
          amharic: amharic,
          maxWidth: maxWidth,
          maxFontSize: maxFontSize,
          textScaler: textScaler,
        );

        final wrapped =
            _intrinsicWidth(
                  english,
                  AppText.displayAt(fontSize),
                  AppText.displayStrut(fontSize),
                  textScaler,
                ) >
                maxWidth ||
            _intrinsicWidth(
                  amharic,
                  AppText.ethiopic(AppText.displayAt(fontSize)),
                  AppText.displayStrut(fontSize),
                  textScaler,
                ) >
                maxWidth;

        final colour = colorFor(level);
        final latin = AppText.displayAt(fontSize).copyWith(color: colour);
        final ethiopic = AppText.ethiopic(latin);
        final strut = AppText.displayStrut(fontSize);

        final block = Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            _DisplayLine(
              text: english,
              style: _withUnderline(latin),
              strut: strut,
              textAlign: textAlign,
              softWrap: wrapped,
            ),
            const SizedBox(height: Spacing.xs),
            _DisplayLine(
              text: amharic,
              style: _withUnderline(ethiopic),
              strut: strut,
              textAlign: textAlign,
              softWrap: wrapped,
            ),
          ],
        );

        final labelled = Semantics(
          container: true,
          label: level == ConfidenceLevel.low
              ? '$english. $amharic. Uncertain.'
              : '$english. $amharic.',
          excludeSemantics: true,
          child: block,
        );

        if (!reserveSlot) return labelled;

        final slot =
            textScaler.scale(maxFontSize) * TypeScale.displayLineHeight * 2 +
            Spacing.xs;
        return ConstrainedBox(
          constraints: BoxConstraints(minHeight: slot),
          child: Center(child: labelled),
        );
      },
    );
  }

  TextStyle _withUnderline(TextStyle base) => level == ConfidenceLevel.low
      ? base.copyWith(
          decoration: TextDecoration.underline,
          decorationStyle: TextDecorationStyle.dotted,
          decorationColor: AppColors.stateUncertain,
          decorationThickness: 2,
        )
      : base;
}

class _DisplayLine extends StatelessWidget {
  const _DisplayLine({
    required this.text,
    required this.style,
    required this.strut,
    required this.textAlign,
    required this.softWrap,
  });

  final String text;
  final TextStyle style;
  final StrutStyle strut;
  final TextAlign textAlign;
  final bool softWrap;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: style,
      strutStyle: strut,
      textAlign: textAlign,
      softWrap: softWrap,
      maxLines: softWrap ? null : 1,

      overflow: TextOverflow.visible,
    );
  }
}
