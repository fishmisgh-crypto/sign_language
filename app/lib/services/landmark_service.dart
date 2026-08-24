import 'dart:async';

import 'package:camera/camera.dart';

import '../models/capture_window_event.dart';
import '../models/framing_quality.dart';
import '../models/hand_landmarks.dart';

const int kPoseLandmarkCount = 33;

const List<int> kPoseSubsetIndices = <int>[0, 11, 12, 13, 14, 15, 16, 23, 24];

const int kPoseLeftShoulderIndex = 11;

const int kPoseRightShoulderIndex = 12;

const int kPoseSubsetFeatures = 27;

const int kFeatureVectorLength = kFeaturesPerFrame + kPoseSubsetFeatures;

class PoseLandmarks {
  PoseLandmarks({required this.landmarks, this.visibility})
    : assert(
        landmarks.length == kPoseLandmarkCount,
        'BlazePose emits exactly $kPoseLandmarkCount landmarks, got '
        '${landmarks.length}. A short list means the pose source is not the '
        'topology the training data used.',
      );

  final List<Landmark3D> landmarks;

  final List<double>? visibility;

  List<Landmark3D> get subset =>
      <Landmark3D>[for (final i in kPoseSubsetIndices) landmarks[i]];

  Landmark3D get leftShoulder => landmarks[kPoseLeftShoulderIndex];
  Landmark3D get rightShoulder => landmarks[kPoseRightShoulderIndex];

  @override
  String toString() => 'PoseLandmarks(${landmarks.length} pts)';
}

class LandmarkFrame {
  const LandmarkFrame({
    required this.landmarks,
    required this.quality,
    required this.timestamp,
    this.pose,
  });

  const LandmarkFrame.empty(this.timestamp)
    : landmarks = const FrameLandmarks.empty(),
      quality = const FrameQuality.noHands(),
      pose = null;

  final FrameLandmarks landmarks;

  final PoseLandmarks? pose;

  final FrameQuality quality;

  final Duration timestamp;

  FramingIssue get issue => quality.issue;

  @override
  String toString() =>
      'LandmarkFrame($landmarks, pose: ${pose != null}, $quality)';
}

enum CameraFacing {

  front,

  rear;

  bool get isPreviewMirrored => this == CameraFacing.front;
}

enum HandednessConvention {

  mirroredInput,

  nonMirroredInput,

  unverified,
}

const HandednessConvention kHandednessConvention =
    HandednessConvention.mirroredInput;

const bool kHandednessConventionVerifiedOnDevice = false;

const bool kMirrorInputForMediaPipe = true;

Handedness? handednessFromMediaPipe(
  String label, {
  bool mirroredInput = kMirrorInputForMediaPipe,
}) {
  final Handedness reported;
  switch (label.trim().toLowerCase()) {
    case 'left':
      reported = Handedness.left;
    case 'right':
      reported = Handedness.right;
    default:
      return null;
  }
  if (mirroredInput) return reported;

  return reported == Handedness.left ? Handedness.right : Handedness.left;
}

abstract interface class LandmarkService {

  Future<void> initialize();

  bool get isInitialized;

  Stream<LandmarkFrame> get frames;

  void submitFrame(
    CameraImage image, {
    required int sensorOrientation,
    required CameraFacing facing,
  });

  Future<void> dispose();
}

class CaptureWindowTracker {
  CaptureWindowTracker({
    this.windowDuration = const Duration(seconds: 2),
    this.handsLostGrace = const Duration(milliseconds: 300),
  });

  final Duration windowDuration;

  final Duration handsLostGrace;

  final StreamController<CaptureWindowEvent> _events =
      StreamController<CaptureWindowEvent>.broadcast();

  Duration? _windowStart;
  Duration? _handsLostAt;
  double _lastProgress = -1.0;

  Stream<CaptureWindowEvent> get events => _events.stream;

  bool get isCapturing => _windowStart != null;

  double get progress => _lastProgress < 0 ? 0.0 : _lastProgress;

  void onFrame(LandmarkFrame frame) {
    if (_events.isClosed) return;
    final hasHands = frame.landmarks.hasAnyHand;

    if (_windowStart == null) {

      if (hasHands) _start(frame.timestamp);
      return;
    }

    final elapsed = frame.timestamp - _windowStart!;

    if (hasHands) {
      _handsLostAt = null;
    } else {
      _handsLostAt ??= frame.timestamp;
      if (frame.timestamp - _handsLostAt! >= handsLostGrace) {

        _emit(const CaptureWindowAborted());
        _reset();
        return;
      }
    }

    if (elapsed >= windowDuration) {
      _emit(CaptureWindowProgress(1.0));
      _emit(const CaptureWindowCompleted());
      _reset();
      return;
    }

    final value = elapsed.inMicroseconds / windowDuration.inMicroseconds;

    final quantised = (value * 100).floorToDouble() / 100.0;
    if (quantised > _lastProgress) {
      _lastProgress = quantised;
      _emit(CaptureWindowProgress(quantised));
    }
  }

  void abort([
    CaptureAbortReason reason = CaptureAbortReason.cameraStopped,
  ]) {
    if (_windowStart == null) return;
    _emit(CaptureWindowAborted(reason: reason));
    _reset();
  }

  void _start(Duration at) {
    _windowStart = at;
    _handsLostAt = null;
    _lastProgress = 0.0;
    _emit(const CaptureWindowStarted());
    _emit(CaptureWindowProgress(0.0));
  }

  void _reset() {
    _windowStart = null;
    _handsLostAt = null;
    _lastProgress = -1.0;
  }

  void _emit(CaptureWindowEvent event) {
    if (!_events.isClosed) _events.add(event);
  }

  Future<void> dispose() async {
    _reset();
    await _events.close();
  }
}
