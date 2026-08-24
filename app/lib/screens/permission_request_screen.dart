library;

import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';

import '../design/tokens.dart';
import '../design/typography.dart';
import '../routes.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_surface.dart';
import '../widgets/message_layout.dart';

typedef PermissionRequester = Future<bool> Function();

Future<bool> _requestCameraPermission() async {
  final status = await Permission.camera.request();
  return status.isGranted || status.isLimited;
}

class PermissionRequestScreen extends StatelessWidget {
  const PermissionRequestScreen({
    super.key,
    this.requester = _requestCameraPermission,
    this.grantedRoute = AppRoutes.home,
    this.deniedRoute = AppRoutes.permissionDenied,
  });

  final PermissionRequester requester;

  final String grantedRoute;
  final String deniedRoute;

  Future<void> _request(BuildContext context) async {
    final navigator = Navigator.of(context);
    var granted = false;
    try {
      granted = await requester();
    } on Object {

      granted = false;
    }
    if (!navigator.mounted) return;
    navigator.pushReplacementNamed(granted ? grantedRoute : deniedRoute);
  }

  @override
  Widget build(BuildContext context) {
    return AppScreen(
      showBack: false,
      child: MessageLayout(
        icon: Icons.photo_camera_outlined,
        accent: AppColors.accentLive,
        heading: 'The app needs your camera',
        body:
            'The camera is how the app sees your hands. Without it there is '
            'nothing to recognize.',
        primaryLabel: 'Allow camera access',
        onPrimary: () => _request(context),
        secondaryLabel: 'Not now',
        onSecondary: () =>
            Navigator.of(context).pushReplacementNamed(AppRoutes.home),
        extra: const GlassSurface(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              _Point('Everything happens on this phone.'),
              SizedBox(height: Spacing.xs),
              _Point('No video is recorded, saved, or sent anywhere.'),
              SizedBox(height: Spacing.xs),
              _Point('The app works with no internet connection.'),
            ],
          ),
        ),
      ),
    );
  }
}

class _Point extends StatelessWidget {
  const _Point(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        const Icon(Icons.check, size: 18, color: AppColors.accentLive),
        const SizedBox(width: Spacing.xs),
        Expanded(child: Text(text, style: AppText.body)),
      ],
    );
  }
}
