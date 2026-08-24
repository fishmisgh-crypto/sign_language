library;

enum FramingIssue {

  none,

  noHands,

  tooFar,

  tooClose,

  partlyOutOfFrame,

  poorTracking;

  bool get isAcceptable => this == FramingIssue.none;
}

abstract final class FramingThresholds {

  static const double minInFrameRatio = 0.90;

  static const double minHandScale = 0.15;

  static const double maxHandScale = 0.60;

  static const double minTrackingConfidence = 0.50;
}

class FrameQuality {
  const FrameQuality({
    required this.handsDetected,
    required this.inFrameRatio,
    required this.meanHandScale,
    required this.trackingConfidence,
  });

  const FrameQuality.noHands()
    : handsDetected = 0,
      inFrameRatio = 0.0,
      meanHandScale = 0.0,
      trackingConfidence = 0.0;

  final int handsDetected;

  final double inFrameRatio;

  final double meanHandScale;

  final double trackingConfidence;

  FramingIssue get issue {
    if (handsDetected <= 0) return FramingIssue.noHands;
    if (inFrameRatio < FramingThresholds.minInFrameRatio) {
      return FramingIssue.partlyOutOfFrame;
    }
    if (meanHandScale > FramingThresholds.maxHandScale) {
      return FramingIssue.tooClose;
    }
    if (meanHandScale < FramingThresholds.minHandScale) {
      return FramingIssue.tooFar;
    }
    if (trackingConfidence < FramingThresholds.minTrackingConfidence) {
      return FramingIssue.poorTracking;
    }
    return FramingIssue.none;
  }

  @override
  String toString() =>
      'FrameQuality(hands: $handsDetected, inFrame: '
      '${inFrameRatio.toStringAsFixed(2)}, scale: '
      '${meanHandScale.toStringAsFixed(2)}, conf: '
      '${trackingConfidence.toStringAsFixed(2)}) -> $issue';
}
