library;

const int kEthiopicBlockStart = 0x1200;

const int kEthiopicBlockEnd = 0x137F;

bool isEthiopicScript(String text) {
  if (text.trim().isEmpty) return false;
  for (final rune in text.runes) {
    if (rune == 0x20 || rune == 0x09 || rune == 0x0A || rune == 0x0D) continue;
    if (rune < kEthiopicBlockStart || rune > kEthiopicBlockEnd) return false;
  }
  return true;
}

class VocabularyTranslation {
  const VocabularyTranslation({
    required this.label,
    required this.english,
    required this.amharic,
    required this.transliteration,
    this.note,
  });

  final String label;

  final String english;

  final String amharic;

  final String transliteration;

  final String? note;

  @override
  String toString() => 'VocabularyTranslation($label -> $amharic '
      '/$transliteration/)';
}

class MissingTranslationException implements Exception {
  MissingTranslationException(this.missingLabels, this.knownLabels);

  final List<String> missingLabels;

  final List<String> knownLabels;

  @override
  String toString() =>
      'MissingTranslationException: no Amharic translation for '
      '${missingLabels.map((l) => '"$l"').join(', ')}. '
      'The translation table (docs/vocabulary.md section 2) covers: '
      '${knownLabels.join(', ')}. '
      'A label present in labels.json but absent here means the two have '
      'drifted apart; fix the table rather than falling back to English.';
}

class InvalidTranslationTableException implements Exception {
  InvalidTranslationTableException(this.problems);

  final List<String> problems;

  @override
  String toString() =>
      'InvalidTranslationTableException:\n  ${problems.join('\n  ')}';
}

const List<VocabularyTranslation> kVocabularyTranslations =
    <VocabularyTranslation>[
  VocabularyTranslation(
    label: 'hello',
    english: 'hello',
    amharic: 'ሰላም',
    transliteration: 'selam',
    note: 'Also means peace; the standard greeting.',
  ),
  VocabularyTranslation(
    label: 'bye',
    english: 'bye',
    amharic: 'ደህና ሁን',
    transliteration: 'dehna hun',
    note: 'Addresses a man. ደህና ሁኚ (woman) / ደህና ይሁኑ (polite). ቻው may read more naturally.',
  ),
  VocabularyTranslation(
    label: 'thankyou',
    english: 'thank you',
    amharic: 'አመሰግናለሁ',
    transliteration: 'ameseginalehu',
  ),
  VocabularyTranslation(
    label: 'please',
    english: 'please',
    amharic: 'እባክዎ',
    transliteration: 'ebakwo',
    note: 'Polite and ungendered. Gendered alternatives እባክህ (to a man), እባክሽ (to a woman); the app cannot know the addressee.',
  ),
  VocabularyTranslation(
    label: 'yes',
    english: 'yes',
    amharic: 'አዎ',
    transliteration: 'awo',
  ),
  VocabularyTranslation(
    label: 'no',
    english: 'no',
    amharic: 'አይ',
    transliteration: 'ay',
    note: 'Changed from አይደለም, which reads closer to (it is not) than a bare refusal. አይሆንም is a third option.',
  ),
  VocabularyTranslation(
    label: 'water',
    english: 'water',
    amharic: 'ውሃ',
    transliteration: 'wuha',
  ),
  VocabularyTranslation(
    label: 'food',
    english: 'food',
    amharic: 'ምግብ',
    transliteration: 'migib',
  ),
  VocabularyTranslation(
    label: 'drink',
    english: 'drink',
    amharic: 'መጠጣት',
    transliteration: "met'et'at",
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'milk',
    english: 'milk',
    amharic: 'ወተት',
    transliteration: 'wetet',
  ),
  VocabularyTranslation(
    label: 'hungry',
    english: 'hungry',
    amharic: 'ራበኝ',
    transliteration: 'rabegn',
    note: 'Statement form: I am hungry, not the noun ረሃብ.',
  ),
  VocabularyTranslation(
    label: 'thirsty',
    english: 'thirsty',
    amharic: 'ጠማኝ',
    transliteration: "t'emagn",
    note: 'Statement form: I am thirsty.',
  ),
  VocabularyTranslation(
    label: 'potty',
    english: 'bathroom',
    amharic: 'ሽንት ቤት',
    transliteration: 'shint bet',
  ),
  VocabularyTranslation(
    label: 'snack',
    english: 'snack',
    amharic: 'መክሰስ',
    transliteration: 'mekses',
    note: 'Plausible but unverified.',
  ),
  VocabularyTranslation(
    label: 'sick',
    english: 'sick',
    amharic: 'አሞኛል',
    transliteration: 'amognal',
    note: 'Statement form: I feel ill.',
  ),
  VocabularyTranslation(
    label: 'hot',
    english: 'hot',
    amharic: 'ሞቃት',
    transliteration: 'moqat',
    note: 'Adjective. ሞቀኝ (I feel hot) fits better if the sign is about the speaker.',
  ),
  VocabularyTranslation(
    label: 'happy',
    english: 'happy',
    amharic: 'ደስ ብሎኛል',
    transliteration: 'des blognal',
  ),
  VocabularyTranslation(
    label: 'sad',
    english: 'sad',
    amharic: 'አዝኛለሁ',
    transliteration: 'aznyalehu',
  ),
  VocabularyTranslation(
    label: 'mad',
    english: 'mad',
    amharic: 'ተናድጃለሁ',
    transliteration: 'tenadjalehu',
    note: 'Plausible but unverified.',
  ),
  VocabularyTranslation(
    label: 'sleepy',
    english: 'sleepy',
    amharic: 'እንቅልፌ መጣ',
    transliteration: "inqilfe met'a",
    note: 'Literal: my sleep has come. Least certain entry in this table.',
  ),
  VocabularyTranslation(
    label: 'sleep',
    english: 'sleep',
    amharic: 'መተኛት',
    transliteration: 'metegnat',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'wait',
    english: 'wait',
    amharic: 'መቆየት',
    transliteration: 'meqoyet',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'mom',
    english: 'mom',
    amharic: 'እናት',
    transliteration: 'enat',
  ),
  VocabularyTranslation(
    label: 'dad',
    english: 'dad',
    amharic: 'አባት',
    transliteration: 'abat',
  ),
  VocabularyTranslation(
    label: 'man',
    english: 'man',
    amharic: 'ወንድ',
    transliteration: 'wend',
  ),
  VocabularyTranslation(
    label: 'girl',
    english: 'girl',
    amharic: 'ሴት ልጅ',
    transliteration: 'set lij',
  ),
  VocabularyTranslation(
    label: 'boy',
    english: 'boy',
    amharic: 'ወንድ ልጅ',
    transliteration: 'wend lij',
  ),
  VocabularyTranslation(
    label: 'person',
    english: 'person',
    amharic: 'ሰው',
    transliteration: 'sew',
  ),
  VocabularyTranslation(
    label: 'home',
    english: 'home',
    amharic: 'ቤት',
    transliteration: 'bet',
  ),
  VocabularyTranslation(
    label: 'store',
    english: 'store',
    amharic: 'ሱቅ',
    transliteration: 'suq',
  ),
  VocabularyTranslation(
    label: 'go',
    english: 'go',
    amharic: 'መሄድ',
    transliteration: 'mehed',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'finish',
    english: 'finish',
    amharic: 'መጨረስ',
    transliteration: 'mecheres',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'open',
    english: 'open',
    amharic: 'መክፈት',
    transliteration: 'mekfet',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'close',
    english: 'close',
    amharic: 'መዝጋት',
    transliteration: 'mezgat',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'look',
    english: 'look',
    amharic: 'መመልከት',
    transliteration: 'memelket',
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'listen',
    english: 'listen',
    amharic: 'ማዳመጥ',
    transliteration: "madamet'",
    note: 'Infinitive, per the Checkpoint 2 decision that all action words are infinitives and therefore ungendered.',
  ),
  VocabularyTranslation(
    label: 'now',
    english: 'now',
    amharic: 'አሁን',
    transliteration: 'ahun',
  ),
  VocabularyTranslation(
    label: 'later',
    english: 'later',
    amharic: 'በኋላ',
    transliteration: 'behwala',
  ),
  VocabularyTranslation(
    label: 'morning',
    english: 'morning',
    amharic: 'ጠዋት',
    transliteration: "t'ewat",
  ),
  VocabularyTranslation(
    label: 'night',
    english: 'night',
    amharic: 'ሌሊት',
    transliteration: 'lelit',
  ),
];

