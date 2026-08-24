import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/models/recognition_result.dart';
import 'package:sign_language_app/models/recognition_state.dart';
import 'package:sign_language_app/services/translation_service.dart';
import 'package:sign_language_app/services/tts_service.dart';

class SpokenUtterance {
  SpokenUtterance(this.language, this.text);

  final String? language;
  final String text;

  @override
  String toString() => '[$language] $text';
}

class FakeTtsBackend implements TtsBackend {
  FakeTtsBackend({
    this.availableLanguages = const <String>['en-US', 'am-ET'],
    this.voiceLocales = const <String>[],
    this.probeAnswers = const <String, bool?>{},
    this.throwOnInitialize = false,
    this.throwOnLanguages = false,
    this.throwOnVoices = false,
    this.throwOnSpeak = false,
  });

  final List<String> availableLanguages;

  final List<String> voiceLocales;

  final Map<String, bool?> probeAnswers;

  final bool throwOnInitialize;
  final bool throwOnLanguages;
  final bool throwOnVoices;
  final bool throwOnSpeak;

  final List<String> calls = <String>[];
  final List<SpokenUtterance> spoken = <SpokenUtterance>[];
  String? currentLanguage;
  int stopCount = 0;

  @override
  Future<void> initialize() async {
    calls.add('initialize');
    if (throwOnInitialize) {
      throw StateError('no speech engine on this device');
    }
  }

  @override
  Future<List<String>> languages() async {
    calls.add('languages');
    if (throwOnLanguages) throw StateError('getLanguages failed');
    return availableLanguages;
  }

  @override
  Future<List<Map<String, String>>> voices() async {
    calls.add('voices');
    if (throwOnVoices) throw StateError('getVoices failed');
    return <Map<String, String>>[
      for (final locale in voiceLocales)
        <String, String>{'name': 'voice-$locale', 'locale': locale},
    ];
  }

  @override
  Future<bool?> isLanguageAvailable(String language) async {
    calls.add('isLanguageAvailable:$language');
    return probeAnswers[language];
  }

  @override
  Future<void> setLanguage(String language) async {
    calls.add('setLanguage:$language');
    currentLanguage = language;
  }

  @override
  Future<void> setSpeechRate(double rate) async => calls.add('setSpeechRate');

  @override
  Future<void> setPitch(double pitch) async => calls.add('setPitch');

  @override
  Future<void> awaitSpeakCompletion(bool awaitCompletion) async =>
      calls.add('awaitSpeakCompletion:$awaitCompletion');

  @override
  Future<void> speak(String text) async {
    calls.add('speak:$text');
    if (throwOnSpeak) throw StateError('engine refused the utterance');
    spoken.add(SpokenUtterance(currentLanguage, text));
  }

  @override
  Future<void> stop() async {
    calls.add('stop');
    stopCount++;
  }
}

RecognitionResult highResult({String label = 'water', int index = 5}) =>
    RecognitionResult(label: label, confidence: 0.92, labelIndex: index);

RecognitionResult lowResult({String label = 'water', int index = 5}) =>
    RecognitionResult(label: label, confidence: 0.55, labelIndex: index);

RecognitionResult noResult({String label = 'water', int index = 5}) =>
    RecognitionResult(label: label, confidence: 0.20, labelIndex: index);

RecognitionSnapshot emission(RecognitionResult result, {bool isNew = true}) =>
    RecognitionSnapshot(
      state: result.impliedState,
      result: result,
      isNewEmission: isNew,
    );

