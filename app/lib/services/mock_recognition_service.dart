import 'dart:async';

import '../models/capture_window_event.dart';
import '../models/framing_quality.dart';
import '../models/recognition_result.dart';
import '../models/recognition_state.dart';
import 'landmark_service.dart' show CameraFacing;
import 'recognition_service.dart';

class MockStep {
  const MockStep({this.snapshot, this.quality, this.captureEvent, this.note});

  final RecognitionSnapshot? snapshot;
  final FrameQuality? quality;
  final CaptureWindowEvent? captureEvent;

  final String? note;

  @override
  String toString() => 'MockStep(${note ?? ''})';
}

class MockRecognitionService implements RecognitionService {
  MockRecognitionService({
    List<MockStep>? script,
    this.stepInterval = const Duration(milliseconds: 900),
    this.loop = true,
  }) : script = script ?? defaultScript();

  final List<MockStep> script;

  final Duration stepInterval;

  final bool loop;

  final StreamController<RecognitionSnapshot> _snapshots =
      StreamController<RecognitionSnapshot>.broadcast();
  final StreamController<FrameQuality> _quality =
      StreamController<FrameQuality>.broadcast();
  final StreamController<CaptureWindowEvent> _capture =
      StreamController<CaptureWindowEvent>.broadcast();

  RecognitionSnapshot _current = const RecognitionSnapshot.idle();
  FrameQuality? _currentQuality;
  Timer? _timer;
  int _cursor = 0;
  bool _running = false;
  CameraFacing _facing = CameraFacing.front;

  @override
  Stream<RecognitionSnapshot> get snapshots => _snapshots.stream;

  @override
  Stream<FrameQuality> get frameQuality => _quality.stream;

  @override
  Stream<CaptureWindowEvent> get captureEvents => _capture.stream;

  @override
  RecognitionSnapshot get current => _current;

  FrameQuality? get currentQuality => _currentQuality;

  @override
  bool get isRunning => _running;

  CameraFacing get facing => _facing;

  int get cursor => _cursor;

  bool get isFinished => !loop && _cursor >= script.length;

  @override
  Future<void> start({CameraFacing facing = CameraFacing.front}) async {
    _facing = facing;
    if (_running) return;
    _running = true;
    _timer = Timer.periodic(stepInterval, (_) {
      if (isFinished) {
        stop();
        return;
      }
      advance();
    });
  }

  @override
  Future<void> stop() async {
    _running = false;
    _timer?.cancel();
    _timer = null;
  }

  @override
  Future<void> switchFacing() async {
    _facing = _facing == CameraFacing.front
        ? CameraFacing.rear
        : CameraFacing.front;

    _emitCapture(
      const CaptureWindowAborted(reason: CaptureAbortReason.viewSwitched),
    );
  }

  MockStep? advance() {
    if (script.isEmpty) return null;
    if (_cursor >= script.length) {
      if (!loop) return null;
      _cursor = 0;
    }
    final step = script[_cursor++];

    if (step.quality != null) {
      _currentQuality = step.quality;
      if (!_quality.isClosed) _quality.add(step.quality!);
    }
    if (step.captureEvent != null) _emitCapture(step.captureEvent!);
    if (step.snapshot != null) {
      _current = step.snapshot!;
      if (!_snapshots.isClosed) _snapshots.add(step.snapshot!);
    }
    return step;
  }

  List<MockStep> advanceAll() {
    final played = <MockStep>[];
    final limit = script.length;
    for (var i = 0; i < limit; i++) {
      final step = advance();
      if (step == null) break;
      played.add(step);
    }
    return played;
  }

  void reset() {
    _cursor = 0;
    _current = const RecognitionSnapshot.idle();
    _currentQuality = null;
  }

  void _emitCapture(CaptureWindowEvent event) {
    if (!_capture.isClosed) _capture.add(event);
  }

  @override
  Future<void> dispose() async {
    await stop();
    await _snapshots.close();
    await _quality.close();
    await _capture.close();
  }

  static const FrameQuality qualityGood = FrameQuality(
    handsDetected: 2,
    inFrameRatio: 1.0,
    meanHandScale: 0.35,
    trackingConfidence: 0.95,
  );
  static const FrameQuality qualityNoHands = FrameQuality.noHands();
  static const FrameQuality qualityTooFar = FrameQuality(
    handsDetected: 1,
    inFrameRatio: 1.0,
    meanHandScale: 0.08,
    trackingConfidence: 0.90,
  );
  static const FrameQuality qualityTooClose = FrameQuality(
    handsDetected: 1,
    inFrameRatio: 1.0,
    meanHandScale: 0.80,
    trackingConfidence: 0.90,
  );
  static const FrameQuality qualityPartlyOut = FrameQuality(
    handsDetected: 2,
    inFrameRatio: 0.62,
    meanHandScale: 0.35,
    trackingConfidence: 0.88,
  );
  static const FrameQuality qualityPoorTracking = FrameQuality(
    handsDetected: 1,
    inFrameRatio: 1.0,
    meanHandScale: 0.35,
    trackingConfidence: 0.22,
  );

