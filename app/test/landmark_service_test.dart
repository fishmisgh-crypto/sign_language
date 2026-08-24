import 'package:flutter_test/flutter_test.dart';
import 'package:sign_language_app/models/capture_window_event.dart';
import 'package:sign_language_app/models/framing_quality.dart';
import 'package:sign_language_app/models/hand_landmarks.dart';
import 'package:sign_language_app/services/landmark_service.dart';
import 'package:sign_language_app/services/mediapipe_hand_landmarker.dart';

List<double> buildHandCoords({
  required double minX,
  required double maxX,
  required double minY,
  required double maxY,
  int outOfFrameCount = 0,
}) {
  final coords = <double>[];
  for (var i = 0; i < kLandmarksPerHand; i++) {
    final t = i / (kLandmarksPerHand - 1);
    final x = i < outOfFrameCount ? -0.2 : minX + (maxX - minX) * t;
    final y = minY + (maxY - minY) * t;
    coords.addAll(<double>[x, y, 0.0]);
  }
  return coords;
}

Map<Object?, Object?> handEntry({
  required String handedness,
  required List<double> coords,
  double score = 0.95,
}) {
  return <Object?, Object?>{
    'handedness': handedness,
    'handednessScore': score,
    'landmarks': coords,
  };
}

Map<Object?, Object?> payload({
  List<Map<Object?, Object?>> hands = const <Map<Object?, Object?>>[],
  List<double>? pose,
  List<double>? poseVisibility,
  int timestampMs = 0,
  int imageWidth = 720,
  int imageHeight = 1280,
}) {
  return <Object?, Object?>{
    'timestampMs': timestampMs,
    'imageWidth': imageWidth,
    'imageHeight': imageHeight,
    'hands': hands,
    'pose': ?pose,
    'poseVisibility': ?poseVisibility,
  };
}

List<double> buildPoseCoords() {

  return <double>[
    for (var i = 0; i < kPoseLandmarkCount; i++) ...<double>[
      i / 100.0,
      i / 200.0,
      i / 400.0,
    ],
  ];
}

LandmarkFrame frameAt(Duration t, {bool hands = true}) {
  return LandmarkFrame(
    landmarks: hands
        ? FrameLandmarks(
            right: HandLandmarks(
              handedness: Handedness.right,
              landmarks: List<Landmark3D>.filled(
                kLandmarksPerHand,
                const Landmark3D.zero(),
              ),
            ),
          )
        : const FrameLandmarks.empty(),
    quality: const FrameQuality.noHands(),
    timestamp: t,
  );
}

