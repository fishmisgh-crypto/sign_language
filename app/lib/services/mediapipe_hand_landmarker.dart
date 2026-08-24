import 'dart:async';
import 'dart:math' as math;

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../models/capture_window_event.dart';
import '../models/framing_quality.dart';
import '../models/hand_landmarks.dart';
import 'landmark_service.dart';

class LandmarkServiceException implements Exception {
  const LandmarkServiceException(this.message);
  final String message;
  @override
  String toString() => 'LandmarkServiceException: $message';
}

class MediaPipeLandmarkerService implements LandmarkService {
  MediaPipeLandmarkerService({
    this.handModelAsset = 'assets/models/hand_landmarker.task',
    this.poseModelAsset = 'assets/models/pose_landmarker_lite.task',
    this.numHands = 2,
    this.minHandDetectionConfidence = 0.5,
    this.minHandPresenceConfidence = 0.5,
    this.minHandTrackingConfidence = 0.5,
    this.minPoseDetectionConfidence = 0.5,
    this.minPosePresenceConfidence = 0.5,
    this.minPoseTrackingConfidence = 0.5,
    this.poseEveryNthFrame = 2,
    this.maxFramesInFlight = 2,
    this.mirroredInput = kMirrorInputForMediaPipe,
    CaptureWindowTracker? captureWindow,
    MethodChannel? methodChannel,
    EventChannel? eventChannel,
  }) : _capture = captureWindow ?? CaptureWindowTracker(),
       _method = methodChannel ?? const MethodChannel(methodChannelName),
       _events = eventChannel ?? const EventChannel(eventChannelName);

  static const String methodChannelName = 'sign_language_app/mediapipe_landmarker';

  static const String eventChannelName =
      'sign_language_app/mediapipe_landmarker/events';

  final String handModelAsset;

  final String? poseModelAsset;

  final int numHands;
  final double minHandDetectionConfidence;
  final double minHandPresenceConfidence;
  final double minHandTrackingConfidence;
  final double minPoseDetectionConfidence;
  final double minPosePresenceConfidence;
  final double minPoseTrackingConfidence;

  final int poseEveryNthFrame;

  final int maxFramesInFlight;

  final bool mirroredInput;

  final MethodChannel _method;
  final EventChannel _events;
  final CaptureWindowTracker _capture;

  final StreamController<LandmarkFrame> _frames =
      StreamController<LandmarkFrame>.broadcast();

  StreamSubscription<dynamic>? _eventSub;
  bool _initialized = false;
  bool _disposed = false;
  bool _poseActive = false;
  int _inFlight = 0;
  int _droppedFrames = 0;
  int? _epochMs;
  CameraFacing _lastFacing = CameraFacing.front;

  @override
  bool get isInitialized => _initialized;

  @override
  Stream<LandmarkFrame> get frames => _frames.stream;

  Stream<CaptureWindowEvent> get captureEvents => _capture.events;

  bool get isPoseActive => _poseActive;

  int get droppedFrames => _droppedFrames;

  CameraFacing get facing => _lastFacing;

  @override
  Future<void> initialize() async {
    if (_initialized || _disposed) return;

    final Map<Object?, Object?>? result;
    try {
      result = await _method.invokeMapMethod<Object?, Object?>('initialize', {
        'handModelAsset': handModelAsset,
        'poseModelAsset': poseModelAsset,
        'numHands': numHands,
        'minHandDetectionConfidence': minHandDetectionConfidence,
        'minHandPresenceConfidence': minHandPresenceConfidence,
        'minHandTrackingConfidence': minHandTrackingConfidence,
        'minPoseDetectionConfidence': minPoseDetectionConfidence,
        'minPosePresenceConfidence': minPosePresenceConfidence,
        'minPoseTrackingConfidence': minPoseTrackingConfidence,
        'poseEveryNthFrame': poseEveryNthFrame,
      });
    } on PlatformException catch (e) {
      throw LandmarkServiceException(
        'MediaPipe landmarker failed to initialize: ${e.message}',
      );
    } on MissingPluginException {
      throw const LandmarkServiceException(
        'The MediaPipe platform channel is not registered. This build has no '
        'native landmarker — use a mock LandmarkService instead.',
      );
    }

    _poseActive = result?['pose'] == true;
    if (poseModelAsset != null && !_poseActive) {

      debugPrint(
        'MediaPipeLandmarkerService: pose landmarker did NOT initialize. '
        'Pose features will be all-zero (contract v2 section 3.6).',
      );
    }

    _eventSub = _events.receiveBroadcastStream().listen(
      _onNativeEvent,
      onError: (Object error) {
        debugPrint('MediaPipeLandmarkerService: native error: $error');
      },
    );

    _initialized = true;
  }

  @override
  void submitFrame(
    CameraImage image, {
    required int sensorOrientation,
    required CameraFacing facing,
  }) {
    _lastFacing = facing;
    if (!_initialized || _disposed) return;

    if (_inFlight >= maxFramesInFlight) {
      _droppedFrames++;
      return;
    }
    if (image.planes.length < 3) {

      _droppedFrames++;
      return;
    }

    _inFlight++;
    final args = <String, Object?>{
      'y': image.planes[0].bytes,
      'u': image.planes[1].bytes,
      'v': image.planes[2].bytes,
      'yRowStride': image.planes[0].bytesPerRow,
      'uvRowStride': image.planes[1].bytesPerRow,
      'uvPixelStride': image.planes[1].bytesPerPixel ?? 1,
      'width': image.width,
      'height': image.height,
      'rotationDegrees': rotationDegreesFor(
        sensorOrientation: sensorOrientation,
        facing: facing,
      ),

      'mirror': mirroredInput,
    };

    _method
        .invokeMethod<bool>('detect', args)
        .then((accepted) {
          if (accepted == false) _droppedFrames++;
        })
        .catchError((Object e) {
          _droppedFrames++;
          debugPrint('MediaPipeLandmarkerService: detect failed: $e');
          return null;
        })
        .whenComplete(() {
          _inFlight = math.max(0, _inFlight - 1);
        });
  }

