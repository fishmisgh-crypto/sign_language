import '../models/recognition_result.dart';
import '../models/recognition_state.dart';

class RecognitionGate {
  RecognitionGate({
    this.stabilityWindows = kStabilityWindows,
    this.labels = const <String>[],
  }) : assert(stabilityWindows >= 1, 'stability requires at least one window');

  final int stabilityWindows;

  final List<String> labels;

  int _streakIndex = -1;
  int _streakCount = 0;
  RecognitionResult? _lastEmitted;

  int get streakCount => _streakCount;

  int get streakIndex => _streakIndex;

  RecognitionResult? get lastEmitted => _lastEmitted;

  RecognitionSnapshot submit(List<double> probabilities) {
    if (probabilities.isEmpty) {
      return const RecognitionSnapshot(
        state: RecognitionState.error,
        message: 'Empty probability vector from the interpreter.',
      );
    }

    var argmax = 0;
    var pMax = probabilities[0];
    for (var i = 1; i < probabilities.length; i++) {
      if (probabilities[i] > pMax) {
        pMax = probabilities[i];
        argmax = i;
      }
    }

    final level = confidenceLevelFor(pMax);

    if (level == ConfidenceLevel.none) {
      _streakIndex = -1;
      _streakCount = 0;
      _lastEmitted = null;
      return const RecognitionSnapshot(state: RecognitionState.recognizing);
    }

    if (argmax == _streakIndex) {
      _streakCount++;
    } else {
      _streakIndex = argmax;
      _streakCount = 1;

      _lastEmitted = null;
    }

    if (_streakCount < stabilityWindows) {
      return const RecognitionSnapshot(state: RecognitionState.recognizing);
    }

    final result = RecognitionResult(
      label: labelFor(argmax),
      confidence: pMax,
      labelIndex: argmax,
    );

    final previous = _lastEmitted;
    final isNew = previous == null ||
        previous.labelIndex != result.labelIndex ||
        previous.level != result.level;
    _lastEmitted = result;

    return RecognitionSnapshot(
      state: result.impliedState,
      result: result,
      isNewEmission: isNew,
    );
  }

  RecognitionSnapshot submitNoHand() {
    _streakIndex = -1;
    _streakCount = 0;
    _lastEmitted = null;
    return const RecognitionSnapshot(state: RecognitionState.noHandDetected);
  }

  String labelFor(int index) {
    if (index >= 0 && index < labels.length) return labels[index];
    return 'label_$index';
  }

  void reset() {
    _streakIndex = -1;
    _streakCount = 0;
    _lastEmitted = null;
  }
}
