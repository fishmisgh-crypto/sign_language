library;

import 'dart:async';

import 'package:flutter_tts/flutter_tts.dart';

import '../models/recognition_result.dart';
import 'translation_service.dart';

abstract interface class TtsBackend {

  Future<void> initialize();

  Future<List<String>> languages();

  Future<List<Map<String, String>>> voices();

  Future<bool?> isLanguageAvailable(String language);

  Future<void> setLanguage(String language);
  Future<void> setSpeechRate(double rate);
  Future<void> setPitch(double pitch);

  Future<void> awaitSpeakCompletion(bool awaitCompletion);

  Future<void> speak(String text);
  Future<void> stop();
}

class FlutterTtsBackend implements TtsBackend {
  FlutterTtsBackend([FlutterTts? tts]) : _tts = tts ?? FlutterTts();

  final FlutterTts _tts;

  @override
  Future<void> initialize() async {

    await _tts.awaitSpeakCompletion(true);
  }

  @override
  Future<List<String>> languages() async {
    final raw = await _tts.getLanguages;
    if (raw is! List) return const <String>[];
    return <String>[
      for (final e in raw)
        if (e != null) e.toString(),
    ];
  }

  @override
  Future<List<Map<String, String>>> voices() async {
    final raw = await _tts.getVoices;
    if (raw is! List) return const <Map<String, String>>[];
    return <Map<String, String>>[
      for (final v in raw)
        if (v is Map)
          <String, String>{
            for (final entry in v.entries)
              entry.key.toString(): entry.value?.toString() ?? '',
          },
    ];
  }

  @override
  Future<bool?> isLanguageAvailable(String language) async {
    final raw = await _tts.isLanguageAvailable(language);
    if (raw is bool) return raw;
    if (raw is String) return raw.toLowerCase() == 'true';
    return null;
  }

  @override
  Future<void> setLanguage(String language) => _tts.setLanguage(language);

  @override
  Future<void> setSpeechRate(double rate) => _tts.setSpeechRate(rate);

  @override
  Future<void> setPitch(double pitch) => _tts.setPitch(pitch);

  @override
  Future<void> awaitSpeakCompletion(bool awaitCompletion) =>
      _tts.awaitSpeakCompletion(awaitCompletion);

  @override
  Future<void> speak(String text) => _tts.speak(text);

  @override
  Future<void> stop() => _tts.stop();
}

enum TtsAvailability {

  unknown,

  unavailable,

  full,

  englishOnly,

  amharicOnly,

  noSupportedLanguage;

  bool get canSpeakEnglish =>
      this == TtsAvailability.full || this == TtsAvailability.englishOnly;

  bool get canSpeakAmharic =>
      this == TtsAvailability.full || this == TtsAvailability.amharicOnly;

  bool get canSpeakAnything => canSpeakEnglish || canSpeakAmharic;

  bool get isAmharicDegraded => this == TtsAvailability.englishOnly;
}

enum SpeechOutcome {

  spokenBoth,

  spokenAmharicOnly,

  spokenEnglishOnly,

  spokenEnglishOnlyMissingTranslation,

  suppressedLowConfidence,

  suppressedNoResult,

  suppressedDuplicate,

  suppressedNotInitialized,

  suppressedDisabled,

  suppressedNoVoice,

  failed;

  bool get didSpeak =>
      this == SpeechOutcome.spokenBoth ||
      this == SpeechOutcome.spokenAmharicOnly ||
      this == SpeechOutcome.spokenEnglishOnly ||
      this == SpeechOutcome.spokenEnglishOnlyMissingTranslation;
}

class TtsService {
  TtsService({
    TtsBackend? backend,
    TranslationService? translations,
    this.englishLanguage = 'en-US',
    this.amharicLanguage = 'am-ET',
    this.speechRate,
    this.pitch,
  })  : _backend = backend ?? FlutterTtsBackend(),
        _translations = translations ?? TranslationService();

  final TtsBackend _backend;
  final TranslationService _translations;

  final String englishLanguage;

  final String amharicLanguage;

  final double? speechRate;

  final double? pitch;

