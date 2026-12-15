import 'dart:async';

import 'package:astore_mobile/features/auth/auth_controller.dart';
import 'package:astore_mobile/main.dart';
import 'package:astore_mobile/models/user.dart';
import 'package:astore_mobile/widgets/app_logo.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

class _PendingAuthController extends AuthController {
  @override
  Future<User?> build() => Completer<User?>().future;
}

void main() {
  testWidgets('AStore affiche son écran de démarrage pendant le chargement', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authControllerProvider.overrideWith(_PendingAuthController.new),
        ],
        child: const AStoreApp(),
      ),
    );

    expect(find.byType(AppLogo), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });
}
