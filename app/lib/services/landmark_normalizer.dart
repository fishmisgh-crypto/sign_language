import 'dart:math' as math;
import 'dart:typed_data';

import '../models/hand_landmarks.dart';

abstract final class LandmarkNormalizer {

  static Float32List normalizeHand(HandLandmarks? hand) {
    final out = Float32List(kFeaturesPerHand);

    if (hand == null) return out;

    final points = hand.landmarks;

    final wrist = points[kWristIndex];
    final tx = Float64List(kLandmarksPerHand);
    final ty = Float64List(kLandmarksPerHand);
    final tz = Float64List(kLandmarksPerHand);

    double maxNormSq = 0.0;
    for (var i = 0; i < kLandmarksPerHand; i++) {
      final dx = points[i].x - wrist.x;
      final dy = points[i].y - wrist.y;

      final dz = points[i].z - wrist.z;
      tx[i] = dx;
      ty[i] = dy;
      tz[i] = dz;
      final normSq = dx * dx + dy * dy + dz * dz;
      if (normSq > maxNormSq) maxNormSq = normSq;
    }

    final scale = math.sqrt(maxNormSq);

    if (scale < kDegenerateScaleEpsilon) return out;

    for (var i = 0; i < kLandmarksPerHand; i++) {
      final base = i * kCoordsPerLandmark;
      out[base] = tx[i] / scale;
      out[base + 1] = ty[i] / scale;
      out[base + 2] = tz[i] / scale;
    }
    return out;
  }

  static Float32List normalizeFrame(FrameLandmarks frame) {
    final out = Float32List(kFeaturesPerFrame);
    final left = normalizeHand(frame.left);
    final right = normalizeHand(frame.right);
    out.setRange(0, kFeaturesPerHand, left);
    out.setRange(kFeaturesPerHand, kFeaturesPerFrame, right);
    return out;
  }

  static List<int> resampleIndices(int sourceLength, {int target = kTimesteps}) {
    assert(target > 1, 'target must exceed 1 for the linspace denominator');
    if (sourceLength <= 0) {
      return List<int>.filled(target, -1);
    }
    if (sourceLength < target) {

      return List<int>.generate(
        target,
        (k) => k < sourceLength ? k : -1,
        growable: false,
      );
    }
    if (sourceLength == target) {
      return List<int>.generate(target, (k) => k, growable: false);
    }
    final denom = target - 1;
    final span = sourceLength - 1;
    return List<int>.generate(target, (k) {

      final idx = (k * span / denom).round();

      return idx < 0 ? 0 : (idx >= sourceLength ? sourceLength - 1 : idx);
    }, growable: false);
  }

  static Float32List resample(
    List<Float32List> frames, {
    int target = kTimesteps,
  }) {
    final out = Float32List(target * kFeaturesPerFrame);
    final indices = resampleIndices(frames.length, target: target);
    for (var t = 0; t < target; t++) {
      final src = indices[t];

      if (src < 0) continue;
      final frame = frames[src];
      assert(
        frame.length == kFeaturesPerFrame,
        'each frame must be $kFeaturesPerFrame values, got ${frame.length}',
      );
      out.setRange(t * kFeaturesPerFrame, (t + 1) * kFeaturesPerFrame, frame);
    }
    return out;
  }

  static Float32List buildWindow(
    List<FrameLandmarks> frames, {
    int target = kTimesteps,
  }) => resample(
    frames.map(normalizeFrame).toList(growable: false),
    target: target,
  );

  static List<List<List<double>>> toModelInput(
    Float32List flat, {
    int target = kTimesteps,
  }) {
    assert(
      flat.length == target * kFeaturesPerFrame,
      'expected ${target * kFeaturesPerFrame} values, got ${flat.length}',
    );
    return <List<List<double>>>[
      List<List<double>>.generate(
        target,
        (t) => List<double>.generate(
          kFeaturesPerFrame,
          (f) => flat[t * kFeaturesPerFrame + f],
          growable: false,
        ),
        growable: false,
      ),
    ];
  }
}
