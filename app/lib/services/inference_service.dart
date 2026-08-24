import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/services.dart' show rootBundle;
import 'package:tflite_flutter/tflite_flutter.dart';

import '../models/hand_landmarks.dart';
import 'landmark_normalizer.dart';

class InferenceException implements Exception {
  const InferenceException(this.message);
  final String message;
  @override
  String toString() => 'InferenceException: $message';
}

class InferenceService {
  InferenceService({
    this.modelAsset = 'assets/models/asl_model.tflite',
    this.labelsAsset = 'assets/models/labels.json',
  });

  final String modelAsset;
  final String labelsAsset;

  Interpreter? _interpreter;
  List<String> _labels = const <String>[];

  bool get isInitialized => _interpreter != null;

  List<String> get labels => List<String>.unmodifiable(_labels);

  int get vocabularySize => _labels.length;

  Future<void> initialize() async {
    if (_interpreter != null) return;

    try {
      final raw = await rootBundle.loadString(labelsAsset);
      final decoded = jsonDecode(raw);
      if (decoded is! List) {
        throw InferenceException(
          '$labelsAsset must be a JSON array (ordered, index-aligned with the '
          'output vector), got ${decoded.runtimeType}.',
        );
      }
      _labels = decoded.map((e) => e.toString()).toList(growable: false);
    } on InferenceException {
      rethrow;
    } catch (e) {
      throw InferenceException('Could not load $labelsAsset: $e');
    }

    if (_labels.isEmpty) {
      throw const InferenceException('labels.json is empty.');
    }

    final Interpreter interpreter;
    try {

      interpreter = await Interpreter.fromAsset(modelAsset);
    } catch (e) {
      throw InferenceException('Could not load $modelAsset: $e');
    }

    final inputShape = interpreter.getInputTensor(0).shape;
    final outputShape = interpreter.getOutputTensor(0).shape;

    const expectedInput = <int>[1, kTimesteps, kFeaturesPerFrame];
    if (inputShape.length != 3 ||
        inputShape[0] != expectedInput[0] ||
        inputShape[1] != expectedInput[1] ||
        inputShape[2] != expectedInput[2]) {
      interpreter.close();
      throw InferenceException(
        'Model input shape $inputShape violates contract section 2, which '
        'requires $expectedInput.',
      );
    }

    if (outputShape.length != 2 || outputShape[0] != 1) {
      interpreter.close();
      throw InferenceException(
        'Model output shape $outputShape violates contract section 2, which '
        'requires [1, N].',
      );
    }

    if (outputShape[1] != _labels.length) {
      interpreter.close();
      throw InferenceException(
        'Model output width ${outputShape[1]} does not match '
        '${_labels.length} labels in $labelsAsset. The bundled model and the '
        'bundled labels are from different builds; every prediction would be '
        'mapped to the wrong word.',
      );
    }

    _interpreter = interpreter;
  }

  List<double> run(Float32List window) {
    final interpreter = _interpreter;
    if (interpreter == null) {
      throw const InferenceException(
        'InferenceService.run before initialize().',
      );
    }
    if (window.length != kTimesteps * kFeaturesPerFrame) {
      throw InferenceException(
        'Window must be ${kTimesteps * kFeaturesPerFrame} values '
        '(${kTimesteps}x$kFeaturesPerFrame), got ${window.length}.',
      );
    }

    final input = LandmarkNormalizer.toModelInput(window);
    final output = <List<double>>[List<double>.filled(_labels.length, 0.0)];
    interpreter.run(input, output);
    return output[0];
  }

  List<double> runOnFrames(List<FrameLandmarks> frames) =>
      run(LandmarkNormalizer.buildWindow(frames));

  void dispose() {
    _interpreter?.close();
    _interpreter = null;
  }
}
