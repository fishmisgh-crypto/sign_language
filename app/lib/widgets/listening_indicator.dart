library;

import 'package:flutter/material.dart';

import '../design/tokens.dart';
import '../design/typography.dart';

class ListeningIndicator extends StatefulWidget {
  const ListeningIndicator({
    super.key,
    this.progress,
    this.label = 'Listening',
    this.diameter = 56,
    this.colour = AppColors.accentLive,
  });

  final double? progress;

  final String label;
  final double diameter;
  final Color colour;

  @override
  State<ListeningIndicator> createState() => _ListeningIndicatorState();
}

class _ListeningIndicatorState extends State<ListeningIndicator>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: Motion.pulse,
  );

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  void _syncPulse(bool reduced) {

    final shouldPulse = !reduced && widget.progress == null;
    if (shouldPulse && !_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    } else if (!shouldPulse && _pulse.isAnimating) {
      _pulse
        ..stop()
        ..value = 1;
    }
  }

  @override
  Widget build(BuildContext context) {
    final reduced = ReducedMotion.of(context);
    _syncPulse(reduced);

    final progress = widget.progress;
    return Semantics(
      container: true,
      label: progress == null
          ? widget.label
          : '${widget.label}, ${(progress * 100).round()} percent',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          SizedBox(
            width: widget.diameter,
            height: widget.diameter,
            child: AnimatedBuilder(
              animation: _pulse,
              builder: (BuildContext context, Widget? child) {

                final pulseOpacity = (reduced || progress != null)
                    ? 1.0
                    : 0.40 + 0.60 * Curves.easeInOut.transform(_pulse.value);
                return CustomPaint(
                  painter: _RingPainter(
                    colour: widget.colour,
                    progress: progress,
                    opacity: pulseOpacity,

                    filled: reduced && progress == null,
                  ),
                );
              },
            ),
          ),
          const SizedBox(width: Spacing.sm),
          Flexible(
            child: Text(
              widget.label,
              style: AppText.label.copyWith(color: widget.colour),
            ),
          ),
        ],
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter({
    required this.colour,
    required this.progress,
    required this.opacity,
    required this.filled,
  });

  final Color colour;
  final double? progress;
  final double opacity;
  final bool filled;

  static const double _stroke = 4;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = Offset(size.width / 2, size.height / 2);
    final radius = (size.shortestSide - _stroke) / 2;

    final track = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = _stroke
      ..color = colour.withValues(alpha: 0.25);
    canvas.drawCircle(centre, radius, track);

    if (filled) {
      canvas.drawCircle(
        centre,
        radius - _stroke,
        Paint()..color = colour.withValues(alpha: 0.85),
      );
      return;
    }

    final arc = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = _stroke
      ..strokeCap = StrokeCap.round
      ..color = colour.withValues(alpha: opacity.clamp(0.0, 1.0));

    final value = progress;
    if (value == null) {
      canvas.drawCircle(centre, radius, arc);
      return;
    }

    canvas.drawArc(
      Rect.fromCircle(center: centre, radius: radius),
      -1.5707963267948966,
      6.283185307179586 * value.clamp(0.0, 1.0),
      false,
      arc,
    );
  }

  @override
  bool shouldRepaint(_RingPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.opacity != opacity ||
      oldDelegate.filled != filled ||
      oldDelegate.colour != colour;
}
