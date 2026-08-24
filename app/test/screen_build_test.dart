import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/theme.dart';
import 'package:sign_language_app/design/typography.dart';
import 'package:sign_language_app/routes.dart';
import 'package:sign_language_app/screens/bystander_view_screen.dart';
import 'package:sign_language_app/screens/error_screen.dart';
import 'package:sign_language_app/screens/help_screen.dart';
import 'package:sign_language_app/screens/home_screen.dart';
import 'package:sign_language_app/screens/onboarding_screen.dart';
import 'package:sign_language_app/screens/permission_denied_screen.dart';
import 'package:sign_language_app/screens/permission_request_screen.dart';
import 'package:sign_language_app/screens/self_view_screen.dart';
import 'package:sign_language_app/screens/settings_screen.dart';
import 'package:sign_language_app/screens/splash_screen.dart';
import 'package:sign_language_app/screens/vocabulary_list_screen.dart';
import 'package:sign_language_app/screens/vocabulary_source.dart';
import 'package:sign_language_app/services/mock_recognition_service.dart';

void main() {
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

  const VocabularySource stubVocabulary = InMemoryVocabularySource(
    <VocabularyEntry>[
      VocabularyEntry(english: 'hello', amharic: 'ሰላም'),
      VocabularyEntry(english: 'thankyou', amharic: 'አመሰግናለሁ'),
      VocabularyEntry(english: 'water', amharic: 'ውሃ'),
    ],
  );

  final screens = <String, Widget Function()>{
    'splash': () => const SplashScreen(autoAdvance: false),
    'onboarding': () => const OnboardingScreen(source: stubVocabulary),
    'permission_request': () => PermissionRequestScreen(
      requester: () async => true,
    ),
    'permission_denied': () => PermissionDeniedScreen(
      openSettings: () async => true,
    ),
    'home': () => const HomeScreen(),
    'self_view': () => SelfViewScreen(
      service: MockRecognitionService(),
      autoStart: false,
    ),
    'bystander_view': () => BystanderViewScreen(
      service: MockRecognitionService(),
      autoStart: false,
    ),
    'vocabulary_list': () => const VocabularyListScreen(
      source: stubVocabulary,
    ),
    'settings': () => const SettingsScreen(),
    'error': () => const ErrorScreen(kind: AppErrorKind.modelLoad),
    'help': () => const HelpScreen(),
  };

  Future<void> pumpScreen(
    WidgetTester tester,
    Widget screen, {
    bool reducedMotion = false,
  }) async {
    usePhoneSurface(tester);
    final app = MaterialApp(
      theme: AppTheme.dark,
      darkTheme: AppTheme.dark,
      home: screen,
      onGenerateRoute: AppRoutes.onGenerateRoute,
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
    await tester.pump(const Duration(milliseconds: 400));
  }

  group('all eleven screens build on a phone-sized surface', () {
    for (final entry in screens.entries) {
      testWidgets('${entry.key} builds without throwing', (tester) async {
        await pumpScreen(tester, entry.value());

        expect(tester.takeException(), isNull);
        expect(find.byType(Scaffold), findsWidgets);
      });
    }
  });

  group('all eleven screens build under reduced motion', () {
    for (final entry in screens.entries) {
      testWidgets('${entry.key} builds with disableAnimations', (tester) async {
        await pumpScreen(tester, entry.value(), reducedMotion: true);

        expect(tester.takeException(), isNull);
        expect(find.byType(Scaffold), findsWidgets);
      });
    }
  });

  group('the three error kinds stay distinct', () {

    testWidgets('model load failure offers a retry', (tester) async {
      await pumpScreen(
        tester,
        const ErrorScreen(kind: AppErrorKind.modelLoad),
      );

      expect(tester.takeException(), isNull);
      expect(find.text('Recognition is unavailable'), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
    });

    testWidgets('camera unavailable is told apart from a permission refusal', (
      tester,
    ) async {
      await pumpScreen(tester, const ErrorScreen(kind: AppErrorKind.camera));

      expect(tester.takeException(), isNull);
      expect(find.text('The camera is unavailable'), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
    });

    testWidgets('TTS failure is recoverable and routes onward, not to a dead '
        'end', (tester) async {

      await pumpScreen(
        tester,
        const ErrorScreen(kind: AppErrorKind.textToSpeech),
      );

      expect(tester.takeException(), isNull);
      expect(find.text('Speech is unavailable'), findsOneWidget);
      expect(find.text('Continue without speech'), findsOneWidget);
      expect(find.text('Try again'), findsNothing);
      expect(find.text('Back to start'), findsNothing);
    });

    testWidgets('an underlying cause is shown when there is one', (
      tester,
    ) async {
      await pumpScreen(
        tester,
        const ErrorScreen(
          kind: AppErrorKind.modelLoad,
          detail: 'Could not load assets/models/model.tflite.',
        ),
      );

      expect(
        find.text('Could not load assets/models/model.tflite.'),
        findsOneWidget,
      );
    });
  });

  group('screens that must stay honest about scope', () {

    testWidgets('splash says it is not a sentence translator', (tester) async {
      await pumpScreen(tester, const SplashScreen(autoAdvance: false));

      expect(find.textContaining('not a sentence translator'), findsOneWidget);
    });

    testWidgets('onboarding says it is not a translator', (tester) async {
      await pumpScreen(tester, const OnboardingScreen(source: stubVocabulary));

      expect(find.text('This is not a translator'), findsOneWidget);
      expect(find.textContaining('does not understand'), findsOneWidget);
    });

    testWidgets('onboarding reads the word count from the vocabulary, never '
        'from a literal', (tester) async {
      await pumpScreen(tester, const OnboardingScreen(source: stubVocabulary));

      expect(find.textContaining('3 words'), findsOneWidget);
    });

    testWidgets('home says it does not translate sentences', (tester) async {
      await pumpScreen(tester, const HomeScreen());

      expect(
        find.textContaining('does not translate'),
        findsOneWidget,
      );
    });

    testWidgets('help carries the what-it-cannot-do section', (tester) async {
      await pumpScreen(tester, const HelpScreen());

      expect(find.text('It is not a translator.'), findsOneWidget);
      expect(find.textContaining('fingerspelling'), findsOneWidget);
    });
  });

  group('the permission-denied screen is not a dead end', () {

    testWidgets('it offers a route to system settings, and it fires', (
      tester,
    ) async {
      var opened = 0;
      await pumpScreen(
        tester,
        PermissionDeniedScreen(
          openSettings: () async {
            opened++;
            return true;
          },
        ),
      );

      expect(find.text('Open settings'), findsOneWidget);

      await tester.ensureVisible(find.text('Open settings'));
      await tester.pump();
      await tester.tap(find.text('Open settings'));
      await tester.pump();

      expect(opened, 1);
    });

    testWidgets('it names the exact settings path in writing as well', (
      tester,
    ) async {
      await pumpScreen(
        tester,
        PermissionDeniedScreen(openSettings: () async => true),
      );

      expect(find.textContaining('Permissions'), findsOneWidget);
    });

    testWidgets('it keeps the camera-free parts of the app reachable', (
      tester,
    ) async {
      await pumpScreen(
        tester,
        PermissionDeniedScreen(openSettings: () async => true),
      );

      expect(find.text('See the word list'), findsOneWidget);
      expect(find.text('Help'), findsOneWidget);
    });

    testWidgets('a settings intent that fails does not take the screen down', (
      tester,
    ) async {
      await pumpScreen(
        tester,
        PermissionDeniedScreen(
          openSettings: () async => throw Exception('no such activity'),
        ),
      );

      await tester.ensureVisible(find.text('Open settings'));
      await tester.pump();
      await tester.tap(find.text('Open settings'));
      await tester.pump();

      expect(tester.takeException(), isNull);
      expect(find.text('Camera access is off'), findsOneWidget);
    });
  });

  group('the permission pre-prompt explains before it prompts', () {
    testWidgets('it states why the camera is needed and what is not done '
        'with it', (tester) async {
      await pumpScreen(
        tester,
        PermissionRequestScreen(requester: () async => true),
      );

      expect(find.text('The app needs your camera'), findsOneWidget);
      expect(find.textContaining('No video is recorded'), findsOneWidget);
      expect(find.textContaining('no internet'), findsOneWidget);
    });

    testWidgets('a plugin failure is routed like a refusal, not into a third '
        'state', (tester) async {
      await pumpScreen(
        tester,
        PermissionRequestScreen(
          requester: () async => throw Exception('MissingPluginException'),
        ),
      );

      await tester.ensureVisible(find.text('Allow camera access'));
      await tester.pump();
      await tester.tap(find.text('Allow camera access'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));

      expect(tester.takeException(), isNull);
      expect(find.byType(PermissionDeniedScreen), findsOneWidget);
    });
  });

  group('the route table', () {
    test('names every one of the eleven screens', () {
      expect(AppRoutes.builders.keys.toSet(), <String>{
        AppRoutes.splash,
        AppRoutes.onboarding,
        AppRoutes.permissionRequest,
        AppRoutes.permissionDenied,
        AppRoutes.home,
        AppRoutes.selfView,
        AppRoutes.bystanderView,
        AppRoutes.vocabulary,
        AppRoutes.settings,
        AppRoutes.error,
        AppRoutes.help,
      });
      expect(AppRoutes.builders, hasLength(11));
    });

    test('an unknown route resolves to nothing rather than a wrong screen', () {
      expect(
        AppRoutes.onGenerateRoute(const RouteSettings(name: '/nope')),
        isNull,
      );
    });

    test('the error route carries its kind as an argument', () {
      final route = AppRoutes.onGenerateRoute(
        const RouteSettings(
          name: AppRoutes.error,
          arguments: AppErrorKind.textToSpeech,
        ),
      );
      expect(route, isNotNull);
    });
  });
}
