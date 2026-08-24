import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/tokens.dart';
import 'package:sign_language_app/design/typography.dart';
import 'package:sign_language_app/models/recognition_result.dart';
import 'package:sign_language_app/widgets/display_word_block.dart';

void main() {

  const String water = 'ውሃ';
  const String yes = 'አዎ';
  const String thankYou = 'አመሰግናለሁ';
  const String sleepy = 'እንቅልፌ መጣ';

  const String veryLong = 'እንቅልፌ መጣ ሽንት ቤት ደህና ሁን ወንድ ልጅ';

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final bytes = await File(
      'assets/fonts/NotoSansEthiopic-VF.ttf',
    ).readAsBytes();
    await (FontLoader(AppFonts.ethiopicFamily)
          ..addFont(Future<ByteData>.value(bytes.buffer.asByteData())))
        .load();
  });

  double intrinsicWidth(String text, TextStyle style, StrutStyle strut) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      strutStyle: strut,
      textDirection: TextDirection.ltr,
      maxLines: 1,
      textScaler: TextScaler.noScaling,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return width;
  }

  double blockWidthAt(String english, String amharic, double fontSize) {
    final latin = AppText.displayAt(fontSize);
    final strut = AppText.displayStrut(fontSize);
    return math.max(
      intrinsicWidth(english, latin, strut),
      intrinsicWidth(amharic, AppText.ethiopic(latin), strut),
    );
  }

  Future<void> pumpBlock(
    WidgetTester tester, {
    required String english,
    required String amharic,
    double width = 328,
    ConfidenceLevel level = ConfidenceLevel.high,
    double maxFontSize = TypeScale.display,
    TextScaler textScaler = TextScaler.noScaling,
  }) async {
    await tester.pumpWidget(
      MediaQuery(
        data: MediaQueryData(textScaler: textScaler),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: Center(

            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                SizedBox(
                  width: width,
                  child: DisplayWordBlock(
                    english: english,
                    amharic: amharic,
                    level: level,
                    maxFontSize: maxFontSize,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  RenderParagraph paragraph(WidgetTester tester, String text) =>
      tester.renderObject<RenderParagraph>(find.text(text));

  TextStyle styleOf(WidgetTester tester, String text) =>
      (paragraph(tester, text).text as TextSpan).style!;

  group('renders English and Amharic together', () {
    testWidgets('both lines are present in one block', (tester) async {
      await pumpBlock(tester, english: 'water', amharic: water);

      expect(find.text('water'), findsOneWidget);
      expect(find.text(water), findsOneWidget);

      expect(
        find.descendant(
          of: find.byType(DisplayWordBlock),
          matching: find.byType(Text),
        ),
        findsNWidgets(2),
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('the Amharic line sits below the English line', (tester) async {
      await pumpBlock(tester, english: 'water', amharic: water);

      expect(
        tester.getTopLeft(find.text(water)).dy,
        greaterThan(tester.getTopLeft(find.text('water')).dy),
      );
    });

    testWidgets('an empty Amharic form is not faked with the English string', (
      tester,
    ) async {

      await pumpBlock(tester, english: 'night', amharic: '');

      expect(find.text('night'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('the accessibility label carries both languages', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'water', amharic: water);

      final labels = tester
          .widgetList<Semantics>(
            find.descendant(
              of: find.byType(DisplayWordBlock),
              matching: find.byType(Semantics),
            ),
          )
          .map((Semantics s) => s.properties.label)
          .whereType<String>();
      expect(labels, contains('water. $water.'));
    });

    testWidgets('a LOW-confidence word is announced as uncertain', (
      tester,
    ) async {
      await pumpBlock(
        tester,
        english: 'water',
        amharic: water,
        level: ConfidenceLevel.low,
      );

      final labels = tester
          .widgetList<Semantics>(
            find.descendant(
              of: find.byType(DisplayWordBlock),
              matching: find.byType(Semantics),
            ),
          )
          .map((Semantics s) => s.properties.label)
          .whereType<String>();
      expect(labels, contains('water. $water. Uncertain.'));
    });
  });

  group('Ethiopic renders with the bundled face, not a system fallback', () {
    testWidgets('the Amharic run names NotoSansEthiopic explicitly', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'thank you', amharic: thankYou);

      final amharicStyle = styleOf(tester, thankYou);
      expect(amharicStyle.fontFamily, AppFonts.ethiopicFamily);

      expect(amharicStyle.fontFamilyFallback, <String>[
        AppFonts.ethiopicFamily,
      ]);
    });

    testWidgets('the bundled face actually shapes the glyphs', (tester) async {

      final size = TypeScale.display;
      final withNoto = intrinsicWidth(
        thankYou,
        AppText.ethiopic(AppText.displayAt(size)),
        AppText.displayStrut(size),
      );
      final withoutFamily = intrinsicWidth(
        thankYou,
        AppText.displayAt(size).copyWith(letterSpacing: 0),
        AppText.displayStrut(size),
      );

      expect(withNoto, greaterThan(0));
      expect(
        (withNoto - withoutFamily).abs(),
        greaterThan(1),
        reason:
            'Ethiopic measured identically with and without the bundled '
            'family, so the NotoSansEthiopic face is not being applied.',
      );
    });

    testWidgets('the Latin run keeps its own family and its own tracking', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'thank you', amharic: thankYou);

      final latinStyle = styleOf(tester, 'thank you');
      expect(latinStyle.fontFamily, AppFonts.latinFamily);

      expect(latinStyle.letterSpacing, lessThan(0));
      expect(styleOf(tester, thankYou).letterSpacing, 0);
    });
  });

  group('auto-shrink ladder 72 -> 60 -> 48 -> 40', () {
    test('the ladder is exactly the four steps the spec names', () {
      expect(TypeScale.displayLadder, <double>[72, 60, 48, 40]);
      expect(TypeScale.displayLadder.first, TypeScale.display);
      expect(TypeScale.displayLadder.last, TypeScale.displaySmall);
    });

    test('a word with room to spare stays at the top of the ladder', () {
      expect(
        DisplayWordBlock.resolveFontSize(
          english: 'yes',
          amharic: yes,
          maxWidth: 4000,
          maxFontSize: TypeScale.display,
          textScaler: TextScaler.noScaling,
        ),
        TypeScale.display,
      );
    });

    test('each rung is taken exactly when the rung above no longer fits', () {

      const List<double> ladder = TypeScale.displayLadder;
      for (var i = 0; i < ladder.length - 1; i++) {
        final justTooNarrow = blockWidthAt('thank you', thankYou, ladder[i]) - 1;
        expect(
          DisplayWordBlock.resolveFontSize(
            english: 'thank you',
            amharic: thankYou,
            maxWidth: justTooNarrow,
            maxFontSize: TypeScale.display,
            textScaler: TextScaler.noScaling,
          ),
          ladder[i + 1],
          reason:
              'a width just under what ${ladder[i]}sp needs should step down '
              'exactly one rung, to ${ladder[i + 1]}sp',
        );
      }
    });

    test('the ladder bottoms out at 40 and never goes below it', () {
      expect(
        DisplayWordBlock.resolveFontSize(
          english: 'thank you',
          amharic: veryLong,
          maxWidth: 40,
          maxFontSize: TypeScale.display,
          textScaler: TextScaler.noScaling,
        ),
        TypeScale.displaySmall,
      );
    });

    test('resolveFontSize only ever returns a step on the ladder', () {
      for (var width = 40.0; width <= 900; width += 7) {
        final size = DisplayWordBlock.resolveFontSize(
          english: 'thank you',
          amharic: thankYou,
          maxWidth: width,
          maxFontSize: TypeScale.display,
          textScaler: TextScaler.noScaling,
        );
        expect(
          TypeScale.displayLadder,
          contains(size),
          reason: 'width $width produced off-ladder size $size',
        );
      }
    });

    test('every rung on the ladder is reachable', () {
      final reached = <double>{};
      for (var width = 40.0; width <= 900; width += 3) {
        reached.add(
          DisplayWordBlock.resolveFontSize(
            english: 'thank you',
            amharic: thankYou,
            maxWidth: width,
            maxFontSize: TypeScale.display,
            textScaler: TextScaler.noScaling,
          ),
        );
      }
      expect(reached, TypeScale.displayLadder.toSet());
    });

    test('shrinking is monotonic in the available width', () {
      double previous = 0;
      for (var width = 40.0; width <= 900; width += 5) {
        final size = DisplayWordBlock.resolveFontSize(
          english: 'thank you',
          amharic: thankYou,
          maxWidth: width,
          maxFontSize: TypeScale.display,
          textScaler: TextScaler.noScaling,
        );
        expect(size, greaterThanOrEqualTo(previous));
        previous = size;
      }
    });

    testWidgets('a longer word renders smaller on the same surface', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'water', amharic: water);
      final shortWordSize = styleOf(tester, water).fontSize!;

      await pumpBlock(tester, english: 'thank you', amharic: thankYou);
      final longWordSize = styleOf(tester, thankYou).fontSize!;

      expect(longWordSize, lessThan(shortWordSize));
      expect(TypeScale.displayLadder, contains(shortWordSize));
      expect(TypeScale.displayLadder, contains(longWordSize));
    });

    testWidgets('below the floor it wraps rather than shrinking further', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'thank you', amharic: veryLong);

      final rendered = paragraph(tester, veryLong);
      expect(styleOf(tester, veryLong).fontSize, TypeScale.displaySmall);
      expect(rendered.softWrap, isTrue);
      expect(rendered.maxLines, isNull);

      expect(
        rendered.size.height,
        greaterThan(TypeScale.displaySmall * TypeScale.displayLineHeight),
      );
      expect(rendered.didExceedMaxLines, isFalse);
      expect(tester.takeException(), isNull);
    });

    testWidgets('Self View caps the ladder at the 40sp secondary size', (
      tester,
    ) async {

      await pumpBlock(
        tester,
        english: 'yes',
        amharic: yes,
        maxFontSize: TypeScale.displaySmall,
      );

      expect(styleOf(tester, yes).fontSize, TypeScale.displaySmall);
    });
  });

  group('never ellipsizes — the word is the entire payload', () {
    testWidgets('both lines resolve to TextOverflow.visible', (tester) async {
      await pumpBlock(tester, english: 'thank you', amharic: veryLong);

      for (final text in <String>['thank you', veryLong]) {
        final rendered = paragraph(tester, text);
        expect(rendered.overflow, TextOverflow.visible);
        expect(rendered.overflow, isNot(TextOverflow.ellipsis));
      }
    });

    testWidgets('no Text widget in the block asks for an ellipsis', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'thank you', amharic: veryLong);

      final texts = tester.widgetList<Text>(
        find.descendant(
          of: find.byType(DisplayWordBlock),
          matching: find.byType(Text),
        ),
      );
      expect(texts, isNotEmpty);
      for (final text in texts) {
        expect(text.overflow, isNot(TextOverflow.ellipsis));
        expect(text.style?.overflow, isNot(TextOverflow.ellipsis));
      }
    });

    testWidgets('the full string survives — no truncation, no ellipsis glyph', (
      tester,
    ) async {
      await pumpBlock(
        tester,
        english: 'thank you',
        amharic: veryLong,
        width: 240,
      );

      final plain = paragraph(tester, veryLong).text.toPlainText();
      expect(plain, veryLong);
      expect(plain, isNot(contains('…')));
      expect(plain, isNot(contains('...')));
      expect(paragraph(tester, veryLong).didExceedMaxLines, isFalse);
      expect(paragraph(tester, 'thank you').didExceedMaxLines, isFalse);
    });

    testWidgets(
      'still does not ellipsize at 200% OS font scale on a narrow surface',
      (tester) async {

        await pumpBlock(
          tester,
          english: 'yes',
          amharic: thankYou,
          width: 240,
          textScaler: const TextScaler.linear(2),
        );

        for (final text in <String>['yes', thankYou]) {
          final rendered = paragraph(tester, text);
          expect(rendered.overflow, TextOverflow.visible);
          expect(rendered.didExceedMaxLines, isFalse);
          expect(rendered.text.toPlainText(), text);
        }
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('a LOW-confidence word is not ellipsized either', (
      tester,
    ) async {
      await pumpBlock(
        tester,
        english: 'thank you',
        amharic: thankYou,
        level: ConfidenceLevel.low,
      );

      expect(paragraph(tester, thankYou).overflow, TextOverflow.visible);
      expect(paragraph(tester, thankYou).didExceedMaxLines, isFalse);
      expect(paragraph(tester, 'thank you').didExceedMaxLines, isFalse);
    });
  });

  group('forced strut — mixed Latin + Ethiopic cannot jump vertically', () {
    testWidgets('both lines share one forced strut', (tester) async {
      await pumpBlock(tester, english: 'water', amharic: water);

      final fontSize = styleOf(tester, water).fontSize!;
      for (final text in <String>['water', water]) {
        final strut = paragraph(tester, text).strutStyle!;
        expect(strut.forceStrutHeight, isTrue);
        expect(strut.fontSize, fontSize);
        expect(strut.height, TypeScale.displayLineHeight);
        expect(strut.fontFamily, AppFonts.ethiopicFamily);
        expect(strut.leading, 0);
      }
    });

    testWidgets('the Latin line and the Ethiopic line are the same height', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'water', amharic: water);

      expect(
        paragraph(tester, water).size.height,
        paragraph(tester, 'water').size.height,
      );
    });

    testWidgets('line height is the strut value, not the face value', (
      tester,
    ) async {
      await pumpBlock(tester, english: 'water', amharic: water);

      final fontSize = styleOf(tester, water).fontSize!;
      final strutted = paragraph(tester, water).size.height;
      expect(strutted, closeTo(AppText.lineHeightFor(fontSize), 0.5));

      final natural = TextPainter(
        text: TextSpan(
          text: water,
          style: TextStyle(
            fontFamily: AppFonts.ethiopicFamily,
            fontFamilyFallback: AppFonts.ethiopicFallback,
            fontSize: fontSize,
            fontWeight: FontWeight.w700,
          ),
        ),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout();
      final naturalHeight = natural.height;
      natural.dispose();
      expect(
        (naturalHeight - strutted).abs(),
        greaterThan(0.5),
        reason:
            'the Ethiopic face already has the strut height, so this test '
            'would pass without the strut and proves nothing',
      );
    });

    testWidgets('the Ethiopic line sits exactly one strut line below the '
        'Latin one', (tester) async {

      await pumpBlock(tester, english: 'water', amharic: water);

      final fontSize = styleOf(tester, water).fontSize!;
      expect(
        tester.getTopLeft(find.text(water)).dy -
            tester.getTopLeft(find.text('water')).dy,
        closeTo(AppText.lineHeightFor(fontSize) + Spacing.xs, 0.5),
      );
    });

    testWidgets('swapping the Amharic word at a fixed rung shifts neither '
        'line', (tester) async {
      await pumpBlock(tester, english: 'water', amharic: water);
      final englishTop = tester.getTopLeft(find.text('water')).dy;
      final amharicTop = tester.getTopLeft(find.text(water)).dy;
      final fontSize = styleOf(tester, water).fontSize!;

      await pumpBlock(tester, english: 'water', amharic: yes);

      expect(styleOf(tester, yes).fontSize, fontSize);
      expect(tester.getTopLeft(find.text('water')).dy, englishTop);
      expect(tester.getTopLeft(find.text(yes)).dy, amharicTop);
    });

    testWidgets('a ladder step change is absorbed by the reserved slot, not '
        'by resizing the block', (tester) async {
      await pumpBlock(tester, english: 'water', amharic: water);
      final firstHeight = tester.getSize(find.byType(DisplayWordBlock)).height;
      final firstFontSize = styleOf(tester, water).fontSize!;

      await pumpBlock(tester, english: 'sleepy', amharic: sleepy);

      expect(
        styleOf(tester, sleepy).fontSize,
        isNot(firstFontSize),
        reason:
            'these two words must land on different rungs or this test '
            'asserts nothing',
      );
      expect(tester.getSize(find.byType(DisplayWordBlock)).height, firstHeight);
    });

    testWidgets('the reserved slot holds its height across confidence bands', (
      tester,
    ) async {

      final expectedSlot =
          TypeScale.display * TypeScale.displayLineHeight * 2 + Spacing.xs;

      await pumpBlock(tester, english: 'yes', amharic: yes);
      final highHeight = tester.getSize(find.byType(DisplayWordBlock)).height;
      expect(highHeight, greaterThanOrEqualTo(expectedSlot - 0.01));

      await pumpBlock(
        tester,
        english: 'yes',
        amharic: yes,
        level: ConfidenceLevel.low,
      );
      expect(tester.getSize(find.byType(DisplayWordBlock)).height, highHeight);
    });
  });
}
