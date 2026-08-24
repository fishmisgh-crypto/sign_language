enum RecognitionState {

  idle,

  noHandDetected,

  recognizing,

  highConfidence,

  lowConfidence,

  permissionDenied,

  error;

  bool get hasResult =>
      this == RecognitionState.highConfidence ||
      this == RecognitionState.lowConfidence;

  bool get isListening =>
      this == RecognitionState.idle ||
      this == RecognitionState.noHandDetected ||
      this == RecognitionState.recognizing;

  bool get isBlocking =>
      this == RecognitionState.permissionDenied || this == RecognitionState.error;
}
