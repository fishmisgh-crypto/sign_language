import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/models/hand_landmarks.dart';
import 'package:sign_language_app/services/landmark_normalizer.dart';

HandLandmarks buildHand(
  List<List<double>> points, {
  Handedness handedness = Handedness.right,
}) {
  assert(points.length <= kLandmarksPerHand);
  final list = <Landmark3D>[
    for (final p in points) Landmark3D(p[0], p[1], p[2]),
    for (var i = points.length; i < kLandmarksPerHand; i++)
      const Landmark3D.zero(),
  ];
  return HandLandmarks(handedness: handedness, landmarks: list);
}

HandLandmarks syntheticHand({
  Handedness handedness = Handedness.right,
  double offsetX = 0.4,
  double offsetY = 0.5,
  double offsetZ = -0.1,
}) {
  final points = <List<double>>[];
  for (var i = 0; i < kLandmarksPerHand; i++) {
    final t = i / kLandmarksPerHand;
    points.add(<double>[
      offsetX + 0.10 * math.cos(t * math.pi * 2) * (0.3 + t),
      offsetY + 0.10 * math.sin(t * math.pi * 2) * (0.3 + t),
      offsetZ + 0.03 * t,
    ]);
  }
  return buildHand(points, handedness: handedness);
}

double normOfLandmark(Float32List features, int i) {
  final b = i * kCoordsPerLandmark;
  final x = features[b], y = features[b + 1], z = features[b + 2];
  return math.sqrt(x * x + y * y + z * z);
}

