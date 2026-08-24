import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/widgets.dart';

import 'landmark_service.dart' show CameraFacing;

class CameraServiceException implements Exception {
  const CameraServiceException(this.message);
  final String message;
  @override
  String toString() => 'CameraServiceException: $message';
}

class CameraService with WidgetsBindingObserver {
  CameraService({this.resolution = ResolutionPreset.medium});

  final ResolutionPreset resolution;

  CameraController? _controller;
  List<CameraDescription> _cameras = const <CameraDescription>[];
  CameraFacing _facing = CameraFacing.front;
  bool _observerRegistered = false;
  bool _disposed = false;

  Future<void>? _pending;

  final StreamController<CameraImage> _frameController =
      StreamController<CameraImage>.broadcast();

  Stream<CameraImage> get frames => _frameController.stream;

  CameraController? get controller => _controller;

  CameraFacing get facing => _facing;

  bool get isInitialized => _controller?.value.isInitialized ?? false;

  bool get isStreaming => _controller?.value.isStreamingImages ?? false;

  int get sensorOrientation => _controller?.description.sensorOrientation ?? 0;

  bool get isPreviewMirrored => _facing.isPreviewMirrored;

  Future<List<CameraDescription>> availableCameraList() async {
    if (_cameras.isEmpty) {
      try {
        _cameras = await availableCameras();
      } catch (e) {
        throw CameraServiceException('Could not enumerate cameras: $e');
      }
    }
    return _cameras;
  }

  Future<void> start({CameraFacing facing = CameraFacing.front}) {
    return _serialize(() => _start(facing));
  }

  Future<void> _start(CameraFacing facing) async {
    if (_disposed) return;
    await _teardownController();

    final cameras = await availableCameraList();
    if (cameras.isEmpty) {
      throw const CameraServiceException('No camera available on this device.');
    }

    final wanted = facing == CameraFacing.front
        ? CameraLensDirection.front
        : CameraLensDirection.back;

    final description = cameras.firstWhere(
      (c) => c.lensDirection == wanted,
      orElse: () => cameras.first,
    );

    _facing = description.lensDirection == CameraLensDirection.front
        ? CameraFacing.front
        : CameraFacing.rear;

    final controller = CameraController(
      description,
      resolution,
      enableAudio: false,

      imageFormatGroup: ImageFormatGroup.yuv420,
    );

    try {
      await controller.initialize();
    } catch (e) {
      await controller.dispose();
      throw CameraServiceException('Camera initialization failed: $e');
    }

    if (_disposed) {
      await controller.dispose();
      return;
    }

    _controller = controller;
    _registerObserver();

    await controller.startImageStream((image) {
      if (!_frameController.isClosed) _frameController.add(image);
    });
  }

  Future<void> switchFacing() {
    final next = _facing == CameraFacing.front
        ? CameraFacing.rear
        : CameraFacing.front;
    return _serialize(() => _start(next));
  }

  Future<void> stop() => _serialize(_teardownController);

  Future<void> _teardownController() async {
    final controller = _controller;
    _controller = null;
    if (controller == null) return;
    try {
      if (controller.value.isStreamingImages) {
        await controller.stopImageStream();
      }
    } catch (_) {

    }
    try {
      await controller.dispose();
    } catch (_) {

    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_disposed) return;
    switch (state) {
      case AppLifecycleState.inactive:
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:

        unawaited(stop());
      case AppLifecycleState.resumed:
        if (_controller == null) {
          unawaited(
            start(facing: _facing).catchError((_) {

            }),
          );
        }
    }
  }

  void _registerObserver() {
    if (_observerRegistered) return;
    WidgetsBinding.instance.addObserver(this);
    _observerRegistered = true;
  }

  Future<void> _serialize(Future<void> Function() action) {
    final previous = _pending ?? Future<void>.value();
    final next = previous.then((_) => action(), onError: (_) => action());
    _pending = next.catchError((_) {});
    return next;
  }

  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    if (_observerRegistered) {
      WidgetsBinding.instance.removeObserver(this);
      _observerRegistered = false;
    }
    await _teardownController();
    await _frameController.close();
  }
}