  static List<MockStep> defaultScript() => <MockStep>[

    const MockStep(
      note: 'idle: camera live, waiting',
      snapshot: RecognitionSnapshot.idle(),
      quality: qualityGood,
    ),

    const MockStep(
      note: 'noHandDetected + FramingIssue.noHands',
      snapshot: RecognitionSnapshot(state: RecognitionState.noHandDetected),
      quality: qualityNoHands,
    ),

    const MockStep(
      note: 'FramingIssue.tooFar',
      snapshot: RecognitionSnapshot(state: RecognitionState.noHandDetected),
      quality: qualityTooFar,
    ),
    const MockStep(
      note: 'FramingIssue.tooClose',
      snapshot: RecognitionSnapshot(state: RecognitionState.noHandDetected),
      quality: qualityTooClose,
    ),
    const MockStep(
      note: 'FramingIssue.partlyOutOfFrame',
      snapshot: RecognitionSnapshot(state: RecognitionState.noHandDetected),
      quality: qualityPartlyOut,
    ),
    const MockStep(

      note: 'FramingIssue.poorTracking (proxy only, never "Too dark")',
      snapshot: RecognitionSnapshot(state: RecognitionState.noHandDetected),
      quality: qualityPoorTracking,
    ),

    const MockStep(
      note: 'window 1 started',
      snapshot: RecognitionSnapshot(state: RecognitionState.recognizing),
      quality: qualityGood,
      captureEvent: CaptureWindowStarted(),
    ),
    MockStep(
      note: 'window 1 progress 0.35',
      snapshot: const RecognitionSnapshot(state: RecognitionState.recognizing),
      captureEvent: CaptureWindowProgress(0.35),
    ),
    MockStep(
      note: 'window 1 progress 0.80',
      snapshot: const RecognitionSnapshot(state: RecognitionState.recognizing),
      captureEvent: CaptureWindowProgress(0.80),
    ),
    const MockStep(
      note: 'window 1 completed',
      captureEvent: CaptureWindowCompleted(),
    ),
    const MockStep(
      note: 'highConfidence: p=0.91 -> shown large and spoken',
      snapshot: RecognitionSnapshot(
        state: RecognitionState.highConfidence,
        isNewEmission: true,
        result: RecognitionResult.withLevel(
          label: 'water',
          confidence: 0.91,
          level: ConfidenceLevel.high,
          labelIndex: 5,
        ),
      ),
      quality: qualityGood,
    ),
    const MockStep(
      note: 'same result re-confirmed: isNewEmission false, must NOT re-speak',
      snapshot: RecognitionSnapshot(
        state: RecognitionState.highConfidence,
        result: RecognitionResult.withLevel(
          label: 'water',
          confidence: 0.93,
          level: ConfidenceLevel.high,
          labelIndex: 5,
        ),
      ),
    ),

    const MockStep(
      note: 'window 2 started',
      snapshot: RecognitionSnapshot(state: RecognitionState.recognizing),
      quality: qualityGood,
      captureEvent: CaptureWindowStarted(),
    ),
    MockStep(
      note: 'window 2 progress 0.45',
      captureEvent: CaptureWindowProgress(0.45),
    ),
    const MockStep(
      note: 'window 2 ABORTED — hands left frame mid-window',
      captureEvent: CaptureWindowAborted(),
      snapshot: RecognitionSnapshot(state: RecognitionState.noHandDetected),
      quality: qualityNoHands,
    ),

    const MockStep(
      note: 'window 3 started',
      snapshot: RecognitionSnapshot(state: RecognitionState.recognizing),
      quality: qualityGood,
      captureEvent: CaptureWindowStarted(),
    ),
    MockStep(
      note: 'window 3 progress 0.90',
      captureEvent: CaptureWindowProgress(0.90),
    ),
    const MockStep(
      note: 'window 3 completed',
      captureEvent: CaptureWindowCompleted(),
    ),
    const MockStep(
      note: 'lowConfidence: p=0.58 -> marked uncertain, NOT auto-spoken',
      snapshot: RecognitionSnapshot(
        state: RecognitionState.lowConfidence,
        isNewEmission: true,
        result: RecognitionResult.withLevel(
          label: 'hungry',
          confidence: 0.58,
          level: ConfidenceLevel.low,
          labelIndex: 7,
        ),
      ),
      quality: qualityGood,
    ),

    const MockStep(
      note: 'no result (p<0.45): stay listening, show nothing',
      snapshot: RecognitionSnapshot(state: RecognitionState.recognizing),
      quality: qualityGood,
    ),

    const MockStep(
      note: 'permissionDenied: needs a working route to system settings',
      snapshot: RecognitionSnapshot(
        state: RecognitionState.permissionDenied,
        message: 'Camera permission denied.',
      ),
    ),
    const MockStep(
      note: 'error: model load / camera / TTS failure',
      snapshot: RecognitionSnapshot(
        state: RecognitionState.error,
        message: 'Could not load assets/models/asl_model.tflite.',
      ),
    ),

    const MockStep(
      note: 'recovered to idle',
      snapshot: RecognitionSnapshot.idle(),
      quality: qualityGood,
    ),
  ];
}