class TranslationService {

  TranslationService({List<VocabularyTranslation>? entries})
      : _table = <String, VocabularyTranslation>{
          for (final e in entries ?? kVocabularyTranslations)
            _normalize(e.label): e,
        };

  final Map<String, VocabularyTranslation> _table;

  static String _normalize(String label) => label.trim().toLowerCase();

  List<String> get labels =>
      _table.values.map((e) => e.label).toList(growable: false);

  List<VocabularyTranslation> get entries =>
      _table.values.toList(growable: false);

  int get length => _table.length;

  bool contains(String label) => _table.containsKey(_normalize(label));

  VocabularyTranslation? lookup(String label) => _table[_normalize(label)];

  VocabularyTranslation translate(String label) {
    final found = _table[_normalize(label)];
    if (found == null) {
      throw MissingTranslationException(<String>[label], labels);
    }
    return found;
  }

  String amharicFor(String label) => translate(label).amharic;

  List<String> missingFor(Iterable<String> candidateLabels) => <String>[
        for (final l in candidateLabels)
          if (!contains(l)) l,
      ];

  void assertCovers(Iterable<String> candidateLabels) {
    final missing = missingFor(candidateLabels);
    if (missing.isNotEmpty) {
      throw MissingTranslationException(missing, labels);
    }
  }

  void validateTable() {
    final problems = <String>[];
    final seen = <String>{};
    for (final e in _table.values) {
      if (e.label.trim().isEmpty) {
        problems.add('An entry has an empty label.');
      }
      if (!seen.add(_normalize(e.label))) {
        problems.add('Duplicate label "${e.label}".');
      }
      if (e.amharic.trim().isEmpty) {
        problems.add('"${e.label}" has an empty Amharic string.');
      } else if (!isEthiopicScript(e.amharic)) {
        problems.add('"${e.label}" has an Amharic value "${e.amharic}" that is '
            'not entirely in the Ethiopic block '
            'U+1200-U+137F — this is what a transliteration pasted into the '
            'script column looks like.');
      }
      if (e.transliteration.trim().isEmpty) {
        problems.add('"${e.label}" has an empty transliteration.');
      }
      if (e.english.trim().isEmpty) {
        problems.add('"${e.label}" has an empty English display form.');
      }
    }
    if (problems.isNotEmpty) {
      throw InvalidTranslationTableException(problems);
    }
  }
}