  TtsAvailability _availability = TtsAvailability.unknown;
  List<String> _detectedLanguages = const <String>[];
  String? _resolvedEnglishTag;
  String? _resolvedAmharicTag;
  String? _diagnostic;
  Object? _lastError;
  bool _enabled = true;
  bool _speaking = false;
  String? _lastSpokenKey;
  final Set<String> _missingTranslationLabels = <String>{};

  TtsAvailability get availability => _availability;

  bool get isAmharicSpeechAvailable => _availability.canSpeakAmharic;

  bool get isAmharicDegraded => _availability.isAmharicDegraded;

  bool get isSpeechUnavailable => _availability == TtsAvailability.unavailable;

  bool get isInitialized => _availability != TtsAvailability.unknown;

  bool get isEnabled => _enabled;

  List<String> get detectedLanguages =>
      List<String>.unmodifiable(_detectedLanguages);

  String? get resolvedAmharicTag => _resolvedAmharicTag;

  String? get resolvedEnglishTag => _resolvedEnglishTag;

  String? get diagnostic => _diagnostic;

  Object? get lastError => _lastError;

  Set<String> get missingTranslationLabels =>
      Set<String>.unmodifiable(_missingTranslationLabels);

  bool get hasMissingTranslations => _missingTranslationLabels.isNotEmpty;

  Future<TtsAvailability> initialize() async {
    try {
      await _backend.initialize();
      await _backend.awaitSpeakCompletion(true);
      final rate = speechRate;
      if (rate != null) await _backend.setSpeechRate(rate);
      final p = pitch;
      if (p != null) await _backend.setPitch(p);
    } catch (error) {
      _lastError = error;
      _availability = TtsAvailability.unavailable;
      _diagnostic = 'Speech engine unavailable: $error';
      return _availability;
    }

    final tags = <String>[];
    try {
      tags.addAll(await _backend.languages());
    } catch (error) {
      _lastError = error;

      _diagnostic = 'Language enumeration failed: $error';
    }

    try {
      for (final voice in await _backend.voices()) {
        final locale = voice['locale'] ?? voice['language'];
        if (locale != null && locale.isNotEmpty) tags.add(locale);
      }
    } catch (error) {
      _lastError = error;
    }

    _detectedLanguages = List<String>.unmodifiable(<String>{...tags}.toList());

    _resolvedEnglishTag = _resolveTag(_detectedLanguages, englishLanguage);
    _resolvedAmharicTag = _resolveTag(_detectedLanguages, amharicLanguage);

    _resolvedEnglishTag ??= await _probe(englishLanguage);
    _resolvedAmharicTag ??= await _probe(amharicLanguage);

    final hasEnglish = _resolvedEnglishTag != null;
    final hasAmharic = _resolvedAmharicTag != null;

    if (hasEnglish && hasAmharic) {
      _availability = TtsAvailability.full;
      _diagnostic = null;
    } else if (hasEnglish) {
      _availability = TtsAvailability.englishOnly;
      _diagnostic = 'No $amharicLanguage voice on this device; Amharic text '
          'still displays, speech is English-only.';
    } else if (hasAmharic) {
      _availability = TtsAvailability.amharicOnly;
      _diagnostic = 'No $englishLanguage voice on this device.';
    } else if (_detectedLanguages.isEmpty) {
      _availability = TtsAvailability.unavailable;
      _diagnostic ??= 'Speech engine reported no languages and no voices.';
    } else {
      _availability = TtsAvailability.noSupportedLanguage;
      _diagnostic = 'Speech engine supports neither $englishLanguage nor '
          '$amharicLanguage. Found: ${_detectedLanguages.join(', ')}.';
    }
    return _availability;
  }

  Future<void> setEnabled(bool enabled) async {
    _enabled = enabled;
    if (!enabled) await stop();
  }