void main() {

  final table = TranslationService();
  final waterAmharic = table.translate('water').amharic;

  group('initialize — availability states', () {
    test('both voices present -> full', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);

      expect(tts.availability, TtsAvailability.unknown);
      expect(await tts.initialize(), TtsAvailability.full);
      expect(tts.isAmharicSpeechAvailable, isTrue);
      expect(tts.isAmharicDegraded, isFalse);
      expect(tts.isSpeechUnavailable, isFalse);
      expect(tts.detectedLanguages, containsAll(<String>['en-US', 'am-ET']));
    });

    test('am-ET absent -> englishOnly, exposed, and no throw', () async {
      final backend = FakeTtsBackend(
        availableLanguages: const <String>['en-US', 'fr-FR'],
      );
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.englishOnly);
      expect(tts.isAmharicDegraded, isTrue);
      expect(tts.isAmharicSpeechAvailable, isFalse);
      expect(tts.isSpeechUnavailable, isFalse,
          reason: 'a missing Amharic voice is not a broken app');
      expect(tts.diagnostic, isNotNull);
      expect(tts.resolvedAmharicTag, isNull);
    });

    test('no engine at all -> unavailable, a state distinct from englishOnly',
        () async {
      final backend = FakeTtsBackend(throwOnInitialize: true);
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.unavailable);
      expect(tts.isSpeechUnavailable, isTrue);
      expect(tts.isAmharicDegraded, isFalse,
          reason: 'a dead engine must not be reported as the Amharic-missing '
              'case; they need different messages');
      expect(tts.lastError, isA<StateError>());
      expect(backend.spoken, isEmpty);
    });

    test('engine present but neither language -> noSupportedLanguage',
        () async {
      final backend = FakeTtsBackend(
        availableLanguages: const <String>['fr-FR', 'de-DE'],
      );
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.noSupportedLanguage);
      expect(tts.isSpeechUnavailable, isFalse);
      expect(tts.availability.canSpeakAnything, isFalse);
    });

    test('empty enumeration falls back to isLanguageAvailable probes',
        () async {

      final backend = FakeTtsBackend(
        availableLanguages: const <String>[],
        throwOnLanguages: true,
        probeAnswers: const <String, bool?>{'en-US': true, 'am-ET': true},
      );
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.full);
      expect(backend.calls, contains('isLanguageAvailable:am-ET'));
    });

    test('nothing enumerated and nothing probed -> unavailable', () async {
      final backend = FakeTtsBackend(availableLanguages: const <String>[]);
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.unavailable);
    });

    test('locale tag separator and casing do not hide a real voice', () async {

      final backend = FakeTtsBackend(
        availableLanguages: const <String>['en_us', 'AM_et'],
      );
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.full);
      expect(tts.resolvedAmharicTag, 'AM_et');
    });

    test('a regional variant of the same language counts', () async {
      final backend = FakeTtsBackend(
        availableLanguages: const <String>['en-GB', 'am-ER'],
      );
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.full);
      expect(tts.resolvedEnglishTag, 'en-GB');
    });

    test('a locale exposed only through getVoices still counts', () async {
      final backend = FakeTtsBackend(
        availableLanguages: const <String>['en-US'],
        voiceLocales: const <String>['am-ET'],
      );
      final tts = TtsService(backend: backend);

      expect(await tts.initialize(), TtsAvailability.full);
    });
  });

  group('contract section 6 — confidence gating is enforced in the service',
      () {
    late FakeTtsBackend backend;
    late TtsService tts;

    setUp(() async {
      backend = FakeTtsBackend();
      tts = TtsService(backend: backend);
      await tts.initialize();
    });

    test('HIGH confidence speaks exactly once for one committed result',
        () async {
      final snapshot = emission(highResult());

      expect(await tts.announce(snapshot), SpeechOutcome.spokenBoth);
      expect(backend.spoken, hasLength(2));

      expect(await tts.announce(snapshot), SpeechOutcome.suppressedDuplicate);
      expect(await tts.announce(snapshot), SpeechOutcome.suppressedDuplicate);
      expect(backend.spoken, hasLength(2));
    });

    test('LOW confidence does NOT auto-speak', () async {
      final outcome = await tts.announce(emission(lowResult()));

      expect(outcome, SpeechOutcome.suppressedLowConfidence);
      expect(backend.spoken, isEmpty);
      expect(backend.calls, isNot(contains('setLanguage:am-ET')));
    });

    test('LOW confidence is not auto-spoken through speakResult either',
        () async {

      expect(
        await tts.speakResult(lowResult()),
        SpeechOutcome.suppressedLowConfidence,
      );
      expect(backend.spoken, isEmpty);
    });

    test('LOW confidence DOES speak when the user explicitly asks', () async {
      expect(await tts.speakAnyway(lowResult()), SpeechOutcome.spokenBoth);
      expect(backend.spoken, hasLength(2));
      expect(backend.spoken.map((u) => u.text), contains(waterAmharic));
    });

    test('speakResult(userRequested: true) is the same explicit path',
        () async {
      expect(
        await tts.speakResult(lowResult(), userRequested: true),
        SpeechOutcome.spokenBoth,
      );
      expect(backend.spoken, hasLength(2));
    });

    test('below the floor nothing is spoken, even when asked explicitly',
        () async {

      expect(await tts.announce(emission(noResult())),
          SpeechOutcome.suppressedNoResult);
      expect(await tts.speakAnyway(noResult()), SpeechOutcome.suppressedNoResult);
      expect(backend.spoken, isEmpty);
    });

    test('a suppressed LOW result can still be spoken on a later tap',
        () async {
      final low = lowResult();
      expect(await tts.announce(emission(low)),
          SpeechOutcome.suppressedLowConfidence);
      expect(await tts.speakAnyway(low), SpeechOutcome.spokenBoth);
    });

    test('LOW promoted to HIGH for the same word does auto-speak', () async {
      expect(await tts.announce(emission(lowResult())),
          SpeechOutcome.suppressedLowConfidence);
      expect(await tts.announce(emission(highResult())),
          SpeechOutcome.spokenBoth);
    });
  });

  group('speak once per committed result', () {
    late FakeTtsBackend backend;
    late TtsService tts;

    setUp(() async {
      backend = FakeTtsBackend();
      tts = TtsService(backend: backend);
      await tts.initialize();
    });

    test('re-confirming windows (isNewEmission false) never re-speak',
        () async {
      final result = highResult();
      expect(await tts.announce(emission(result)), SpeechOutcome.spokenBoth);
      for (var i = 0; i < 10; i++) {
        expect(
          await tts.announce(emission(result, isNew: false)),
          SpeechOutcome.suppressedDuplicate,
        );
      }
      expect(backend.spoken, hasLength(2));
    });

    test('a genuine repeat after the hands leave frame speaks again', () async {
      expect(await tts.announce(emission(highResult())),
          SpeechOutcome.spokenBoth);
      expect(
        await tts.announce(
          const RecognitionSnapshot(state: RecognitionState.noHandDetected),
        ),
        SpeechOutcome.suppressedNoResult,
      );
      expect(await tts.announce(emission(highResult())),
          SpeechOutcome.spokenBoth);
      expect(backend.spoken, hasLength(4));
    });

    test('a different word speaks immediately', () async {
      await tts.announce(emission(highResult()));
      final outcome =
          await tts.announce(emission(highResult(label: 'food', index: 6)));
      expect(outcome, SpeechOutcome.spokenBoth);
      expect(backend.spoken, hasLength(4));
    });

    test('bind() speaks once across a realistic snapshot stream', () async {
      final controller = StreamController<RecognitionSnapshot>();
      final subscription = tts.bind(controller.stream);
      final result = highResult();

      controller
        ..add(const RecognitionSnapshot(state: RecognitionState.recognizing))
        ..add(emission(result))
        ..add(emission(result, isNew: false))
        ..add(emission(result, isNew: false));
      await pumpEventQueue();

      expect(backend.spoken, hasLength(2));
      await subscription.cancel();
      await controller.close();
    });

    test('resetSpokenHistory allows the same word to be announced again',
        () async {
      final result = highResult();
      await tts.announce(emission(result));
      expect(await tts.announce(emission(result)),
          SpeechOutcome.suppressedDuplicate);
      tts.resetSpokenHistory();
      expect(await tts.announce(emission(result)), SpeechOutcome.spokenBoth);
    });
  });

  group('degraded and failure paths never throw', () {
    test('am-ET missing -> English still speaks, Amharic is simply skipped',
        () async {
      final backend =
          FakeTtsBackend(availableLanguages: const <String>['en-US']);
      final tts = TtsService(backend: backend);
      await tts.initialize();

      final outcome = await tts.announce(emission(highResult()));

      expect(outcome, SpeechOutcome.spokenEnglishOnly);
      expect(outcome.didSpeak, isTrue);
      expect(backend.spoken, hasLength(1));
      expect(backend.spoken.single.text, 'water');
      expect(backend.spoken.single.language, 'en-US');
      expect(tts.isAmharicDegraded, isTrue,
          reason: 'the UI needs this to show its calm note');
    });

    test('no engine -> no throw, nothing spoken, no pretending', () async {
      final backend = FakeTtsBackend(throwOnInitialize: true);
      final tts = TtsService(backend: backend);
      await tts.initialize();

      final outcome = await tts.announce(emission(highResult()));

      expect(outcome, SpeechOutcome.suppressedNoVoice);
      expect(outcome.didSpeak, isFalse);
      expect(backend.spoken, isEmpty);
      await expectLater(tts.stop(), completes);
      await expectLater(tts.dispose(), completes);
    });

    test('an engine that throws mid-utterance reports failed, not success',
        () async {
      final backend = FakeTtsBackend(throwOnSpeak: true);
      final tts = TtsService(backend: backend);
      await tts.initialize();

      final outcome = await tts.announce(emission(highResult()));

      expect(outcome, SpeechOutcome.failed);
      expect(outcome.didSpeak, isFalse);
      expect(tts.lastError, isA<StateError>());
    });

    test('speaking before initialize is refused, not attempted', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);

      expect(await tts.speakResult(highResult()),
          SpeechOutcome.suppressedNotInitialized);
      expect(backend.spoken, isEmpty);
    });

    test('a not-yet-initialized announce is retried once ready', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);
      final snapshot = emission(highResult());

      expect(await tts.announce(snapshot),
          SpeechOutcome.suppressedNotInitialized);
      await tts.initialize();
      expect(await tts.announce(snapshot), SpeechOutcome.spokenBoth);
    });

    test('disabled speech suppresses audio but is not an error', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);
      await tts.initialize();
      await tts.setEnabled(false);

      expect(await tts.announce(emission(highResult())),
          SpeechOutcome.suppressedDisabled);
      expect(backend.spoken, isEmpty);

      await tts.setEnabled(true);
      expect(await tts.announce(emission(highResult())),
          SpeechOutcome.spokenBoth);
    });

    test('an untranslated label is reported, never spoken as fake Amharic',
        () async {

      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);
      await tts.initialize();

      final outcome = await tts.announce(
        emission(RecognitionResult(
          label: 'label_5',
          confidence: 0.95,
          labelIndex: 5,
        )),
      );

      expect(outcome, SpeechOutcome.spokenEnglishOnlyMissingTranslation);
      expect(tts.hasMissingTranslations, isTrue);
      expect(tts.missingTranslationLabels, contains('label_5'));
      expect(backend.spoken, hasLength(1));
      expect(backend.spoken.single.language, 'en-US');
    });
  });

  group('utterance content', () {
    test('Amharic is spoken first, in Ethiopic, then English', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);
      await tts.initialize();

      await tts.announce(emission(highResult()));

      expect(backend.spoken, hasLength(2));
      expect(backend.spoken.first.language, 'am-ET');
      expect(backend.spoken.first.text, waterAmharic);
      expect(isEthiopicScript(backend.spoken.first.text), isTrue);
      expect(backend.spoken.last.language, 'en-US');
      expect(backend.spoken.last.text, 'water');
    });

    test('the English display form is used, not the raw label', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);
      await tts.initialize();

      await tts.announce(
        emission(highResult(label: 'thankyou', index: 1)),
      );

      expect(backend.spoken.last.text, 'thank you');
    });

    test('stop() reaches the engine', () async {
      final backend = FakeTtsBackend();
      final tts = TtsService(backend: backend);
      await tts.initialize();

      await tts.announce(emission(highResult()));
      final before = backend.stopCount;
      await tts.stop();
      expect(backend.stopCount, before + 1);
    });
  });
}
