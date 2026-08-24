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
import '../widgets/status_chip.dart';
import 'recognition_view_controller.dart';
import 'vocabulary_source.dart';

class SelfViewScreen extends StatefulWidget {
  const SelfViewScreen({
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
  State<SelfViewScreen> createState() => _SelfViewScreenState();
}

class _SelfViewScreenState extends State<SelfViewScreen> {
  late final RecognitionService _service =
      widget.service ?? MockRecognitionService();
  late final RecognitionViewController _controller = RecognitionViewController(
    service: _service,
    facing: CameraFacing.front,
    onAutoSpeak: widget.onSpeak,
    autoStart: widget.autoStart,
  );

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
          return CameraPreviewFrame(

            mirrored: true,
            preview: widget.preview,
            overlay: SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(Spacing.xl),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    Row(
                      children: <Widget>[
                        const _OverlayIconButton(
                          icon: Icons.arrow_back,
                          tooltip: 'Back',
                        ),
                        const Spacer(),
                        ScrimBox(
                          padding: const EdgeInsets.symmetric(
                            horizontal: Spacing.sm,
                            vertical: Spacing.xs,
                          ),
                          borderRadius: Radii.pillAll,
                          child: ListeningIndicator(
                            progress: _controller.captureProgress,
                            diameter: 28,
                            label: _controller.captureProgress == null
                                ? 'Listening'
                                : 'Watching',
                          ),
                        ),
                      ],
                    ),
                    const Spacer(),
                    if (issue != FramingIssue.none)
                      Align(
                        alignment: Alignment.center,
                        child: FramingHint(issue: issue),
                      ),
                    const SizedBox(height: Spacing.md),
                    ResultReveal(
                      revealKey: result?.label,
                      child: result == null
                          ? const _IdlePrompt()
                          : ResultPanel(
                              result: result,
                              amharic: InterimAmharic.forLabel(result.label),

                              maxFontSize: TypeScale.displaySmall,
                              onSpeakAnyway: widget.onSpeak == null
                                  ? null
                                  : () => widget.onSpeak!(result),
                            ),
                    ),
                    const SizedBox(height: Spacing.md),
                    Align(
                      alignment: Alignment.centerRight,
                      child: _FlipButton(
                        onPressed: () => Navigator.of(
                          context,
                        ).pushReplacementNamed(AppRoutes.bystanderView),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _IdlePrompt extends StatelessWidget {
  const _IdlePrompt();

  @override
  Widget build(BuildContext context) {
    return ScrimBox(
      padding: const EdgeInsets.all(Spacing.md),
      child: Row(
        children: <Widget>[
          const StatusChip(kind: StatusChipKind.listening),
          const SizedBox(width: Spacing.sm),
          Expanded(
            child: Text(
              'Sign a word',
              style: AppText.title,
            ),
          ),
        ],
      ),
    );
  }
}

class _OverlayIconButton extends StatelessWidget {
  const _OverlayIconButton({required this.icon, required this.tooltip});

  final IconData icon;
  final String tooltip;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: Spacing.minTouchTarget,
      height: Spacing.minTouchTarget,
      child: ScrimBox(
        padding: EdgeInsets.zero,
        borderRadius: Radii.pillAll,
        child: IconButton(
          icon: Icon(icon, color: AppColors.contentPrimary),
          tooltip: tooltip,
          onPressed: () => Navigator.of(context).maybePop(),
        ),
      ),
    );
  }
}

class _FlipButton extends StatelessWidget {
  const _FlipButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        borderRadius: Radii.pillAll,
        boxShadow: Elevation.shadow3,
      ),
      child: FilledButton.icon(
        onPressed: onPressed,
        icon: const Icon(Icons.flip_camera_android_outlined, size: 20),
        label: const Text('Show to someone'),
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.accentLive,
          foregroundColor: AppColors.onFilled,
          minimumSize: const Size(0, Spacing.minTouchTarget),
          shape: const RoundedRectangleBorder(borderRadius: Radii.pillAll),
          textStyle: AppText.label,
        ),
      ),
    );
  }
}
