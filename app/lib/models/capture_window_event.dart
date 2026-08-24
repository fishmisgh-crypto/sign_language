library;

sealed class CaptureWindowEvent {
  const CaptureWindowEvent();
}

class CaptureWindowStarted extends CaptureWindowEvent {
  const CaptureWindowStarted();

  @override
  String toString() => 'CaptureWindowStarted()';

  @override
  bool operator ==(Object other) => other is CaptureWindowStarted;

  @override
  int get hashCode => (CaptureWindowStarted).hashCode;
}

class CaptureWindowProgress extends CaptureWindowEvent {
  CaptureWindowProgress(double value) : value = value.clamp(0.0, 1.0);

  final double value;

  @override
  String toString() => 'CaptureWindowProgress(${value.toStringAsFixed(2)})';

  @override
  bool operator ==(Object other) =>
      other is CaptureWindowProgress && other.value == value;

  @override
  int get hashCode => Object.hash(CaptureWindowProgress, value);
}

class CaptureWindowCompleted extends CaptureWindowEvent {
  const CaptureWindowCompleted();

  @override
  String toString() => 'CaptureWindowCompleted()';

  @override
  bool operator ==(Object other) => other is CaptureWindowCompleted;

  @override
  int get hashCode => (CaptureWindowCompleted).hashCode;
}

class CaptureWindowAborted extends CaptureWindowEvent {
  const CaptureWindowAborted({this.reason = CaptureAbortReason.handsLeftFrame});

  final CaptureAbortReason reason;

  @override
  String toString() => 'CaptureWindowAborted($reason)';

  @override
  bool operator ==(Object other) =>
      other is CaptureWindowAborted && other.reason == reason;

  @override
  int get hashCode => Object.hash(CaptureWindowAborted, reason);
}

enum CaptureAbortReason {

  handsLeftFrame,

  cameraStopped,

  viewSwitched,
}
