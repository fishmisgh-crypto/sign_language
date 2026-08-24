import 'package:flutter_test/flutter_test.dart';

import 'package:sign_language_app/main.dart';

void main() {
  testWidgets('app root builds without throwing', (WidgetTester tester) async {
    await tester.pumpWidget(const SignLanguageApp());
    await tester.pump();

    expect(tester.takeException(), isNull);
  });
}
