import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/services/translation_service.dart';

void main() {

  const expectedLabels = <String>[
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

  late TranslationService service;

  setUp(() => service = TranslationService());

  group('table coverage', () {
    test('covers exactly the 40 curated vocabulary words', () {
      expect(service.length, 40);
      expect(service.labels.toSet(), expectedLabels.toSet());
    });

    test('every label has a non-empty Amharic string', () {
      for (final label in expectedLabels) {
        final amharic = service.translate(label).amharic;
        expect(amharic.trim(), isNotEmpty, reason: '"$label" has no Amharic');
      }
    });

    test('every Amharic string is Ethiopic script, U+1200-U+137F', () {

      const space = 0x20;
      for (final label in expectedLabels) {
        final amharic = service.translate(label).amharic;
        expect(
          amharic.runes.any(
            (r) => r >= kEthiopicBlockStart && r <= kEthiopicBlockEnd,
          ),
          isTrue,
          reason: '"$label" -> "$amharic" contains no Ethiopic at all',
        );
        for (final rune in amharic.runes) {
          if (rune == space) continue;
          expect(
            rune,
            inInclusiveRange(kEthiopicBlockStart, kEthiopicBlockEnd),
            reason: '"$label" -> "$amharic" contains U+'
                '${rune.toRadixString(16).toUpperCase()}, which is outside the '
                'Ethiopic block. Latin here means the transliteration column '
                'was pasted into the script column.',
          );
        }
      }
    });

    test('no Amharic string equals its own transliteration', () {
      for (final entry in service.entries) {
        expect(entry.amharic, isNot(equals(entry.transliteration)));
      }
    });

    test('every label has a non-empty transliteration and English form', () {
      for (final entry in service.entries) {
        expect(entry.transliteration.trim(), isNotEmpty, reason: entry.label);
        expect(entry.english.trim(), isNotEmpty, reason: entry.label);
      }
    });

    test('Amharic strings are distinct — no row copied onto another', () {
      final amharic = service.entries.map((e) => e.amharic).toList();
      expect(amharic.toSet().length, amharic.length);
    });

    test('validateTable passes on the shipped table', () {
      expect(service.validateTable, returnsNormally);
    });

    test('validateTable rejects transliteration in the Amharic slot', () {
      final bad = TranslationService(
        entries: const <VocabularyTranslation>[
          VocabularyTranslation(
            label: 'hello',
            english: 'hello',
            amharic: 'selam',
            transliteration: 'selam',
          ),
        ],
      );
      expect(bad.validateTable, throwsA(isA<InvalidTranslationTableException>()));
    });
  });

  group('missing keys fail loudly', () {
    test('translate throws rather than returning the English string', () {
      expect(
        () => service.translate('bathroom'),
        throwsA(isA<MissingTranslationException>()),
      );
    });

    test('the thrown error never carries the English label as a translation',
        () {

      try {
        service.translate('bathroom');
        fail('translate should have thrown for an unknown label');
      } on MissingTranslationException catch (e) {
        expect(e.missingLabels, <String>['bathroom']);
        expect(e.knownLabels, hasLength(40));
        expect(e.toString(), contains('bathroom'));
      }
    });

    test('amharicFor throws for an unknown label', () {
      expect(
        () => service.amharicFor('elephant'),
        throwsA(isA<MissingTranslationException>()),
      );
    });

    test('lookup returns a typed absent result, never English', () {
      expect(service.lookup('bathroom'), isNull);
      expect(service.contains('bathroom'), isFalse);
    });

    test('the gate placeholder label_0 is not silently translated', () {

      expect(service.lookup('label_0'), isNull);
      expect(
        () => service.translate('label_0'),
        throwsA(isA<MissingTranslationException>()),
      );
    });

    test('assertCovers reports every missing label at once', () {
      try {

        service.assertCovers(
          <String>['hello', 'elephant', 'water', 'zebra'],
        );
        fail('assertCovers should have thrown');
      } on MissingTranslationException catch (e) {
        expect(e.missingLabels, <String>['elephant', 'zebra']);
      }
    });

    test('assertCovers passes for the locked vocabulary', () {
      expect(() => service.assertCovers(expectedLabels), returnsNormally);
      expect(service.missingFor(expectedLabels), isEmpty);
    });
  });

  group('lookup behaviour', () {
    test('resolves the exact label strings labels.json will carry', () {
      expect(service.translate('thankyou').english, 'thank you');
      expect(service.translate('thankyou').label, 'thankyou');
    });

    test('tolerates casing and whitespace drift, which is not a missing word',
        () {
      expect(service.translate('  Water ').amharic,
          service.translate('water').amharic);
    });

    test('keeps the transliteration available alongside the script', () {
      final hello = service.translate('hello');
      expect(hello.transliteration, 'selam');
      expect(isEthiopicScript(hello.amharic), isTrue);
      expect(isEthiopicScript(hello.transliteration), isFalse);
    });

    test('carries the reasoning for the non-obvious Amharic choices', () {

      for (final label in <String>['please', 'hungry', 'sleep']) {
        expect(service.translate(label).note, isNotNull, reason: label);
      }
    });
  });

  group('isEthiopicScript', () {
    test('accepts Ethiopic and rejects Latin, empty and mixed', () {
      expect(isEthiopicScript('ሰላም'), isTrue);
      expect(isEthiopicScript('ሰላም ነው'), isTrue);
      expect(isEthiopicScript('selam'), isFalse);
      expect(isEthiopicScript(''), isFalse);
      expect(isEthiopicScript('   '), isFalse);
      expect(isEthiopicScript('ሰላም selam'), isFalse);
    });
  });
}