  Future<SpeechOutcome> announce(RecognitionSnapshot snapshot) async {
    final result = snapshot.result;
    if (result == null || !snapshot.state.hasResult) {
      _lastSpokenKey = null;
      return SpeechOutcome.suppressedNoResult;
    }
    if (!snapshot.isNewEmission) return SpeechOutcome.suppressedDuplicate;

    final key = _keyFor(result);
    if (key == _lastSpokenKey) return SpeechOutcome.suppressedDuplicate;

    if (!result.shouldAutoSpeak) {
      return result.level == ConfidenceLevel.none
          ? SpeechOutcome.suppressedNoResult
          : SpeechOutcome.suppressedLowConfidence;
    }

    _lastSpokenKey = key;
    final outcome = await speakResult(result);

    if (outcome == SpeechOutcome.suppressedNotInitialized ||
        outcome == SpeechOutcome.suppressedDisabled) {
      if (_lastSpokenKey == key) _lastSpokenKey = null;
    }
    return outcome;
  }

  StreamSubscription<RecognitionSnapshot> bind(
    Stream<RecognitionSnapshot> snapshots,
  ) =>
      snapshots.listen(announce);

  Future<SpeechOutcome> speakResult(
    RecognitionResult result, {
    bool userRequested = false,
  }) async {
    if (!_enabled) return SpeechOutcome.suppressedDisabled;
    if (!isInitialized) return SpeechOutcome.suppressedNotInitialized;

    if (result.level == ConfidenceLevel.none) {
      return SpeechOutcome.suppressedNoResult;
    }
    if (!userRequested && !result.shouldAutoSpeak) {
      return SpeechOutcome.suppressedLowConfidence;
    }

    final translation = _translations.lookup(result.label);
    if (translation == null) _missingTranslationLabels.add(result.label);

    final english = translation?.english ?? result.label;
    return _utter(amharic: translation?.amharic, english: english);
  }

  Future<SpeechOutcome> speakAnyway(RecognitionResult result) =>
      speakResult(result, userRequested: true);

  Future<void> stop() async {
    if (!isInitialized || _availability == TtsAvailability.unavailable) return;
    try {
      await _backend.stop();
    } catch (error) {
      _lastError = error;
    } finally {
      _speaking = false;
    }
  }

  void resetSpokenHistory() => _lastSpokenKey = null;

  Future<void> dispose() async {
    await stop();
    _lastSpokenKey = null;
  }

  String _keyFor(RecognitionResult result) =>
      '${result.labelIndex}|${result.label}|${result.level.name}';

  Future<SpeechOutcome> _utter({
    required String? amharic,
    required String english,
  }) async {
    final wantAmharic = _availability.canSpeakAmharic && amharic != null;
    final wantEnglish = _availability.canSpeakEnglish;

    if (!wantAmharic && !wantEnglish) return SpeechOutcome.suppressedNoVoice;

    try {

      if (_speaking) await _backend.stop();
      _speaking = true;

      if (wantAmharic) {
        await _backend.setLanguage(_resolvedAmharicTag ?? amharicLanguage);
        await _backend.speak(amharic);
      }
      if (wantEnglish) {
        await _backend.setLanguage(_resolvedEnglishTag ?? englishLanguage);
        await _backend.speak(english);
      }
    } catch (error) {
      _lastError = error;
      return SpeechOutcome.failed;
    } finally {
      _speaking = false;
    }

    if (wantAmharic && wantEnglish) return SpeechOutcome.spokenBoth;
    if (wantAmharic) return SpeechOutcome.spokenAmharicOnly;

    return _availability.canSpeakAmharic && amharic == null
        ? SpeechOutcome.spokenEnglishOnlyMissingTranslation
        : SpeechOutcome.spokenEnglishOnly;
  }

  static String? _resolveTag(List<String> available, String target) {
    final wanted = _canonical(target);
    final wantedPrimary = _primary(wanted);
    String? variant;
    for (final tag in available) {
      final canonical = _canonical(tag);
      if (canonical == wanted) return tag;
      if (_primary(canonical) == wantedPrimary) variant ??= tag;
    }
    return variant;
  }

  Future<String?> _probe(String tag) async {
    try {
      final available = await _backend.isLanguageAvailable(tag);
      return available == true ? tag : null;
    } catch (error) {
      _lastError = error;
      return null;
    }
  }

  static String _canonical(String tag) =>
      tag.trim().replaceAll('_', '-').toLowerCase();

  static String _primary(String canonicalTag) => canonicalTag.split('-').first;
}
