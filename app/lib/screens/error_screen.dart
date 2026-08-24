library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../routes.dart';
import '../widgets/app_screen.dart';
import '../widgets/message_layout.dart';

enum AppErrorKind {

  modelLoad,

  camera,

  textToSpeech,
}

class ErrorScreen extends StatelessWidget {
  const ErrorScreen({
    super.key,
    required this.kind,
    this.detail,
    this.onRetry,
  });

  final AppErrorKind kind;

  final String? detail;

  final VoidCallback? onRetry;

  bool get _isRecoverable => kind == AppErrorKind.textToSpeech;

  IconData get _icon => switch (kind) {
    AppErrorKind.modelLoad => Icons.memory_outlined,
    AppErrorKind.camera => Icons.videocam_off_outlined,
    AppErrorKind.textToSpeech => Icons.volume_off_outlined,
  };

  String get _heading => switch (kind) {
    AppErrorKind.modelLoad => 'Recognition is unavailable',
    AppErrorKind.camera => 'The camera is unavailable',
    AppErrorKind.textToSpeech => 'Speech is unavailable',
  };

  String get _body => switch (kind) {
    AppErrorKind.modelLoad =>
      'The recognition model did not load, so the app cannot read signs right '
          'now. Closing and reopening the app usually fixes it. The word list '
          'still works.',
    AppErrorKind.camera =>
      'Another app may be using the camera, or the camera did not start. '
          'Close other apps that use the camera and try again.',
    AppErrorKind.textToSpeech =>
      'The app cannot speak words aloud on this device. Everything else still '
          'works: words are shown in English and Amharic as usual. Nothing was '
          'spoken.',
  };

  @override
  Widget build(BuildContext context) {
    return AppScreen(
      showBack: false,
      child: MessageLayout(
        icon: _icon,

        accent: _isRecoverable
            ? AppColors.stateUncertain
            : AppColors.stateError,
        heading: _heading,
        body: _body,
        detail: detail,
        primaryLabel: _isRecoverable ? 'Continue without speech' : 'Try again',
        onPrimary:
            onRetry ??
            () => Navigator.of(context).pushReplacementNamed(AppRoutes.home),
        secondaryLabel: _isRecoverable ? null : 'Back to start',
        onSecondary: _isRecoverable
            ? null
            : () => Navigator.of(context).pushReplacementNamed(AppRoutes.home),
      ),
    );
  }
}
