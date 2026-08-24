library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../models/framing_quality.dart';
import '../routes.dart';
import '../services/landmark_service.dart' show CameraFacing;
import '../services/mock_recognition_service.dart';
import '../services/recognition_service.dart';
import '../widgets/camera_preview_frame.dart';
import '../widgets/framing_hint.dart';
import '../widgets/listening_indicator.dart';
import '../widgets/result_panel.dart';
import '../widgets/scrim.dart';
import 'recognition_view_controller.dart';
import 'vocabulary_source.dart';

class BystanderViewScreen extends StatefulWidget {
  const BystanderViewScreen({
    super.key,
    this.service,
    this.preview,
    this.onSpeak,
    this.autoStart = true,
  });

  final RecognitionService? service;
  final Widget? preview;
  final SpeakCallback? onSpeak;
  final bool autoStart;

  @override
  State<BystanderViewScreen> createState() => _BystanderViewScreenState();
}

class _BystanderViewScreenState extends State<BystanderViewScreen> {
  late final RecognitionService _service =
      widget.service ?? MockRecognitionService();
  late final RecognitionViewController _controller = RecognitionViewController(
    service: _service,
    facing: CameraFacing.rear,
    onAutoSpeak: widget.onSpeak,
    autoStart: widget.autoStart,
  );

  double _wordScale = 1;
  double _scaleAtGestureStart = 1;

  static const double _minScale = 0.5;
  static const double _maxScale = 1.5;

  void _onScaleStart(ScaleStartDetails details) {
    _scaleAtGestureStart = _wordScale;
  }

  void _onScaleUpdate(ScaleUpdateDetails details) {
    if (details.pointerCount < 2) return;
    setState(() {
      _wordScale = (_scaleAtGestureStart * details.scale).clamp(
        _minScale,
        _maxScale,
      );
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bgBase,
      body: AnimatedBuilder(
        animation: _controller,
        builder: (BuildContext context, Widget? child) {
          final result = _controller.displayedResult;
          final issue = _controller.framingIssue;
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: Spacing.bystanderGutter,
                vertical: Spacing.lg,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Row(
                    children: <Widget>[
                      IconButton(
                        icon: const Icon(Icons.arrow_back),
                        tooltip: 'Back',
                        onPressed: () => Navigator.of(context).maybePop(),
                      ),
                      const Spacer(),
                      ListeningIndicator(
                        progress: _controller.captureProgress,
                        diameter: 28,
                        label: _controller.captureProgress == null
                            ? 'Listening'
                            : 'Watching',
                      ),
                    ],
                  ),
                  Expanded(
                    child: GestureDetector(
                      onScaleStart: _onScaleStart,
                      onScaleUpdate: _onScaleUpdate,
                      child: Center(
                        child: ResultReveal(
                          revealKey: result?.label,
                          child: result == null
                              ? _WaitingPanel(issue: issue)
                              : ResultPanel(
                                  result: result,
                                  amharic: InterimAmharic.forLabel(
                                    result.label,
                                  ),
                                  maxFontSize:
                                      TypeScale.display * _wordScale,

                                  scrimWeight: ScrimWeight.opaque,
                                  onSpeakAnyway: widget.onSpeak == null
                                      ? null
                                      : () => widget.onSpeak!(result),
                                ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: Spacing.lg),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: <Widget>[

                      SizedBox(
                        width: 84,
                        height: 112,
                        child: CameraPreviewFrame(

                          mirrored: false,
                          preview: widget.preview,
                          borderRadius: Radii.mdAll,
                        ),
                      ),
                      const SizedBox(width: Spacing.md),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: <Widget>[
                            if (issue != FramingIssue.none)
                              FramingHint(issue: issue, compact: true)
                            else
                              Text(
                                'Point the back camera at the signer.',
                                style: AppText.caption,
                              ),
                            const SizedBox(height: Spacing.xs),
                            OutlinedButton.icon(
                              onPressed: () => Navigator.of(
                                context,
                              ).pushReplacementNamed(AppRoutes.selfView),
                              icon: const Icon(
                                Icons.flip_camera_android_outlined,
                                size: 20,
                              ),
                              label: const Text('Self View'),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _WaitingPanel extends StatelessWidget {
  const _WaitingPanel({required this.issue});

  final FramingIssue issue;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(
          'Waiting for a word',
          style: AppText.heading.copyWith(color: AppColors.contentSecondary),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: Spacing.xs),
        Text(
          issue == FramingIssue.none
              ? 'The signed word will appear here, large.'
              : 'Adjust the camera so both hands are visible.',
          style: AppText.body,
          textAlign: TextAlign.center,
        ),
      ],
    );
  }
}
