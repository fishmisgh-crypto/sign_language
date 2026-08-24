library;

import 'dart:async';

import 'package:flutter/foundation.dart';

import '../models/capture_window_event.dart';
import '../models/framing_quality.dart';
import '../models/recognition_result.dart';
import '../models/recognition_state.dart';
import '../services/landmark_service.dart' show CameraFacing;
import '../services/recognition_service.dart';

typedef SpeakCallback = void Function(RecognitionResult result);

class RecognitionViewController extends ChangeNotifier {
  RecognitionViewController({
    required this.service,
    required this.facing,
    this.onAutoSpeak,
    this.autoStart = true,
  }) {
    _snapshot = service.current;
    _snapshotSub = service.snapshots.listen(_onSnapshot);
    _qualitySub = service.frameQuality.listen(_onQuality);
    _captureSub = service.captureEvents.listen(_onCapture);
    if (autoStart) {
      unawaited(service.start(facing: facing));
    }
  }

  final RecognitionService service;
  final CameraFacing facing;
  final SpeakCallback? onAutoSpeak;
  final bool autoStart;

  StreamSubscription<RecognitionSnapshot>? _snapshotSub;
  StreamSubscription<FrameQuality>? _qualitySub;
  StreamSubscription<CaptureWindowEvent>? _captureSub;

  RecognitionSnapshot _snapshot = const RecognitionSnapshot.idle();
  FramingIssue _framingIssue = FramingIssue.none;
  double? _captureProgress;

  RecognitionResult? _displayed;
  DateTime? _displayedAt;
  RecognitionSnapshot? _pending;
  Timer? _dwellTimer;

  RecognitionSnapshot get snapshot => _snapshot;

  RecognitionResult? get displayedResult => _displayed;

  FramingIssue get framingIssue => _framingIssue;

  double? get captureProgress => _captureProgress;

  bool get isListening => _snapshot.state.isListening;

  bool get isBlocked => _snapshot.state.isBlocking;

  void _onSnapshot(RecognitionSnapshot next) {
    _snapshot = next;

    if (!next.state.hasResult) {

      notifyListeners();
      return;
    }

    if (next.shouldAutoSpeak) {
      onAutoSpeak?.call(next.result!);
    }

    final now = DateTime.now();
    final shownFor = _displayedAt == null
        ? null
        : now.difference(_displayedAt!);
    final sameWord = _displayed?.label == next.result!.label;

    if (_displayed == null ||
        sameWord ||
        shownFor == null ||
        shownFor >= kResultMinimumDwell) {
      _commit(next);
      return;
    }

    _pending = next;
    _dwellTimer?.cancel();
    _dwellTimer = Timer(kResultMinimumDwell - shownFor, () {
      final queued = _pending;
      _pending = null;
      if (queued != null) _commit(queued);
    });
    notifyListeners();
  }

  void _commit(RecognitionSnapshot next) {
    _displayed = next.result;
    _displayedAt = DateTime.now();
    notifyListeners();
  }

  void _onQuality(FrameQuality quality) {
    final issue = quality.issue;
    if (issue == _framingIssue) return;
    _framingIssue = issue;
    notifyListeners();
  }

  void _onCapture(CaptureWindowEvent event) {
    switch (event) {
      case CaptureWindowStarted():
        _captureProgress = 0;
      case CaptureWindowProgress(:final value):
        _captureProgress = value;
      case CaptureWindowCompleted():
      case CaptureWindowAborted():

        _captureProgress = null;
    }
    notifyListeners();
  }

  Future<void> switchFacing() => service.switchFacing();

  @override
  void dispose() {
    _dwellTimer?.cancel();
    unawaited(_snapshotSub?.cancel());
    unawaited(_qualitySub?.cancel());
    unawaited(_captureSub?.cancel());
    unawaited(service.stop());
    super.dispose();
  }
}

const Duration kResultMinimumDwell = Duration(milliseconds: 1200);

bool stateHasWord(RecognitionState state) => state.hasResult;
