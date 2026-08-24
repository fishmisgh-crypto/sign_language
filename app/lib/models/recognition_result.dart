import 'recognition_state.dart';

enum ConfidenceLevel {

  high,

  low,

  none;

  bool get isPresentable => this != ConfidenceLevel.none;
}

const double kHighConfidenceThreshold = 0.70;

const double kLowConfidenceThreshold = 0.45;

const int kStabilityWindows = 3;

ConfidenceLevel confidenceLevelFor(double pMax) {
  if (pMax >= kHighConfidenceThreshold) return ConfidenceLevel.high;
  if (pMax >= kLowConfidenceThreshold) return ConfidenceLevel.low;
  return ConfidenceLevel.none;
}

class RecognitionResult {
  RecognitionResult({
    required this.label,
    required this.confidence,
    required this.labelIndex,
  }) : level = confidenceLevelFor(confidence);

  const RecognitionResult.withLevel({
    required this.label,
    required this.confidence,
    required this.level,
    this.labelIndex = -1,
  });

  final String label;

  final double confidence;

  final int labelIndex;

  final ConfidenceLevel level;

  bool get shouldAutoSpeak => level == ConfidenceLevel.high;

  RecognitionState get impliedState => switch (level) {
    ConfidenceLevel.high => RecognitionState.highConfidence,
    ConfidenceLevel.low => RecognitionState.lowConfidence,
    ConfidenceLevel.none => RecognitionState.recognizing,
  };

  @override
  String toString() =>
      'RecognitionResult($label, ${confidence.toStringAsFixed(3)}, $level)';

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecognitionResult &&
          other.label == label &&
          other.confidence == confidence &&
          other.level == level &&
          other.labelIndex == labelIndex;

  @override
  int get hashCode => Object.hash(label, confidence, level, labelIndex);
}

class RecognitionSnapshot {
  const RecognitionSnapshot({
    required this.state,
    this.result,
    this.message,
    this.isNewEmission = false,
  });

  const RecognitionSnapshot.idle()
    : state = RecognitionState.idle,
      result = null,
      message = null,
      isNewEmission = false;

  final RecognitionState state;

  final RecognitionResult? result;

  final String? message;

  final bool isNewEmission;

  bool get shouldAutoSpeak =>
      isNewEmission && (result?.shouldAutoSpeak ?? false);

  RecognitionSnapshot copyWith({
    RecognitionState? state,
    RecognitionResult? result,
    String? message,
    bool? isNewEmission,
  }) => RecognitionSnapshot(
    state: state ?? this.state,
    result: result ?? this.result,
    message: message ?? this.message,
    isNewEmission: isNewEmission ?? this.isNewEmission,
  );

  @override
  String toString() =>
      'RecognitionSnapshot($state, $result, new: $isNewEmission)';
}
