library;

import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart' as ph;

import '../design/tokens.dart';
import '../routes.dart';
import '../widgets/app_screen.dart';
import '../widgets/glass_action_card.dart';
import '../widgets/message_layout.dart';

typedef SettingsOpener = Future<bool> Function();

Future<bool> _openSystemSettings() => ph.openAppSettings();

class PermissionDeniedScreen extends StatelessWidget {
  const PermissionDeniedScreen({
    super.key,
    this.openSettings = _openSystemSettings,
    this.onRetry,
  });

  final SettingsOpener openSettings;

  final VoidCallback? onRetry;

  Future<void> _open() async {
    try {
      await openSettings();
    } on Object {
      return;
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppScreen(
      showBack: false,
      child: MessageLayout(
        icon: Icons.no_photography_outlined,
        heading: 'Camera access is off',
        body:
            'The app cannot see your hands, so it cannot recognize anything. '
            'Turning camera access on in system settings will fix this.',
        detail:
            'Settings > Apps > ASL to Amharic > Permissions > Camera > Allow',
        primaryLabel: 'Open settings',
        onPrimary: _open,
        secondaryLabel: onRetry == null ? null : 'Ask again',
        onSecondary: onRetry,
        extra: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            GlassListRow(
              leading: Icons.list_alt_outlined,
              title: const Text('See the word list'),
              subtitle: const Text('Works without the camera'),
              onTap: () => Navigator.of(context).pushNamed(
                AppRoutes.vocabulary,
              ),
            ),
            const SizedBox(height: Spacing.xs),
            GlassListRow(
              leading: Icons.help_outline,
              title: const Text('Help'),
              onTap: () => Navigator.of(context).pushNamed(AppRoutes.help),
            ),
          ],
        ),
      ),
    );
  }
}