  static int rotationDegreesFor({
    required int sensorOrientation,
    required CameraFacing facing,
    int deviceRotationDegrees = 0,
  }) {
    final raw = facing == CameraFacing.front
        ? sensorOrientation + deviceRotationDegrees
        : sensorOrientation - deviceRotationDegrees;
    return ((raw % 360) + 360) % 360;
  }

  void _onNativeEvent(dynamic event) {
    if (event is! Map) return;
    final payload = event.cast<Object?, Object?>();

    final tsMs = (payload['timestampMs'] as num?)?.toInt() ?? 0;
    _epochMs ??= tsMs;
    final timestamp = Duration(milliseconds: tsMs - _epochMs!);

    final frame = decodeLandmarkPayload(
      payload,
      mirroredInput: mirroredInput,
      timestamp: timestamp,
    );

    if (!_frames.isClosed) _frames.add(frame);
    _capture.onFrame(frame);
  }

  void abortCaptureForViewSwitch() {
    _capture.abort(CaptureAbortReason.viewSwitched);
  }

  @override
  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    _initialized = false;
    await _eventSub?.cancel();
    _eventSub = null;
    try {
      await _method.invokeMethod<void>('dispose');
    } catch (_) {

    }
    await _capture.dispose();
    await _frames.close();
  }
}

@visibleForTesting
LandmarkFrame decodeLandmarkPayload(
  Map<Object?, Object?> payload, {
  bool mirroredInput = kMirrorInputForMediaPipe,
  Duration timestamp = Duration.zero,
}) {
  final width = (payload['imageWidth'] as num?)?.toDouble() ?? 0.0;
  final height = (payload['imageHeight'] as num?)?.toDouble() ?? 0.0;

  final aspect = height > 0 ? width / height : 1.0;

  final rawHands = payload['hands'];
  final hands = <HandLandmarks>[];
  final scores = <double>[];
  var totalPoints = 0;
  var inFramePoints = 0;
  final spans = <double>[];

  if (rawHands is List) {
    for (final entry in rawHands) {
      if (entry is! Map) continue;
      final hand = entry.cast<Object?, Object?>();

      final coords = _toDoubles(hand['landmarks']);
      if (coords.length < kFeaturesPerHand) continue;

      final handedness = handednessFromMediaPipe(
        (hand['handedness'] ?? '').toString(),
        mirroredInput: mirroredInput,
      );
      if (handedness == null) continue;

      final points = <Landmark3D>[];
      var minX = double.infinity;
      var maxX = double.negativeInfinity;
      var minY = double.infinity;
      var maxY = double.negativeInfinity;

      for (var i = 0; i < kLandmarksPerHand; i++) {
        final x = coords[i * 3];
        final y = coords[i * 3 + 1];
        final z = coords[i * 3 + 2];
        points.add(Landmark3D(x, y, z));

        totalPoints++;

        if (x >= 0.0 && x <= 1.0 && y >= 0.0 && y <= 1.0) inFramePoints++;

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }

      final dx = (maxX - minX) * aspect;
      final dy = maxY - minY;
      spans.add(math.sqrt(dx * dx + dy * dy));

      hands.add(HandLandmarks(handedness: handedness, landmarks: points));
      scores.add((hand['handednessScore'] as num?)?.toDouble() ?? 0.0);
    }
  }

  final quality = FrameQuality(
    handsDetected: hands.length,
    inFrameRatio: totalPoints == 0 ? 0.0 : inFramePoints / totalPoints,
    meanHandScale: spans.isEmpty
        ? 0.0
        : spans.reduce((a, b) => a + b) / spans.length,
    trackingConfidence: scores.isEmpty
        ? 0.0
        : scores.reduce((a, b) => a + b) / scores.length,
  );

  return LandmarkFrame(
    landmarks: FrameLandmarks.fromDetections(hands),
    pose: _decodePose(payload),
    quality: quality,
    timestamp: timestamp,
  );
}

PoseLandmarks? _decodePose(Map<Object?, Object?> payload) {
  final coords = _toDoubles(payload['pose']);
  if (coords.length < kPoseLandmarkCount * 3) return null;

  final points = <Landmark3D>[
    for (var i = 0; i < kPoseLandmarkCount; i++)
      Landmark3D(coords[i * 3], coords[i * 3 + 1], coords[i * 3 + 2]),
  ];

  final rawVisibility = _toDoubles(payload['poseVisibility']);
  final visibility = rawVisibility.length >= kPoseLandmarkCount
      ? rawVisibility.sublist(0, kPoseLandmarkCount)
      : null;

  return PoseLandmarks(landmarks: points, visibility: visibility);
}

List<double> _toDoubles(Object? value) {
  if (value is Float64List) return value;
  if (value is Float32List) return value.map((e) => e.toDouble()).toList();
  if (value is List) {
    return <double>[
      for (final e in value)
        if (e is num) e.toDouble() else 0.0,
    ];
  }
  return const <double>[];
}

abstract final class TelemetryLimits {

  static const String trackingConfidenceSource =
      'handedness classifier score (no detection confidence is exposed by '
      'MediaPipe Tasks HandLandmarkerResult)';
}
