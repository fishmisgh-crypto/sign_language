import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/design/theme.dart';
import 'package:sign_language_app/design/typography.dart';
import 'package:sign_language_app/screens/vocabulary_list_screen.dart';
import 'package:sign_language_app/screens/vocabulary_source.dart';
import 'package:sign_language_app/services/translation_service.dart';

void main() {

  const List<String> curatedLabels = <String>[
    'hello',
    'bye',
    'thankyou',
    'please',
    'yes',
    'no',
    'water',
    'food',
    'drink',
    'milk',
    'hungry',
    'thirsty',
    'potty',
    'snack',
    'sick',
    'hot',
    'happy',
    'sad',
    'mad',
    'sleepy',
    'sleep',
    'wait',
    'mom',
    'dad',
    'man',
    'girl',
    'boy',
    'person',
    'home',
    'store',
    'go',
    'finish',
    'open',
    'close',
    'look',
    'listen',
    'now',
    'later',
    'morning',
    'night',
  ];

  late TranslationService translations;

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final bytes = await File(
      'assets/fonts/NotoSansEthiopic-VF.ttf',
    ).readAsBytes();
    await (FontLoader(AppFonts.ethiopicFamily)
          ..addFont(Future<ByteData>.value(bytes.buffer.asByteData())))
        .load();
    translations = TranslationService();
  });

  void usePhoneSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
  }

  Future<void> pumpList(WidgetTester tester, VocabularySource source) async {
    usePhoneSurface(tester);
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.dark,
        home: VocabularyListScreen(source: source),
      ),
    );

    await tester.pump();
    await tester.pump();
    expect(tester.takeException(), isNull);
  }

  VocabularySource fullVocabulary() => InMemoryVocabularySource(<
      VocabularyEntry>[
    for (final label in curatedLabels)
      VocabularyEntry(
        english: label,
        amharic: translations.amharicFor(label),
      ),
  ]);

  group('the curated vocabulary is 40 words and the Amharic exists for all '
      'of them', () {
    test('the bundled labels.json is exactly the 40 curated labels', () async {
      final entries = await const BundledVocabularySource().load();

      expect(entries, hasLength(40));
      expect(
        entries.map((VocabularyEntry e) => e.english).toList(),
        curatedLabels,
      );
    });

    test('every bundled label has a curated Amharic form available', () {

      expect(translations.missingFor(curatedLabels), isEmpty);
      for (final label in curatedLabels) {
        expect(
          translations.amharicFor(label).trim(),
          isNotEmpty,
          reason: '"$label" has no Amharic in the translation table',
        );
      }
    });

    test('the 40 Amharic forms are all distinct', () {
      final forms = <String>{
        for (final label in curatedLabels) translations.amharicFor(label),
      };
      expect(forms, hasLength(40));
    });
  });

  group('the screen shows all 40 words with their Amharic', () {
    testWidgets('all 40 English forms are listed', (tester) async {
      await pumpList(tester, fullVocabulary());

      for (final label in curatedLabels) {
        final display = VocabularyEntry(
          english: label,
          amharic: '',
        ).displayEnglish;
        expect(
          find.text(display),
          findsOneWidget,
          reason: '"$label" is missing from the word list',
        );
      }
    });

    testWidgets('all 40 Amharic forms are listed', (tester) async {
      await pumpList(tester, fullVocabulary());

      for (final label in curatedLabels) {
        final amharic = translations.amharicFor(label);
        expect(
          find.text(amharic),
          findsOneWidget,
          reason: '"$label" is listed without its Amharic ($amharic)',
        );
      }
    });

    testWidgets('the count comes from the data, not from a literal', (
      tester,
    ) async {
      await pumpList(tester, fullVocabulary());

      expect(find.text('40 WORDS'), findsOneWidget);
    });

    testWidgets('a machine label is shown as prose', (tester) async {
      await pumpList(tester, fullVocabulary());

      expect(find.text('Thank you'), findsOneWidget);
      expect(find.text('thankyou'), findsNothing);
    });

    testWidgets('it says outright that silence outside the list is correct '
        'behaviour', (tester) async {
      await pumpList(tester, fullVocabulary());

      expect(
        find.text('The app can only recognize these words.'),
        findsOneWidget,
      );
      expect(find.textContaining('not a fault'), findsOneWidget);
    });

    testWidgets('it shows a loading state rather than an empty list', (
      tester,
    ) async {

      final pending = Completer<List<VocabularyEntry>>();
      usePhoneSurface(tester);
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.dark,
          home: VocabularyListScreen(
            source: _PendingVocabularySource(pending.future),
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.textContaining('WORDS'), findsNothing);

      pending.complete(const <VocabularyEntry>[
        VocabularyEntry(english: 'hello', amharic: 'ሰላም'),
      ]);
      await tester.pump();
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsNothing);
      expect(find.text('Hello'), findsOneWidget);
      expect(find.text('ሰላም'), findsOneWidget);
    });
  });

  group('a word with no Amharic is declared, never guessed', () {

    const VocabularySource withGap = InMemoryVocabularySource(
      <VocabularyEntry>[
        VocabularyEntry(english: 'hello', amharic: 'ሰላም'),
        VocabularyEntry(english: 'night', amharic: ''),
      ],
    );

    testWidgets('the gap is stated in words', (tester) async {
      await pumpList(tester, withGap);

      expect(find.text('Night'), findsOneWidget);
      expect(find.text('Amharic form not available yet'), findsOneWidget);
    });

    testWidgets('the English string is not repeated into the Amharic slot', (
      tester,
    ) async {
      await pumpList(tester, withGap);

      expect(find.text('night'), findsNothing);
      expect(find.text('Night'), findsOneWidget);
    });

    testWidgets('a word that does have Amharic is unaffected', (tester) async {
      await pumpList(tester, withGap);

      expect(find.text('Hello'), findsOneWidget);
      expect(find.text('ሰላም'), findsOneWidget);
    });
  });

  group('rows render Ethiopic correctly — dependency D1 and D2 at row scale',
      () {
    testWidgets('the Amharic column uses the bundled NotoSansEthiopic face', (
      tester,
    ) async {
      await pumpList(tester, fullVocabulary());

      final style =
          (tester.renderObject<RenderParagraph>(find.text('ሰላም')).text
                  as TextSpan)
              .style!;
      expect(style.fontFamily, AppFonts.ethiopicFamily);
      expect(style.fontFamilyFallback, <String>[AppFonts.ethiopicFamily]);
    });

    testWidgets('rows carry the forced strut', (tester) async {

      await pumpList(tester, fullVocabulary());

      for (final text in <String>['Hello', 'ሰላም']) {
        final strut = tester
            .renderObject<RenderParagraph>(find.text(text))
            .strutStyle!;
        expect(strut.forceStrutHeight, isTrue);
        expect(strut.fontSize, TypeScale.title);
        expect(strut.fontFamily, AppFonts.ethiopicFamily);
      }
    });

    testWidgets('the English and Amharic lines of a row are the same height', (
      tester,
    ) async {
      await pumpList(tester, fullVocabulary());

      expect(
        tester.getSize(find.text('ሰላም')).height,
        tester.getSize(find.text('Hello')).height,
      );
    });

    testWidgets('the missing-Amharic notice is strutted too, so the row does '
        'not collapse', (tester) async {
      await pumpList(
        tester,
        const InMemoryVocabularySource(<VocabularyEntry>[
          VocabularyEntry(english: 'night', amharic: ''),
        ]),
      );

      final strut = tester
          .renderObject<RenderParagraph>(
            find.text('Amharic form not available yet'),
          )
          .strutStyle!;
      expect(strut.forceStrutHeight, isTrue);
      expect(strut.fontSize, TypeScale.title);
    });
  });

  group('the source is a seam, not a hardcoded list', () {
    testWidgets('a larger vocabulary appears with no code change', (
      tester,
    ) async {
      await pumpList(
        tester,
        const InMemoryVocabularySource(<VocabularyEntry>[
          VocabularyEntry(english: 'hello', amharic: 'ሰላም'),
          VocabularyEntry(english: 'sunrise', amharic: 'ፀሐይ'),
        ]),
      );

      expect(find.text('2 WORDS'), findsOneWidget);
      expect(find.text('Sunrise'), findsOneWidget);
      expect(find.text('ፀሐይ'), findsOneWidget);
    });

    test('a missing labels.json falls back rather than failing the screen', () async {

      final entries = await const BundledVocabularySource(
        assetPath: 'assets/models/does_not_exist.json',
      ).load();

      expect(entries, isNotEmpty);
    });
  });
}

class _PendingVocabularySource implements VocabularySource {
  const _PendingVocabularySource(this.pending);

  final Future<List<VocabularyEntry>> pending;

  @override
  Future<List<VocabularyEntry>> load() => pending;
}
