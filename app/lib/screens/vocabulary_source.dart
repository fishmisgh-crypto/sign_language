library;

import '../services/translation_service.dart';
import 'dart:convert';

import 'package:flutter/services.dart';

class VocabularyEntry {
  const VocabularyEntry({required this.english, required this.amharic});

  final String english;

  final String amharic;

  bool get hasAmharic => amharic.isNotEmpty;

  String get displayEnglish => switch (english) {
    'thankyou' => 'Thank you',
    _ => english.isEmpty
        ? english
        : english[0].toUpperCase() + english.substring(1),
  };

  @override
  String toString() => 'VocabularyEntry($english, $amharic)';
}

abstract interface class VocabularySource {
  Future<List<VocabularyEntry>> load();
}

abstract final class InterimAmharic {

  static final TranslationService _service = TranslationService();

  static String forLabel(String label) => _service.lookup(label)?.amharic ?? '';

  static Map<String, String> get byLabel => <String, String>{
        for (final e in _service.entries) e.label: e.amharic,
      };

  static List<String> get fallbackOrder => _service.labels;
}

class BundledVocabularySource implements VocabularySource {
  const BundledVocabularySource({
    this.assetPath = 'assets/models/labels.json',
    this.bundle,
  });

  final String assetPath;

  final AssetBundle? bundle;

  @override
  Future<List<VocabularyEntry>> load() async {
    final labels = await _readLabels();
    return <VocabularyEntry>[
      for (final label in labels)
        VocabularyEntry(
          english: label,
          amharic: InterimAmharic.forLabel(label),
        ),
    ];
  }

  Future<List<String>> _readLabels() async {
    try {
      final raw = await (bundle ?? rootBundle).loadString(assetPath);
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        return <String>[
          for (final entry in decoded)
            if (entry is String) entry,
        ];
      }
    } on Object {
      return InterimAmharic.fallbackOrder;
    }
    return InterimAmharic.fallbackOrder;
  }
}

class InMemoryVocabularySource implements VocabularySource {
  const InMemoryVocabularySource(this.entries);

  final List<VocabularyEntry> entries;

  @override
  Future<List<VocabularyEntry>> load() async => entries;
}
