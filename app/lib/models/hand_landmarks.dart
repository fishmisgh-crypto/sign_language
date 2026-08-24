library;

const int kLandmarksPerHand = 21;

const int kCoordsPerLandmark = 3;

const int kFeaturesPerHand = kLandmarksPerHand * kCoordsPerLandmark;

const int kFeaturesPerFrame = kFeaturesPerHand * 2;

const int kTimesteps = 32;

const int kWristIndex = 0;

const double kDegenerateScaleEpsilon = 1e-6;

enum Handedness {

  left,

  right,
}

class Landmark3D {
  const Landmark3D(this.x, this.y, this.z);

  const Landmark3D.zero() : x = 0.0, y = 0.0, z = 0.0;

  final double x;
  final double y;
  final double z;

  @override
  String toString() =>
      'Landmark3D(${x.toStringAsFixed(4)}, ${y.toStringAsFixed(4)}, '
      '${z.toStringAsFixed(4)})';

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Landmark3D && other.x == x && other.y == y && other.z == z;

  @override
  int get hashCode => Object.hash(x, y, z);
}

class HandLandmarks {
  HandLandmarks({required this.handedness, required this.landmarks})
    : assert(
        landmarks.length == kLandmarksPerHand,
        'MediaPipe emits exactly $kLandmarksPerHand landmarks per hand, '
        'got ${landmarks.length}. A short list means the landmark source is '
        'not the MediaPipe topology the model was trained on.',
      );

  final Handedness handedness;

  final List<Landmark3D> landmarks;

  @override
  String toString() => 'HandLandmarks($handedness, ${landmarks.length} pts)';
}

class FrameLandmarks {
  const FrameLandmarks({this.left, this.right});

  const FrameLandmarks.empty() : left = null, right = null;

  factory FrameLandmarks.fromDetections(Iterable<HandLandmarks> hands) {
    HandLandmarks? left;
    HandLandmarks? right;
    for (final hand in hands) {
      switch (hand.handedness) {
        case Handedness.left:
          left ??= hand;
        case Handedness.right:
          right ??= hand;
      }
    }
    return FrameLandmarks(left: left, right: right);
  }

  final HandLandmarks? left;
  final HandLandmarks? right;

  bool get isEmpty => left == null && right == null;

  bool get hasAnyHand => !isEmpty;

  int get handCount => (left == null ? 0 : 1) + (right == null ? 0 : 1);

  @override
  String toString() => 'FrameLandmarks(left: ${left != null}, '
      'right: ${right != null})';
}
