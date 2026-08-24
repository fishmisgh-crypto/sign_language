import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/theme.dart';
import 'package:sign_language_app/models/framing_quality.dart';
import 'package:sign_language_app/models/recognition_state.dart';
import 'package:sign_language_app/models/recognition_result.dart';
import 'package:sign_language_app/screens/self_view_screen.dart';
import 'package:sign_language_app/services/mock_recognition_service.dart';
import 'package:sign_language_app/widgets/framing_hint.dart';
import 'package:sign_language_app/widgets/status_chip.dart';

void main() {

  final speaking = FramingIssue.values
      .where((FramingIssue i) => i != FramingIssue.none)
      .toList();

  void usePhoneSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
  }

  Future<void> pumpHint(
    WidgetTester tester,
    FramingIssue issue, {
    bool compact = false,
  }) async {
    usePhoneSurface(tester);
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.dark,
        home: Scaffold(
          body: Center(child: FramingHint(issue: issue, compact: compact)),
        ),
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
  }

  group('each FramingIssue renders a distinct message', () {
    test('every issue except none has both a title and an action', () {
      for (final issue in speaking) {
        expect(
          FramingCopy.titleFor(issue),
          isNotNull,
          reason: '$issue has no title',
        );
        expect(
          FramingCopy.titleFor(issue)!.trim(),
          isNotEmpty,
          reason: '$issue has a blank title',
        );
        expect(
          FramingCopy.actionFor(issue),
          isNotNull,
          reason: '$issue has no action',
        );
        expect(
          FramingCopy.actionFor(issue)!.trim(),
          isNotEmpty,
          reason: '$issue has a blank action',
        );
      }
    });

    test('no two issues share a title', () {
      final titles = <String>[
        for (final issue in speaking) FramingCopy.titleFor(issue)!,
      ];
      expect(
        titles.toSet(),
        hasLength(titles.length),
        reason:
            'two framing states are indistinguishable to the user: $titles',
      );
    });

    test('no two issues share an action', () {
      final actions = <String>[
        for (final issue in speaking) FramingCopy.actionFor(issue)!,
      ];
      expect(
        actions.toSet(),
        hasLength(actions.length),
        reason: 'two framing states advise the same fix: $actions',
      );
    });

    test('every action names something the user can physically do', () {

      const verbs = <String>[
        'show',
        'move',
        'bring',
        'try',
        'hold',
        'change',
      ];
      for (final issue in speaking) {
        final action = FramingCopy.actionFor(issue)!.toLowerCase();
        expect(
          verbs.any(action.contains),
          isTrue,
          reason: '$issue advises "$action", which names no action',
        );
      }
    });

    testWidgets('every issue renders its own copy on screen', (tester) async {
      for (final issue in speaking) {
        await pumpHint(tester, issue);

        expect(
          find.text(FramingCopy.titleFor(issue)!),
          findsOneWidget,
          reason: '$issue did not render its title',
        );
        expect(
          find.text(FramingCopy.actionFor(issue)!),
          findsOneWidget,
          reason: '$issue did not render its action',
        );
      }
    });

    testWidgets('FramingIssue.none renders nothing at all', (tester) async {

      await pumpHint(tester, FramingIssue.none);

      expect(FramingCopy.titleFor(FramingIssue.none), isNull);
      expect(FramingCopy.actionFor(FramingIssue.none), isNull);
      expect(
        find.descendant(
          of: find.byType(FramingHint),
          matching: find.byType(Text),
        ),
        findsNothing,
      );
      expect(tester.getSize(find.byType(FramingHint)), Size.zero);
    });
  });

  group('no message claims a cause the app has not measured', () {
    test('no copy anywhere contains "dark"', () {

      for (final issue in FramingIssue.values) {
        for (final copy in <String?>[
          FramingCopy.titleFor(issue),
          FramingCopy.actionFor(issue),
        ]) {
          expect(
            copy?.toLowerCase() ?? '',
            isNot(contains('dark')),
            reason: '$issue claims darkness, which is never measured',
          );
        }
      }
    });

    testWidgets('no rendered framing text contains "dark", in either mode', (
      tester,
    ) async {
      for (final compact in <bool>[false, true]) {
        for (final issue in FramingIssue.values) {
          await pumpHint(tester, issue, compact: compact);

          final rendered = tester
              .widgetList<Text>(
                find.descendant(
                  of: find.byType(FramingHint),
                  matching: find.byType(Text),
                ),
              )
              .map((Text t) => t.data ?? '')
              .join(' ')
              .toLowerCase();

          expect(
            rendered,
            isNot(contains('dark')),
            reason:
                '$issue rendered "$rendered" (compact: $compact), which '
                'asserts an unmeasured cause',
          );
        }
      }
    });

    test('poorTracking copy stays non-committal about lighting', () {

      final copy =
          '${FramingCopy.titleFor(FramingIssue.poorTracking)} '
                  '${FramingCopy.actionFor(FramingIssue.poorTracking)}'
              .toLowerCase();

      for (final unmeasured in <String>[
        'dark',
        'light',
        'lighting',
        'bright',
        'dim',
        'shadow',
        'lamp',
      ]) {
        expect(
          copy,
          isNot(contains(unmeasured)),
          reason: 'poorTracking asserts "$unmeasured", which is not measured',
        );
      }

      expect(copy, contains('trouble'));
    });

    test('the issues the app does measure are named specifically', () {

      expect(FramingCopy.titleFor(FramingIssue.noHands), contains('No hands'));
      expect(FramingCopy.actionFor(FramingIssue.tooFar), contains('closer'));
      expect(FramingCopy.actionFor(FramingIssue.tooClose), contains('back'));
      expect(
        FramingCopy.actionFor(FramingIssue.partlyOutOfFrame),
        contains('inside the frame'),
      );
    });
  });

  group('compact mode drops the chip, never the cause', () {
    testWidgets('the full hint carries a status chip', (tester) async {
      await pumpHint(tester, FramingIssue.noHands);

      expect(find.byType(StatusChip), findsOneWidget);
      expect(
        find.text(FramingCopy.titleFor(FramingIssue.noHands)!),
        findsOneWidget,
      );
    });

    testWidgets('the compact hint drops the chip but keeps the title and the '
        'action', (tester) async {
      await pumpHint(tester, FramingIssue.noHands, compact: true);

      expect(find.byType(StatusChip), findsNothing);
      expect(
        find.text(FramingCopy.titleFor(FramingIssue.noHands)!),
        findsOneWidget,
      );
      expect(
        find.text(FramingCopy.actionFor(FramingIssue.noHands)!),
        findsOneWidget,
      );
    });
  });

  group('the hint the screen shows is derived through FrameQuality', () {

    final byQuality = <FrameQuality, FramingIssue>{
      MockRecognitionService.qualityGood: FramingIssue.none,
      MockRecognitionService.qualityNoHands: FramingIssue.noHands,
      MockRecognitionService.qualityTooFar: FramingIssue.tooFar,
      MockRecognitionService.qualityTooClose: FramingIssue.tooClose,
      MockRecognitionService.qualityPartlyOut: FramingIssue.partlyOutOfFrame,
      MockRecognitionService.qualityPoorTracking: FramingIssue.poorTracking,
    };

    test('the mock telemetry covers every issue through the real derivation',
        () {
      for (final entry in byQuality.entries) {
        expect(entry.key.issue, entry.value);
      }
      expect(byQuality.values.toSet(), FramingIssue.values.toSet());
    });

    for (final entry in byQuality.entries) {
      final issue = entry.value;

      testWidgets('Self View names $issue on screen', (tester) async {
        usePhoneSurface(tester);
        final service = MockRecognitionService(
          loop: false,
          script: <MockStep>[
            MockStep(
              note: 'framing telemetry landing on $issue',
              quality: entry.key,
              snapshot: const RecognitionSnapshot(
                state: RecognitionState.noHandDetected,
              ),
            ),
          ],
        );
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.dark,
            home: SelfViewScreen(service: service, autoStart: false),
          ),
        );
        await tester.pump();

        service.advance();
        await tester.pump();

        expect(tester.takeException(), isNull);
        if (issue == FramingIssue.none) {
          expect(find.byType(FramingHint), findsNothing);
        } else {
          expect(
            find.text(FramingCopy.titleFor(issue)!),
            findsOneWidget,
            reason: 'Self View did not name $issue',
          );
          expect(
            find.text(FramingCopy.actionFor(issue)!),
            findsOneWidget,
            reason: 'Self View named $issue but offered no fix',
          );
        }

        final rendered = tester
            .widgetList<Text>(find.byType(Text))
            .map((Text t) => t.data ?? '')
            .join(' ')
            .toLowerCase();
        expect(rendered, isNot(contains('dark')));
      });
    }
  });
}