void main() {
  group('normalizeHand — contract section 3', () {
    test('3.2 translate: the wrist ends up exactly at the origin', () {
      final features = LandmarkNormalizer.normalizeHand(syntheticHand());
      expect(features[0], 0.0, reason: 'wrist x');
      expect(features[1], 0.0, reason: 'wrist y');
      expect(features[2], 0.0, reason: 'wrist z');
    });

    test('3.2 translate is applied to z as well as x and y', () {

      final hand = buildHand(<List<double>>[
        <double>[0.5, 0.5, 5.0],
        <double>[0.6, 0.5, 5.1],
        <double>[0.7, 0.5, 5.2],
      ]);
      final features = LandmarkNormalizer.normalizeHand(hand);
      expect(features[2], 0.0);
      expect(features.any((v) => v.isNaN), isFalse);
    });

    test('3.3 scale: the maximum landmark norm is exactly 1.0', () {
      final features = LandmarkNormalizer.normalizeHand(syntheticHand());
      var maxNorm = 0.0;
      for (var i = 0; i < kLandmarksPerHand; i++) {
        maxNorm = math.max(maxNorm, normOfLandmark(features, i));
      }
      expect(maxNorm, closeTo(1.0, 1e-6));
    });

    test('3.3 scale invariance: same shape at 30cm and 80cm normalizes '
        'identically', () {

      final near = syntheticHand();
      final far = HandLandmarks(
        handedness: near.handedness,
        landmarks: near.landmarks
            .map((p) => Landmark3D(p.x * 0.25, p.y * 0.25, p.z * 0.25))
            .toList(),
      );
      final a = LandmarkNormalizer.normalizeHand(near);
      final b = LandmarkNormalizer.normalizeHand(far);
      for (var i = 0; i < kFeaturesPerHand; i++) {
        expect(a[i], closeTo(b[i], 1e-5), reason: 'feature $i');
      }
    });

    test('3.3 translation invariance: moving the whole hand does not change '
        'the features', () {
      final base = syntheticHand();
      final moved = HandLandmarks(
        handedness: base.handedness,
        landmarks: base.landmarks
            .map((p) => Landmark3D(p.x + 0.3, p.y - 0.2, p.z + 0.05))
            .toList(),
      );
      final a = LandmarkNormalizer.normalizeHand(base);
      final b = LandmarkNormalizer.normalizeHand(moved);
      for (var i = 0; i < kFeaturesPerHand; i++) {
        expect(a[i], closeTo(b[i], 1e-5), reason: 'feature $i');
      }
    });

    test('3.1 missing hand: null yields 63 zeros', () {
      final features = LandmarkNormalizer.normalizeHand(null);
      expect(features.length, kFeaturesPerHand);
      expect(features.every((v) => v == 0.0), isTrue);
    });

    test('3.3 degenerate hand: all points coincident yields zeros, not NaN',
        () {

      final hand = buildHand(
        List<List<double>>.generate(
          kLandmarksPerHand,
          (_) => <double>[0.5, 0.5, 0.5],
        ),
      );
      final features = LandmarkNormalizer.normalizeHand(hand);
      expect(features.any((v) => v.isNaN), isFalse);
      expect(features.any((v) => v.isInfinite), isFalse);
      expect(features.every((v) => v == 0.0), isTrue);
    });

    test('3.3 near-degenerate hand just below epsilon is treated as missing',
        () {

      final hand = buildHand(
        List<List<double>>.generate(
          kLandmarksPerHand,
          (i) => <double>[0.5 + i * 1e-9, 0.5, 0.5],
        ),
      );
      final features = LandmarkNormalizer.normalizeHand(hand);
      expect(features.every((v) => v == 0.0), isTrue);
      expect(features.any((v) => v.isNaN), isFalse);
    });

    test('3.3 hand just above epsilon still normalizes, without NaN', () {
      final hand = buildHand(
        List<List<double>>.generate(
          kLandmarksPerHand,
          (i) => <double>[0.5 + i * 1e-5, 0.5, 0.5],
        ),
      );
      final features = LandmarkNormalizer.normalizeHand(hand);
      expect(features.any((v) => v.isNaN), isFalse);
      expect(features.any((v) => v.isInfinite), isFalse);
      var maxNorm = 0.0;
      for (var i = 0; i < kLandmarksPerHand; i++) {
        maxNorm = math.max(maxNorm, normOfLandmark(features, i));
      }
      expect(maxNorm, closeTo(1.0, 1e-5));
    });

    test('3.4 z is not dropped', () {
      final features = LandmarkNormalizer.normalizeHand(syntheticHand());
      final anyNonZeroZ = <bool>[
        for (var i = 0; i < kLandmarksPerHand; i++)
          features[i * kCoordsPerLandmark + 2] != 0.0,
      ].any((e) => e);
      expect(anyNonZeroZ, isTrue,
          reason: 'z must survive normalization, contract 3.4');
    });

    test('output is exactly 63 values', () {
      expect(LandmarkNormalizer.normalizeHand(syntheticHand()).length, 63);
    });
  });

  group('normalizeFrame — contract section 2 layout and 3.5 handedness', () {
    test('produces exactly 126 values', () {
      final frame = FrameLandmarks(
        left: syntheticHand(handedness: Handedness.left),
        right: syntheticHand(handedness: Handedness.right),
      );
      expect(LandmarkNormalizer.normalizeFrame(frame).length, 126);
    });

    test('a left hand populates 0..62 and leaves 63..125 zero', () {
      final frame = FrameLandmarks(
        left: syntheticHand(handedness: Handedness.left),
      );
      final f = LandmarkNormalizer.normalizeFrame(frame);
      expect(f.sublist(0, kFeaturesPerHand).any((v) => v != 0.0), isTrue);
      expect(
        f.sublist(kFeaturesPerHand).every((v) => v == 0.0),
        isTrue,
        reason: 'right block must be zero when only a left hand is present',
      );
    });

    test('a right hand populates 63..125 and leaves 0..62 zero', () {
      final frame = FrameLandmarks(
        right: syntheticHand(handedness: Handedness.right),
      );
      final f = LandmarkNormalizer.normalizeFrame(frame);
      expect(f.sublist(0, kFeaturesPerHand).every((v) => v == 0.0), isTrue);
      expect(f.sublist(kFeaturesPerHand).any((v) => v != 0.0), isTrue);
    });

    test('3.5 THE MIRROR TRAP: block assignment follows MediaPipe handedness, '
        'not screen x-position', () {

      final leftHandOnTheRightOfScreen = syntheticHand(
        handedness: Handedness.left,
        offsetX: 0.9,
      );
      final rightHandOnTheLeftOfScreen = syntheticHand(
        handedness: Handedness.right,
        offsetX: 0.1,
      );

      final frame = FrameLandmarks.fromDetections(<HandLandmarks>[
        leftHandOnTheRightOfScreen,
        rightHandOnTheLeftOfScreen,
      ]);

      expect(frame.left?.handedness, Handedness.left);
      expect(frame.right?.handedness, Handedness.right);

      final f = LandmarkNormalizer.normalizeFrame(frame);

      for (var i = 0; i < kFeaturesPerHand; i++) {
        expect(f[i], closeTo(f[kFeaturesPerHand + i], 1e-5), reason: 'i=$i');
      }
    });

    test('3.1 empty frame is all zeros (padding for the masking layer)', () {
      final f = LandmarkNormalizer.normalizeFrame(const FrameLandmarks.empty());
      expect(f.length, 126);
      expect(f.every((v) => v == 0.0), isTrue);
    });
  });

  group('resample — contract section 4', () {
    Float32List frameFilledWith(double v) =>
        Float32List.fromList(List<double>.filled(kFeaturesPerFrame, v));

    test('10 frames -> 32 timesteps, keeping all 10 then zero-padding', () {
      final indices = LandmarkNormalizer.resampleIndices(10);
      expect(indices.length, 32);
      expect(indices.sublist(0, 10), <int>[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(indices.sublist(10).every((i) => i == -1), isTrue);
    });

    test('10 frames -> the padded tail of the buffer is zero', () {
      final frames = <Float32List>[
        for (var i = 0; i < 10; i++) frameFilledWith(i + 1.0),
      ];
      final out = LandmarkNormalizer.resample(frames);
      expect(out.length, 32 * 126);

      for (var t = 0; t < 10; t++) {
        expect(out[t * kFeaturesPerFrame], closeTo(t + 1.0, 1e-6));
      }

      for (var t = 10; t < 32; t++) {
        final slice = out.sublist(
          t * kFeaturesPerFrame,
          (t + 1) * kFeaturesPerFrame,
        );
        expect(slice.every((v) => v == 0.0), isTrue, reason: 't=$t');
      }
    });

    test('100 frames -> 32 timesteps, uniform subsample with no padding', () {
      final indices = LandmarkNormalizer.resampleIndices(100);
      expect(indices.length, 32);
      expect(indices.contains(-1), isFalse, reason: 'no padding when n > 32');
      expect(indices.first, 0, reason: 'window start is included');
      expect(indices.last, 99, reason: 'window end is included');

      for (var i = 1; i < indices.length; i++) {
        expect(indices[i], greaterThanOrEqualTo(indices[i - 1]));
      }
      expect(indices.every((i) => i >= 0 && i < 100), isTrue);
    });

    test('100 frames -> buffer is fully populated, in source order', () {
      final frames = <Float32List>[
        for (var i = 0; i < 100; i++) frameFilledWith(i + 1.0),
      ];
      final out = LandmarkNormalizer.resample(frames);
      expect(out.length, 32 * 126);
      var previous = 0.0;
      for (var t = 0; t < 32; t++) {
        final v = out[t * kFeaturesPerFrame];
        expect(v, greaterThan(0.0), reason: 'no padding expected at t=$t');
        expect(v, greaterThanOrEqualTo(previous));
        previous = v;
      }
    });

    test('exactly 32 frames is the identity', () {
      final indices = LandmarkNormalizer.resampleIndices(32);
      expect(indices, List<int>.generate(32, (i) => i));
    });

    test('0 frames -> all padding, all zeros, no crash', () {
      final out = LandmarkNormalizer.resample(<Float32List>[]);
      expect(out.length, 32 * 126);
      expect(out.every((v) => v == 0.0), isTrue);
    });

    test('1 frame -> that frame then padding', () {
      final out = LandmarkNormalizer.resample(<Float32List>[
        frameFilledWith(7.0),
      ]);
      expect(out[0], closeTo(7.0, 1e-6));
      expect(out[kFeaturesPerFrame], 0.0);
    });

    test('33 frames -> 32, dropping exactly one', () {
      final indices = LandmarkNormalizer.resampleIndices(33);
      expect(indices.length, 32);
      expect(indices.first, 0);
      expect(indices.last, 32);
      expect(indices.toSet().length, 32, reason: 'no duplicated source frame');
    });
  });

  group('buildWindow and toModelInput — contract section 2', () {
    test('raw frames straight through to a [1, 32, 126] nested input', () {
      final frames = <FrameLandmarks>[
        for (var i = 0; i < 45; i++)
          FrameLandmarks(right: syntheticHand(offsetX: 0.3 + i * 0.001)),
      ];
      final flat = LandmarkNormalizer.buildWindow(frames);
      expect(flat.length, 32 * 126);

      final input = LandmarkNormalizer.toModelInput(flat);
      expect(input.length, 1, reason: 'batch');
      expect(input[0].length, 32, reason: 'timesteps');
      expect(input[0][0].length, 126, reason: 'features');
      expect(
        input[0].expand((row) => row).any((v) => v.isNaN),
        isFalse,
      );
    });

    test('a window in which the hands are never seen is all zeros', () {
      final frames = <FrameLandmarks>[
        for (var i = 0; i < 20; i++) const FrameLandmarks.empty(),
      ];
      final flat = LandmarkNormalizer.buildWindow(frames);
      expect(flat.every((v) => v == 0.0), isTrue);
    });
  });
}
