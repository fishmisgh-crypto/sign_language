import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/theme.dart';
import 'package:sign_language_app/design/tokens.dart';
import 'package:sign_language_app/screens/home_screen.dart';
import 'package:sign_language_app/screens/onboarding_screen.dart';
import 'package:sign_language_app/screens/permission_denied_screen.dart';
import 'package:sign_language_app/screens/permission_request_screen.dart';
import 'package:sign_language_app/screens/vocabulary_source.dart';
import 'package:sign_language_app/widgets/glass_action_card.dart';

void main() {
  const VocabularySource stubVocabulary = InMemoryVocabularySource(
    <VocabularyEntry>[
      VocabularyEntry(english: 'hello', amharic: 'ሰላም'),
      VocabularyEntry(english: 'water', amharic: 'ውሃ'),
    ],
  );

  void usePhoneSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
  }

  Future<void> pumpScreen(WidgetTester tester, Widget screen) async {
    usePhoneSurface(tester);
    await tester.pumpWidget(
      MaterialApp(theme: AppTheme.dark, home: screen),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(tester.takeException(), isNull);
  }

  void expectTappable(WidgetTester tester, Finder finder, String what) {
    expect(finder, findsWidgets, reason: '$what was not found at all');
    for (var i = 0; i < finder.evaluate().length; i++) {
      final size = tester.getSize(finder.at(i));
      expect(
        size.height,
        greaterThanOrEqualTo(Spacing.minTouchTarget),
        reason: '$what #$i is only ${size.height}dp tall',
      );
      expect(
        size.width,
        greaterThanOrEqualTo(Spacing.minTouchTarget),
        reason: '$what #$i is only ${size.width}dp wide',
      );
    }
  }

  group('the token itself', () {
    test('the minimum touch target is the Android 48dp minimum', () {
      expect(Spacing.minTouchTarget, 48);
    });

    test('the theme pads controls whose glyph is smaller than the target', () {

      expect(
        AppTheme.dark.materialTapTargetSize,
        MaterialTapTargetSize.padded,
      );
    });

    test('every button style in the theme carries a 48dp minimum height', () {
      final styles = <String, ButtonStyle?>{
        'FilledButton': AppTheme.dark.filledButtonTheme.style,
        'OutlinedButton': AppTheme.dark.outlinedButtonTheme.style,
        'TextButton': AppTheme.dark.textButtonTheme.style,
      };
      for (final entry in styles.entries) {
        final minimumSize = entry.value?.minimumSize?.resolve(
          <WidgetState>{},
        );
        expect(
          minimumSize?.height,
          Spacing.minTouchTarget,
          reason: '${entry.key} does not guarantee a 48dp height',
        );
      }
    });
  });

  group('home — the two entry points and the secondary rows', () {
    testWidgets('Self View and Bystander View are large targets', (
      tester,
    ) async {
      await pumpScreen(tester, const HomeScreen());

      expect(find.byType(GlassActionCard), findsNWidgets(2));
      expectTappable(
        tester,
        find.byType(GlassActionCard),
        'home entry-point card',
      );
    });

    testWidgets('the entry points are genuinely large, not merely legal', (
      tester,
    ) async {

      await pumpScreen(tester, const HomeScreen());

      for (var i = 0; i < 2; i++) {
        final size = tester.getSize(find.byType(GlassActionCard).at(i));
        expect(size.height, greaterThan(64));
        expect(size.width, greaterThan(200));
      }
    });

    testWidgets('every secondary row is tappable', (tester) async {
      await pumpScreen(tester, const HomeScreen());

      expect(find.byType(GlassListRow), findsNWidgets(3));
      expectTappable(tester, find.byType(GlassListRow), 'home list row');
    });

    testWidgets('the word list, help and settings are all reachable', (
      tester,
    ) async {
      await pumpScreen(tester, const HomeScreen());

      expect(find.text('Word list'), findsOneWidget);
      expect(find.text('How to use it'), findsOneWidget);
      expect(find.text('Settings'), findsOneWidget);
    });
  });

  group('the camera permission pre-prompt', () {
    testWidgets('the primary action is tappable', (tester) async {
      await pumpScreen(
        tester,
        PermissionRequestScreen(requester: () async => true),
      );

      expectTappable(
        tester,
        find.widgetWithText(FilledButton, 'Allow camera access'),
        'Allow camera access',
      );
    });

    testWidgets('the secondary action is tappable too', (tester) async {

      await pumpScreen(
        tester,
        PermissionRequestScreen(requester: () async => true),
      );

      expectTappable(
        tester,
        find.widgetWithText(OutlinedButton, 'Not now'),
        'Not now',
      );
    });
  });

  group('the permission-denied recovery screen', () {
    testWidgets('the route to system settings is tappable', (tester) async {

      await pumpScreen(
        tester,
        PermissionDeniedScreen(openSettings: () async => true),
      );

      expectTappable(
        tester,
        find.widgetWithText(FilledButton, 'Open settings'),
        'Open settings',
      );
    });

    testWidgets('the optional retry is tappable when it is offered', (
      tester,
    ) async {
      await pumpScreen(
        tester,
        PermissionDeniedScreen(
          openSettings: () async => true,
          onRetry: () {},
        ),
      );

      expectTappable(
        tester,
        find.widgetWithText(OutlinedButton, 'Ask again'),
        'Ask again',
      );
    });

    testWidgets('the camera-free escape rows are tappable', (tester) async {
      await pumpScreen(
        tester,
        PermissionDeniedScreen(openSettings: () async => true),
      );

      expect(find.byType(GlassListRow), findsNWidgets(2));
      expectTappable(
        tester,
        find.byType(GlassListRow),
        'permission-denied list row',
      );
    });
  });

  group('onboarding', () {
    testWidgets('Continue is tappable', (tester) async {
      await pumpScreen(
        tester,
        const OnboardingScreen(source: stubVocabulary),
      );

      expectTappable(
        tester,
        find.widgetWithText(FilledButton, 'Continue'),
        'Continue',
      );
    });

    testWidgets('the word-list shortcut is tappable', (tester) async {
      await pumpScreen(
        tester,
        const OnboardingScreen(source: stubVocabulary),
      );

      expectTappable(
        tester,
        find.widgetWithText(TextButton, 'See the word list'),
        'See the word list',
      );
    });
  });
}
