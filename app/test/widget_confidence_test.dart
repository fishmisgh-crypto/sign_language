import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/theme.dart';
import 'package:sign_language_app/design/tokens.dart';
import 'package:sign_language_app/design/typography.dart';
import 'package:sign_language_app/models/recognition_result.dart';
import 'package:sign_language_app/models/recognition_state.dart';
import 'package:sign_language_app/screens/recognition_view_controller.dart';
import 'package:sign_language_app/screens/self_view_screen.dart';
import 'package:sign_language_app/services/landmark_service.dart'
    show CameraFacing;
import 'package:sign_language_app/services/mock_recognition_service.dart';
import 'package:sign_language_app/widgets/display_word_block.dart';
import 'package:sign_language_app/widgets/result_panel.dart';
import 'package:sign_language_app/widgets/status_chip.dart';

void main() {
  const RecognitionResult high = RecognitionResult.withLevel(
    label: 'water',
    confidence: 0.91,
    level: ConfidenceLevel.high,
    labelIndex: 6,
  );
  const RecognitionResult low = RecognitionResult.withLevel(
    label: 'hungry',
    confidence: 0.58,
    level: ConfidenceLevel.low,
    labelIndex: 10,
  );
  const String highAmharic = 'ውሃ';
  const String lowAmharic = 'ራበኝ';

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final bytes = await File(
      'assets/fonts/NotoSansEthiopic-VF.ttf',
    ).readAsBytes();
    await (FontLoader(AppFonts.ethiopicFamily)
          ..addFont(Future<ByteData>.value(bytes.buffer.asByteData())))
        .load();
  });

  void usePhoneSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
  }

  Future<void> pumpPanel(
    WidgetTester tester,
    RecognitionResult result,
    String amharic, {
    VoidCallback? onSpeakAnyway,
  }) async {
    usePhoneSurface(tester);
    final panel = ResultPanel(
      result: result,
      amharic: amharic,
      maxFontSize: TypeScale.displaySmall,
      onSpeakAnyway: onSpeakAnyway,
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.dark,
        home: Scaffold(
          body: Center(

            child: SizedBox(height: 560, child: panel),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
  }

  Finder leadingUncertaintyRule() => find.byWidgetPredicate(
    (Widget w) =>
        (w is Container &&
            w.constraints?.maxWidth == 4 &&
            w.decoration is BoxDecoration &&
            (w.decoration! as BoxDecoration).color == AppColors.stateUncertain) ||
        (w is DecoratedBox &&
            w.decoration is BoxDecoration &&
            (w.decoration as BoxDecoration).color == AppColors.stateUncertain &&

            (w.decoration as BoxDecoration).border == null),
  );

  TextStyle wordStyle(WidgetTester tester, String text) =>
      (tester.renderObject<RenderParagraph>(find.text(text)).text as TextSpan)
          .style!;

  Map<String, Object?> nonColourCues(WidgetTester tester, String word) {
    final chipIcons = tester
        .widgetList<Icon>(
          find.descendant(
            of: find.byType(StatusChip),
            matching: find.byType(Icon),
          ),
        )
        .map((Icon i) => i.icon)
        .toList();
    final chipLabels = tester
        .widgetList<Text>(
          find.descendant(
            of: find.byType(StatusChip),
            matching: find.byType(Text),
          ),
        )
        .map((Text t) => t.data)
        .toList();
    return <String, Object?>{
      'icon shape': chipIcons,
      'label text': chipLabels,
      'leading border rule': leadingUncertaintyRule().evaluate().isNotEmpty,
      'word underline': wordStyle(tester, word).decoration,
      'speak-anyway affordance': find
          .text(SpeakAnywayButton.label)
          .evaluate()
          .isNotEmpty,
    };
  }

  group('HIGH confidence — the result is shown', () {
    testWidgets('the word appears in both languages', (tester) async {
      await pumpPanel(tester, high, highAmharic);

      expect(find.text('water'), findsOneWidget);
      expect(find.text(highAmharic), findsOneWidget);
      expect(find.byType(DisplayWordBlock), findsOneWidget);
    });

    testWidgets('it is chipped "Recognized", with a filled check', (
      tester,
    ) async {
      await pumpPanel(tester, high, highAmharic);

      expect(
        find.text(StatusChip.defaultLabelFor(StatusChipKind.recognized)),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byType(StatusChip),
          matching: find.byIcon(Icons.check_circle),
        ),
        findsOneWidget,
      );
    });

    testWidgets('it carries none of the uncertainty treatment', (tester) async {
      await pumpPanel(tester, high, highAmharic);

      expect(find.text(SpeakAnywayButton.label), findsNothing);
      expect(leadingUncertaintyRule(), findsNothing);
      expect(
        wordStyle(tester, 'water').decoration,
        isNot(TextDecoration.underline),
      );
    });

    testWidgets('no percentage is ever shown', (tester) async {

      await pumpPanel(tester, high, highAmharic);

      expect(find.textContaining('%'), findsNothing);
      expect(find.textContaining('0.91'), findsNothing);
      expect(find.textContaining('91'), findsNothing);
    });

    testWidgets('a HIGH panel lays out under a loose height, as the screens '
        'give it', (tester) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.dark,
          home: const Scaffold(
            body: Column(
              children: <Widget>[
                ResultPanel(
                  result: high,
                  amharic: highAmharic,
                  maxFontSize: TypeScale.displaySmall,
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pump();

      expect(tester.takeException(), isNull);
      expect(find.text('water'), findsOneWidget);
    });
  });

  group('LOW confidence — shown, marked uncertain, never spoken on its own', () {
    testWidgets('the word is still shown in both languages', (tester) async {
      await pumpPanel(tester, low, lowAmharic);

      expect(find.text('hungry'), findsOneWidget);
      expect(find.text(lowAmharic), findsOneWidget);
    });

    testWidgets('it is marked uncertain in words, not only in colour', (
      tester,
    ) async {
      await pumpPanel(tester, low, lowAmharic);

      expect(
        find.text(StatusChip.defaultLabelFor(StatusChipKind.uncertain)),
        findsOneWidget,
      );
      expect(
        StatusChip.defaultLabelFor(StatusChipKind.uncertain),
        'Not sure — sign again',
      );
    });

    testWidgets('the chip icon is hollow, not filled', (tester) async {
      await pumpPanel(tester, low, lowAmharic);

      expect(
        find.descendant(
          of: find.byType(StatusChip),
          matching: find.byIcon(Icons.help_outline),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byType(StatusChip),
          matching: find.byIcon(Icons.check_circle),
        ),
        findsNothing,
      );
    });

    testWidgets('it offers "Speak anyway"', (tester) async {
      await pumpPanel(tester, low, lowAmharic);

      expect(find.byType(SpeakAnywayButton), findsOneWidget);
      expect(find.text(SpeakAnywayButton.label), findsOneWidget);
    });

    testWidgets('"Speak anyway" is a real, tappable route to speech', (
      tester,
    ) async {
      var spoken = 0;
      await pumpPanel(tester, low, lowAmharic, onSpeakAnyway: () => spoken++);

      await tester.tap(find.text(SpeakAnywayButton.label));
      await tester.pump();

      expect(spoken, 1);
    });

    testWidgets('with no speech engine wired the button is disabled, not '
        'hidden', (tester) async {

      await pumpPanel(tester, low, lowAmharic);

      expect(find.byType(SpeakAnywayButton), findsOneWidget);
      expect(
        tester
            .widget<SpeakAnywayButton>(find.byType(SpeakAnywayButton))
            .onPressed,
        isNull,
      );
    });

    testWidgets('"Speak anyway" meets the 48dp minimum touch target', (
      tester,
    ) async {
      await pumpPanel(tester, low, lowAmharic, onSpeakAnyway: () {});

      final size = tester.getSize(find.byType(SpeakAnywayButton));
      expect(size.height, greaterThanOrEqualTo(Spacing.minTouchTarget));
      expect(size.width, greaterThanOrEqualTo(Spacing.minTouchTarget));
    });

    testWidgets('the word carries the dotted underline channel', (
      tester,
    ) async {
      await pumpPanel(tester, low, lowAmharic);

      for (final text in <String>['hungry', lowAmharic]) {
        final style = wordStyle(tester, text);
        expect(style.decoration, TextDecoration.underline);
        expect(style.decorationStyle, TextDecorationStyle.dotted);
      }
    });

    testWidgets('the panel carries the 4dp leading uncertainty rule', (
      tester,
    ) async {
      await pumpPanel(tester, low, lowAmharic);

      expect(leadingUncertaintyRule(), findsOneWidget);

      expect(tester.getSize(leadingUncertaintyRule()).width, 4.0);
    });
  });

  group('the display word is never coloured by confidence', () {
    test('colorFor returns the same hue in both bands', () {
      final highColour = DisplayWordBlock.colorFor(ConfidenceLevel.high);
      final lowColour = DisplayWordBlock.colorFor(ConfidenceLevel.low);

      expect(lowColour.r, highColour.r);
      expect(lowColour.g, highColour.g);
      expect(lowColour.b, highColour.b);

      expect(lowColour.a, closeTo(AppColors.lowConfidenceOpacity, 0.01));
    });

    test('neither band uses a chromatic state token for the word', () {
      for (final level in <ConfidenceLevel>[
        ConfidenceLevel.high,
        ConfidenceLevel.low,
      ]) {
        final colour = DisplayWordBlock.colorFor(level);
        expect(colour.r, AppColors.contentPrimary.r);
        expect(colour.g, AppColors.contentPrimary.g);
        expect(colour.b, AppColors.contentPrimary.b);
        for (final forbidden in <Color>[
          AppColors.stateUncertain,
          AppColors.stateError,
          AppColors.accentLive,
        ]) {
          expect(
            <double>[colour.r, colour.g, colour.b],
            isNot(<double>[forbidden.r, forbidden.g, forbidden.b]),
          );
        }
      }
    });

    testWidgets('the rendered word uses the identical colour token in HIGH '
        'and LOW', (tester) async {
      await pumpPanel(tester, high, highAmharic);
      final highColour = wordStyle(tester, 'water').color!;

      await pumpPanel(tester, low, lowAmharic);
      final lowColour = wordStyle(tester, 'hungry').color!;

      expect(lowColour.r, highColour.r);
      expect(lowColour.g, highColour.g);
      expect(lowColour.b, highColour.b);
    });

    testWidgets('both lines of the word share that one colour', (
      tester,
    ) async {
      await pumpPanel(tester, low, lowAmharic);

      expect(wordStyle(tester, lowAmharic).color, wordStyle(tester, 'hungry').color);
    });
  });

  group('confidence is distinguishable without colour', () {
    testWidgets('at least one non-colour cue differs between HIGH and LOW', (
      tester,
    ) async {
      await pumpPanel(tester, high, highAmharic);
      final highCues = nonColourCues(tester, 'water');

      await pumpPanel(tester, low, lowAmharic);
      final lowCues = nonColourCues(tester, 'hungry');

      final differing = <String>[
        for (final key in highCues.keys)
          if (highCues[key].toString() != lowCues[key].toString()) key,
      ];

      expect(
        differing,
        isNotEmpty,
        reason:
            'HIGH and LOW were separated by colour alone, which WCAG 2.2 '
            'section 1.4.1 forbids',
      );
    });

    testWidgets('in fact every section 2.4 non-colour channel differs', (
      tester,
    ) async {
      await pumpPanel(tester, high, highAmharic);
      final highCues = nonColourCues(tester, 'water');

      await pumpPanel(tester, low, lowAmharic);
      final lowCues = nonColourCues(tester, 'hungry');

      for (final key in highCues.keys) {
        expect(
          lowCues[key].toString(),
          isNot(highCues[key].toString()),
          reason: 'channel "$key" is identical in HIGH and LOW',
        );
      }
    });

    test('the chip icon shape and label alone separate the two bands', () {

      expect(
        StatusChip.iconFor(StatusChipKind.recognized),
        isNot(StatusChip.iconFor(StatusChipKind.uncertain)),
      );
      expect(
        StatusChip.defaultLabelFor(StatusChipKind.recognized),
        isNot(StatusChip.defaultLabelFor(StatusChipKind.uncertain)),
      );
    });
  });

  group('auto-speak — contract section 6, design dependency D4', () {

    MockRecognitionService serviceEmitting(RecognitionResult result) =>
        MockRecognitionService(
          loop: false,
          script: <MockStep>[
            MockStep(
              note: 'single ${result.level.name} emission',
              snapshot: RecognitionSnapshot(
                state: result.level == ConfidenceLevel.high
                    ? RecognitionState.highConfidence
                    : RecognitionState.lowConfidence,
                isNewEmission: true,
                result: result,
              ),
            ),
          ],
        );

    Future<List<RecognitionResult>> runController(
      RecognitionResult result, {
      required CameraFacing facing,
    }) async {
      final spoken = <RecognitionResult>[];
      final service = serviceEmitting(result);
      final controller = RecognitionViewController(
        service: service,
        facing: facing,
        onAutoSpeak: spoken.add,
        autoStart: false,
      );
      addTearDown(controller.dispose);

      service.advance();
      await Future<void>.delayed(Duration.zero);
      return spoken;
    }

    for (final facing in CameraFacing.values) {
      final view = facing == CameraFacing.front
          ? 'Self View'
          : 'Bystander View';

      test('$view auto-speaks a HIGH result, exactly once', () async {
        final spoken = await runController(high, facing: facing);

        expect(spoken, hasLength(1));
        expect(spoken.single.label, 'water');
      });

      test('$view does NOT auto-speak a LOW result', () async {
        final spoken = await runController(low, facing: facing);

        expect(
          spoken,
          isEmpty,
          reason:
              'a LOW-confidence word was announced aloud with no human '
              'decision — contract section 6 forbids it',
        );
      });
    }

    test('a re-confirmed HIGH result is not spoken a second time', () async {

      final spoken = <RecognitionResult>[];
      final service = MockRecognitionService(
        loop: false,
        script: const <MockStep>[
          MockStep(
            snapshot: RecognitionSnapshot(
              state: RecognitionState.highConfidence,
              isNewEmission: true,
              result: high,
            ),
          ),
          MockStep(
            snapshot: RecognitionSnapshot(
              state: RecognitionState.highConfidence,
              result: high,
            ),
          ),
        ],
      );
      final controller = RecognitionViewController(
        service: service,
        facing: CameraFacing.front,
        onAutoSpeak: spoken.add,
        autoStart: false,
      );
      addTearDown(controller.dispose);

      service.advance();
      await Future<void>.delayed(Duration.zero);
      service.advance();
      await Future<void>.delayed(Duration.zero);

      expect(spoken, hasLength(1));
    });

    test('a LOW result still reaches the screen, it just is not spoken',
        () async {
      final service = serviceEmitting(low);
      final controller = RecognitionViewController(
        service: service,
        facing: CameraFacing.front,
        autoStart: false,
      );
      addTearDown(controller.dispose);

      service.advance();
      await Future<void>.delayed(Duration.zero);

      expect(controller.displayedResult?.label, 'hungry');
      expect(controller.displayedResult?.level, ConfidenceLevel.low);
    });

    testWidgets('Self View shows and speaks a HIGH result end to end', (
      tester,
    ) async {
      usePhoneSurface(tester);
      final spoken = <RecognitionResult>[];
      final service = serviceEmitting(high);
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.dark,
          home: SelfViewScreen(
            service: service,
            autoStart: false,
            onSpeak: spoken.add,
          ),
        ),
      );
      await tester.pump();

      service.advance();
      await tester.pump();

      await tester.pump(const Duration(milliseconds: 400));

      expect(tester.takeException(), isNull);
      expect(find.text('water'), findsOneWidget);
      expect(find.text(highAmharic), findsOneWidget);
      expect(spoken, hasLength(1));
    });

    testWidgets('NO RESULT shows no word and no empty panel', (tester) async {

      usePhoneSurface(tester);
      final spoken = <RecognitionResult>[];
      final service = MockRecognitionService(
        loop: false,
        script: const <MockStep>[
          MockStep(
            note: 'p below the floor — stay listening, show nothing',
            snapshot: RecognitionSnapshot(state: RecognitionState.recognizing),
          ),
        ],
      );
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.dark,
          home: SelfViewScreen(
            service: service,
            autoStart: false,
            onSpeak: spoken.add,
          ),
        ),
      );
      await tester.pump();
      service.advance();
      await tester.pump();

      expect(tester.takeException(), isNull);
      expect(spoken, isEmpty);
      expect(find.byType(ResultPanel), findsNothing);
      expect(find.byType(DisplayWordBlock), findsNothing);
      expect(find.text('???'), findsNothing);
      expect(
        find.text(StatusChip.defaultLabelFor(StatusChipKind.listening)),
        findsWidgets,
      );
    });
  });
}