void main() {

  group('handednessFromMediaPipe (contract 3.5)', () {
    test('mirrored input keeps MediaPipe labels verbatim', () {
      expect(
        handednessFromMediaPipe('Left', mirroredInput: true),
        Handedness.left,
      );
      expect(
        handednessFromMediaPipe('Right', mirroredInput: true),
        Handedness.right,
      );
    });

    test('non-mirrored input swaps them, per MediaPipe documentation', () {

      expect(
        handednessFromMediaPipe('Left', mirroredInput: false),
        Handedness.right,
      );
      expect(
        handednessFromMediaPipe('Right', mirroredInput: false),
        Handedness.left,
      );
    });

    test('tolerates case and padding from the native category name', () {
      expect(handednessFromMediaPipe(' left ', mirroredInput: true),
          Handedness.left);
      expect(handednessFromMediaPipe('RIGHT', mirroredInput: true),
          Handedness.right);
    });

    test('returns null for an unusable label rather than guessing a side', () {
      expect(handednessFromMediaPipe('', mirroredInput: true), isNull);
      expect(handednessFromMediaPipe('Unknown', mirroredInput: true), isNull);
    });

    test('the documented convention is mirrored, and is not yet device-verified',
        () {
      expect(kHandednessConvention, HandednessConvention.mirroredInput);
      expect(kHandednessConventionVerifiedOnDevice, isFalse);

      expect(kMirrorInputForMediaPipe, isTrue);
    });
  });

  group('decodeLandmarkPayload handedness routing (contract 3.5)', () {
    test('routes by MediaPipe label, NOT by x-position on screen', () {

      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: 'Right',
              coords: buildHandCoords(
                minX: 0.05,
                maxX: 0.25,
                minY: 0.40,
                maxY: 0.60,
              ),
            ),
            handEntry(
              handedness: 'Left',
              coords: buildHandCoords(
                minX: 0.75,
                maxX: 0.95,
                minY: 0.40,
                maxY: 0.60,
              ),
            ),
          ],
        ),
        mirroredInput: true,
      );

      expect(frame.landmarks.handCount, 2);

      expect(frame.landmarks.right!.landmarks.first.x, closeTo(0.05, 1e-9));

      expect(frame.landmarks.left!.landmarks.first.x, closeTo(0.75, 1e-9));
    });

    test('flipping the mirror flag flips the block assignment, once', () {
      final coords =
          buildHandCoords(minX: 0.40, maxX: 0.60, minY: 0.40, maxY: 0.60);
      final entry = <Map<Object?, Object?>>[
        handEntry(handedness: 'Left', coords: coords),
      ];

      final mirrored =
          decodeLandmarkPayload(payload(hands: entry), mirroredInput: true);
      final notMirrored =
          decodeLandmarkPayload(payload(hands: entry), mirroredInput: false);

      expect(mirrored.landmarks.left, isNotNull);
      expect(mirrored.landmarks.right, isNull);
      expect(notMirrored.landmarks.right, isNotNull);
      expect(notMirrored.landmarks.left, isNull);
    });

    test('an unrecognised label drops the hand instead of guessing', () {
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: '',
              coords: buildHandCoords(
                minX: 0.40,
                maxX: 0.60,
                minY: 0.40,
                maxY: 0.60,
              ),
            ),
          ],
        ),
      );
      expect(frame.landmarks.isEmpty, isTrue);
      expect(frame.issue, FramingIssue.noHands);
    });

    test('landmarks land in MediaPipe canonical order', () {
      final coords =
          buildHandCoords(minX: 0.0, maxX: 1.0, minY: 0.0, maxY: 1.0);
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(handedness: 'Left', coords: coords),
          ],
        ),
      );
      final points = frame.landmarks.left!.landmarks;
      expect(points.length, kLandmarksPerHand);
      for (var i = 0; i < kLandmarksPerHand; i++) {
        expect(points[i].x, closeTo(coords[i * 3], 1e-9));
        expect(points[i].y, closeTo(coords[i * 3 + 1], 1e-9));
        expect(points[i].z, closeTo(coords[i * 3 + 2], 1e-9));
      }
    });
  });

  group('framing telemetry (contract 7.1)', () {
    test('no hands -> zeroed quality and FramingIssue.noHands', () {
      final frame = decodeLandmarkPayload(payload());
      expect(frame.quality.handsDetected, 0);
      expect(frame.quality.inFrameRatio, 0.0);
      expect(frame.quality.meanHandScale, 0.0);
      expect(frame.quality.trackingConfidence, 0.0);
      expect(frame.issue, FramingIssue.noHands);
    });

    test('well-framed hand -> FramingIssue.none', () {
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: 'Left',
              coords: buildHandCoords(
                minX: 0.40,
                maxX: 0.60,
                minY: 0.40,
                maxY: 0.60,
              ),
            ),
          ],
        ),
      );
      expect(frame.quality.handsDetected, 1);
      expect(frame.quality.inFrameRatio, 1.0);
      expect(frame.issue, FramingIssue.none);
    });

    test('inFrameRatio counts MediaPipe out-of-bounds coordinates', () {
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: 'Left',
              coords: buildHandCoords(
                minX: 0.40,
                maxX: 0.60,
                minY: 0.40,
                maxY: 0.60,
                outOfFrameCount: 6,
              ),
            ),
          ],
        ),
      );
      expect(
        frame.quality.inFrameRatio,
        closeTo((kLandmarksPerHand - 6) / kLandmarksPerHand, 1e-9),
      );

      expect(frame.issue, FramingIssue.partlyOutOfFrame);
    });

    test('a tiny hand span reads as tooFar', () {
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: 'Left',
              coords: buildHandCoords(
                minX: 0.50,
                maxX: 0.52,
                minY: 0.50,
                maxY: 0.52,
              ),
            ),
          ],
        ),
      );
      expect(frame.quality.meanHandScale,
          lessThan(FramingThresholds.minHandScale));
      expect(frame.issue, FramingIssue.tooFar);
    });

    test('a hand filling the frame reads as tooClose', () {
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: 'Left',
              coords: buildHandCoords(
                minX: 0.05,
                maxX: 0.95,
                minY: 0.05,
                maxY: 0.95,
              ),
            ),
          ],
        ),
      );
      expect(frame.quality.inFrameRatio, 1.0);
      expect(frame.quality.meanHandScale,
          greaterThan(FramingThresholds.maxHandScale));
      expect(frame.issue, FramingIssue.tooClose);
    });

    test(
        'low confidence reads as poorTracking only when nothing specific '
        'applies', () {
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(
              handedness: 'Left',
              coords: buildHandCoords(
                minX: 0.40,
                maxX: 0.60,
                minY: 0.40,
                maxY: 0.60,
              ),
              score: 0.20,
            ),
          ],
        ),
      );
      expect(frame.quality.trackingConfidence, closeTo(0.20, 1e-9));
      expect(frame.issue, FramingIssue.poorTracking);
    });

    test('trackingConfidence is the mean of the reported scores', () {
      final coords =
          buildHandCoords(minX: 0.40, maxX: 0.60, minY: 0.40, maxY: 0.60);
      final frame = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(handedness: 'Left', coords: coords, score: 0.60),
            handEntry(handedness: 'Right', coords: coords, score: 0.80),
          ],
        ),
      );
      expect(frame.quality.handsDetected, 2);
      expect(frame.quality.trackingConfidence, closeTo(0.70, 1e-9));
    });

    test('meanHandScale is expressed against frame height, not width', () {
      final coords =
          buildHandCoords(minX: 0.40, maxX: 0.60, minY: 0.40, maxY: 0.60);

      final portrait = decodeLandmarkPayload(
        payload(hands: <Map<Object?, Object?>>[
          handEntry(handedness: 'Left', coords: coords),
        ]),
      );
      final square = decodeLandmarkPayload(
        payload(
          hands: <Map<Object?, Object?>>[
            handEntry(handedness: 'Left', coords: coords),
          ],
          imageWidth: 1280,
          imageHeight: 1280,
        ),
      );
      expect(square.quality.meanHandScale,
          greaterThan(portrait.quality.meanHandScale));
    });
  });

  group('pose decoding (contract v2 2 / 3.6)', () {
    test('feature width is 153: 63 + 63 + 27', () {
      expect(kFeaturesPerHand, 63);
      expect(kPoseSubsetFeatures, 27);
      expect(kFeatureVectorLength, 153);
      expect(kPoseSubsetIndices.length, 9);
      expect(kPoseSubsetIndices,
          <int>[0, 11, 12, 13, 14, 15, 16, 23, 24]);
    });

    test('decodes all 33 BlazePose points', () {
      final coords = buildPoseCoords();
      final frame = decodeLandmarkPayload(payload(pose: coords));
      final pose = frame.pose;
      expect(pose, isNotNull);
      expect(pose!.landmarks.length, kPoseLandmarkCount);
      expect(pose.landmarks[16].x, closeTo(0.16, 1e-9));
      expect(pose.landmarks[16].y, closeTo(0.08, 1e-9));
    });

    test('subset preserves the contract order, not sorted index order', () {
      final frame = decodeLandmarkPayload(payload(pose: buildPoseCoords()));
      final subset = frame.pose!.subset;
      expect(subset.length, 9);
      for (var i = 0; i < kPoseSubsetIndices.length; i++) {
        expect(subset[i].x, closeTo(kPoseSubsetIndices[i] / 100.0, 1e-9));
      }
    });

    test('shoulder accessors point at BlazePose 11 and 12', () {
      final frame = decodeLandmarkPayload(payload(pose: buildPoseCoords()));
      expect(frame.pose!.leftShoulder.x, closeTo(0.11, 1e-9));
      expect(frame.pose!.rightShoulder.x, closeTo(0.12, 1e-9));
    });

    test('missing pose is null, which the normalizer renders as 27 zeros', () {
      final frame = decodeLandmarkPayload(payload());
      expect(frame.pose, isNull);
    });

    test('a short pose array is rejected rather than padded', () {
      final frame =
          decodeLandmarkPayload(payload(pose: <double>[0.1, 0.2, 0.3]));
      expect(frame.pose, isNull);
    });

    test('visibility is carried through when present', () {
      final frame = decodeLandmarkPayload(
        payload(
          pose: buildPoseCoords(),
          poseVisibility:
              List<double>.generate(kPoseLandmarkCount, (i) => i / 33.0),
        ),
      );
      expect(frame.pose!.visibility, isNotNull);
      expect(frame.pose!.visibility!.length, kPoseLandmarkCount);
    });
  });

  group('CaptureWindowTracker (contract 7.2)', () {
    late CaptureWindowTracker tracker;
    late List<CaptureWindowEvent> events;

    setUp(() {
      tracker = CaptureWindowTracker(
        windowDuration: const Duration(seconds: 2),
        handsLostGrace: const Duration(milliseconds: 300),
      );
      events = <CaptureWindowEvent>[];
      tracker.events.listen(events.add);
    });

    tearDown(() async => tracker.dispose());

    test('stays idle until a hand appears', () async {
      tracker.onFrame(frameAt(Duration.zero, hands: false));
      tracker.onFrame(frameAt(const Duration(milliseconds: 500), hands: false));
      await pumpEventQueue();
      expect(events, isEmpty);
      expect(tracker.isCapturing, isFalse);
    });

    test('started then progress on the first frame with a hand', () async {
      tracker.onFrame(frameAt(Duration.zero));
      await pumpEventQueue();
      expect(events.first, isA<CaptureWindowStarted>());
      expect(events[1], CaptureWindowProgress(0.0));
      expect(tracker.isCapturing, isTrue);
    });

    test('progress tracks elapsed time, not frame count', () async {
      tracker.onFrame(frameAt(Duration.zero));
      tracker.onFrame(frameAt(const Duration(milliseconds: 500)));
      tracker.onFrame(frameAt(const Duration(milliseconds: 1500)));
      await pumpEventQueue();
      final progress = events.whereType<CaptureWindowProgress>().toList();
      expect(progress.map((e) => e.value), <double>[0.0, 0.25, 0.75]);
    });

    test('completes at the end of the window', () async {
      tracker.onFrame(frameAt(Duration.zero));
      tracker.onFrame(frameAt(const Duration(seconds: 2)));
      await pumpEventQueue();
      expect(events.last, isA<CaptureWindowCompleted>());
      expect(
        events[events.length - 2],
        CaptureWindowProgress(1.0),
      );
      expect(tracker.isCapturing, isFalse);
    });

    test('aborts when hands leave frame beyond the grace period', () async {
      tracker.onFrame(frameAt(Duration.zero));
      tracker.onFrame(frameAt(const Duration(milliseconds: 500)));
      tracker.onFrame(
          frameAt(const Duration(milliseconds: 600), hands: false));
      tracker.onFrame(
          frameAt(const Duration(milliseconds: 950), hands: false));
      await pumpEventQueue();
      expect(events.last, isA<CaptureWindowAborted>());
      expect(
        (events.last as CaptureWindowAborted).reason,
        CaptureAbortReason.handsLeftFrame,
      );
      expect(tracker.isCapturing, isFalse);
    });

    test('a brief dropout inside the grace period does not abort', () async {
      tracker.onFrame(frameAt(Duration.zero));
      tracker.onFrame(
          frameAt(const Duration(milliseconds: 600), hands: false));
      tracker.onFrame(
          frameAt(const Duration(milliseconds: 700), hands: false));
      tracker.onFrame(frameAt(const Duration(milliseconds: 800)));
      tracker.onFrame(frameAt(const Duration(seconds: 2)));
      await pumpEventQueue();
      expect(events.whereType<CaptureWindowAborted>(), isEmpty);
      expect(events.last, isA<CaptureWindowCompleted>());
    });

    test('a new window can start after an abort', () async {
      tracker.onFrame(frameAt(Duration.zero));
      tracker.onFrame(frameAt(const Duration(seconds: 1), hands: false));
      tracker.onFrame(frameAt(const Duration(milliseconds: 1400), hands: false));
      tracker.onFrame(frameAt(const Duration(seconds: 2)));
      await pumpEventQueue();
      expect(events.whereType<CaptureWindowAborted>().length, 1);
      expect(events.whereType<CaptureWindowStarted>().length, 2);
      expect(tracker.isCapturing, isTrue);
    });

    test('explicit abort carries its reason and is a no-op when idle',
        () async {
      tracker.abort(CaptureAbortReason.viewSwitched);
      await pumpEventQueue();
      expect(events, isEmpty);

      tracker.onFrame(frameAt(Duration.zero));
      tracker.abort(CaptureAbortReason.viewSwitched);
      await pumpEventQueue();
      expect(events.last, isA<CaptureWindowAborted>());
      expect(
        (events.last as CaptureWindowAborted).reason,
        CaptureAbortReason.viewSwitched,
      );
    });

    test('progress never regresses or repeats a value', () async {
      tracker.onFrame(frameAt(Duration.zero));
      for (var ms = 10; ms < 1000; ms += 10) {
        tracker.onFrame(frameAt(Duration(milliseconds: ms)));
      }
      await pumpEventQueue();
      final values =
          events.whereType<CaptureWindowProgress>().map((e) => e.value).toList();
      for (var i = 1; i < values.length; i++) {
        expect(values[i], greaterThan(values[i - 1]));
      }
      expect(values.every((v) => v >= 0.0 && v <= 1.0), isTrue);
    });
  });

  group('rotationDegreesFor', () {
    test('portrait lock reduces to the sensor orientation for both lenses', () {
      for (final sensor in <int>[0, 90, 180, 270]) {
        expect(
          MediaPipeLandmarkerService.rotationDegreesFor(
            sensorOrientation: sensor,
            facing: CameraFacing.front,
          ),
          sensor,
        );
        expect(
          MediaPipeLandmarkerService.rotationDegreesFor(
            sensorOrientation: sensor,
            facing: CameraFacing.rear,
          ),
          sensor,
        );
      }
    });

    test('device rotation is added for front and subtracted for rear', () {
      expect(
        MediaPipeLandmarkerService.rotationDegreesFor(
          sensorOrientation: 270,
          facing: CameraFacing.front,
          deviceRotationDegrees: 90,
        ),
        0,
      );
      expect(
        MediaPipeLandmarkerService.rotationDegreesFor(
          sensorOrientation: 0,
          facing: CameraFacing.rear,
          deviceRotationDegrees: 90,
        ),
        270,
      );
    });
  });

  group('LandmarkService abstraction', () {
    test('preview mirroring is a view concern, not a handedness one', () {
      expect(CameraFacing.front.isPreviewMirrored, isTrue);
      expect(CameraFacing.rear.isPreviewMirrored, isFalse);

      expect(kMirrorInputForMediaPipe, isTrue);
    });

    test('MediaPipeLandmarkerService satisfies LandmarkService', () {
      final service = MediaPipeLandmarkerService();
      expect(service, isA<LandmarkService>());
      expect(service.isInitialized, isFalse);
      expect(service.droppedFrames, 0);
      expect(service.facing, CameraFacing.front);
      expect(service.mirroredInput, kMirrorInputForMediaPipe);
    });

    test('an empty frame is well-formed', () {
      const frame = LandmarkFrame.empty(Duration.zero);
      expect(frame.landmarks.isEmpty, isTrue);
      expect(frame.pose, isNull);
      expect(frame.issue, FramingIssue.noHands);
    });
  });
}
