import '../models/capture_window_event.dart';
import '../models/framing_quality.dart';
import '../models/recognition_result.dart';
import 'landmark_service.dart' show CameraFacing;

abstract interface class RecognitionService {

  Stream<RecognitionSnapshot> get snapshots;

  RecognitionSnapshot get current;

  Stream<FrameQuality> get frameQuality;

  Stream<CaptureWindowEvent> get captureEvents;

  bool get isRunning;

  Future<void> start({CameraFacing facing = CameraFacing.front});

  Future<void> stop();

  Future<void> switchFacing();

  Future<void> dispose();
}
