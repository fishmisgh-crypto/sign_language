import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/theme.dart';
import 'package:sign_language_app/design/tokens.dart';
import 'package:sign_language_app/models/recognition_result.dart';
import 'package:sign_language_app/widgets/listening_indicator.dart';
import 'package:sign_language_app/widgets/result_panel.dart';

void main() {
  void usePhoneSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
  }

  Future<void> pump(
    WidgetTester tester,
    Widget child, {
    required bool reducedMotion,
  }) async {
    usePhoneSurface(tester);
    final app = MaterialApp(
      theme: AppTheme.dark,
      home: Scaffold(body: Center(child: child)),
    );
    await tester.pumpWidget(
      reducedMotion
          ? MediaQuery(
              data: const MediaQueryData(disableAnimations: true),
              child: app,
            )
          : app,
    );
    await tester.pump();
  }

  group('the listening indicator stops moving but stays readable', () {
    testWidgets('with reduced motion off, the pulse runs', (tester) async {

      await pump(tester, const ListeningIndicator(), reducedMotion: false);

      expect(
        tester.binding.hasScheduledFrame,
        isTrue,
        reason: 'the listening pulse is not running at all',
      );

      await tester.pumpWidget(const SizedBox());
    });

    testWidgets('with reduced motion on, nothing animates', (tester) async {
      await pump(tester, const ListeningIndicator(), reducedMotion: true);

      expect(
        tester.binding.hasScheduledFrame,
        isFalse,
        reason: 'the listening pulse is still animating under "Remove '
            'animations"',
      );
    });

    testWidgets('and the state is still legible with nothing moving', (
      tester,
    ) async {

      await pump(tester, const ListeningIndicator(), reducedMotion: true);

      expect(find.text('Listening'), findsOneWidget);
      expect(find.byType(CustomPaint), findsWidgets);
      expect(tester.takeException(), isNull);
    });

    testWidgets('the indicator paints identically across time when reduced', (
      tester,
    ) async {
      await pump(tester, const ListeningIndicator(), reducedMotion: true);
      final before = tester.getSize(find.byType(ListeningIndicator));

      await tester.pump(const Duration(milliseconds: 1600));

      expect(tester.binding.hasScheduledFrame, isFalse);
      expect(tester.getSize(find.byType(ListeningIndicator)), before);
      expect(find.text('Listening'), findsOneWidget);
    });

    testWidgets('a determinate capture window does not also pulse', (
      tester,
    ) async {

      await pump(
        tester,
        const ListeningIndicator(progress: 0.45),
        reducedMotion: false,
      );

      expect(tester.binding.hasScheduledFrame, isFalse);
      await tester.pumpWidget(const SizedBox());
    });

    testWidgets('progress is announced, not only drawn', (tester) async {
      await pump(
        tester,
        const ListeningIndicator(progress: 0.45),
        reducedMotion: true,
      );

      final semantics = tester
          .widgetList<Semantics>(
            find.descendant(
              of: find.byType(ListeningIndicator),
              matching: find.byType(Semantics),
            ),
          )
          .map((Semantics s) => s.properties.label)
          .whereType<String>();
      expect(semantics, contains('Listening, 45 percent'));
    });
  });

  group('the reduced-motion tokens say what the spec says', () {

    Future<Map<String, Object>> probe(
      WidgetTester tester, {
      required bool reduced,
    }) async {
      late Map<String, Object> values;
      await tester.pumpWidget(
        MediaQuery(
          data: MediaQueryData(disableAnimations: reduced),
          child: Builder(
            builder: (BuildContext context) {
              values = <String, Object>{
                'of': ReducedMotion.of(context),
                'transform': ReducedMotion.transform(context, Motion.slow),
                'fadeResult': ReducedMotion.fade(context, Motion.result),
                'fadeShort': ReducedMotion.fade(
                  context,
                  const Duration(milliseconds: 40),
                ),
              };
              return const SizedBox();
            },
          ),
        ),
      );
      return values;
    }

    testWidgets('the setting is read from the platform MediaQuery', (
      tester,
    ) async {
      expect((await probe(tester, reduced: true))['of'], isTrue);
      expect((await probe(tester, reduced: false))['of'], isFalse);
    });

    testWidgets('rule 1 — transform durations collapse to zero', (
      tester,
    ) async {
      expect((await probe(tester, reduced: true))['transform'], Duration.zero);
      expect((await probe(tester, reduced: false))['transform'], Motion.slow);
    });

    testWidgets('rule 2 — the cross-fade is capped, never removed', (
      tester,
    ) async {
      final reduced = await probe(tester, reduced: true);

      expect(reduced['fadeResult'], Motion.reducedFadeCap);
      expect(reduced['fadeResult'], greaterThan(Duration.zero));
      expect(
        (await probe(tester, reduced: false))['fadeResult'],
        Motion.result,
      );
    });

    testWidgets('a fade already shorter than the cap is left alone', (
      tester,
    ) async {

      expect(
        (await probe(tester, reduced: true))['fadeShort'],
        const Duration(milliseconds: 40),
      );
    });

    test('the cap is 100ms and the pulse period is slow and calm', () {
      expect(Motion.reducedFadeCap, const Duration(milliseconds: 100));

      expect(Motion.pulse, const Duration(milliseconds: 1600));

      expect(Motion.instant, lessThanOrEqualTo(Motion.reducedFadeCap));
    });
  });

  group('a result still arrives under reduced motion', () {
    const RecognitionResult first = RecognitionResult.withLevel(
      label: 'water',
      confidence: 0.91,
      level: ConfidenceLevel.high,
    );
    const RecognitionResult second = RecognitionResult.withLevel(
      label: 'food',
      confidence: 0.88,
      level: ConfidenceLevel.high,
    );

    Future<void> pumpReveal(
      WidgetTester tester,
      RecognitionResult result,
      String amharic, {
      required bool reducedMotion,
    }) async {
      usePhoneSurface(tester);
      final app = MaterialApp(
        theme: AppTheme.dark,
        home: Scaffold(
          body: Center(
            child: ResultReveal(
              revealKey: result.label,
              child: ResultPanel(
                result: result,
                amharic: amharic,
                maxFontSize: 40,
              ),
            ),
          ),
        ),
      );
      await tester.pumpWidget(
        reducedMotion
            ? MediaQuery(
                data: const MediaQueryData(disableAnimations: true),
                child: app,
              )
            : app,
      );
      await tester.pump();
    }

    testWidgets('the first result is shown, not suppressed', (tester) async {

      await pumpReveal(tester, first, 'ውሃ', reducedMotion: true);
      await tester.pump(const Duration(milliseconds: 300));

      expect(tester.takeException(), isNull);
      expect(find.text('water'), findsOneWidget);
      expect(find.text('ውሃ'), findsOneWidget);
    });

    testWidgets('a replacement result still lands', (tester) async {
      await pumpReveal(tester, first, 'ውሃ', reducedMotion: true);
      await tester.pump(const Duration(milliseconds: 300));

      await pumpReveal(tester, second, 'ምግብ', reducedMotion: true);
      await tester.pump(const Duration(milliseconds: 300));

      expect(tester.takeException(), isNull);
      expect(find.text('food'), findsOneWidget);
      expect(find.text('ምግብ'), findsOneWidget);
      expect(find.text('water'), findsNothing);
    });

    testWidgets('the reveal settles rather than animating forever', (
      tester,
    ) async {
      await pumpReveal(tester, first, 'ውሃ', reducedMotion: true);
      await tester.pump(const Duration(milliseconds: 300));

      expect(tester.binding.hasScheduledFrame, isFalse);
    });

    testWidgets('with motion enabled the reveal still ends up fully opaque', (
      tester,
    ) async {
      await pumpReveal(tester, first, 'ውሃ', reducedMotion: false);
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('water'), findsOneWidget);
      final opacities = tester
          .widgetList<Opacity>(
            find.descendant(
              of: find.byType(ResultReveal),
              matching: find.byType(Opacity),
            ),
          )
          .map((Opacity o) => o.opacity);
      for (final opacity in opacities) {
        expect(opacity, closeTo(1, 0.001));
      }
    });
  });
}
