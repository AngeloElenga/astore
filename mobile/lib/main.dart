import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'core/theme.dart';
import 'features/auth/auth_controller.dart';
import 'router.dart';
import 'widgets/app_logo.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Charge les noms de mois et de jours en français pour `intl`.
  initializeDateFormatting('fr_FR');

  runApp(const ProviderScope(child: AStoreApp()));
}

class AStoreApp extends ConsumerWidget {
  const AStoreApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authControllerProvider);

    // Au démarrage, on lit le token et on demande le compte à l'API.
    // Tant que ce n'est pas fini, le routeur ne peut pas décider
    // des redirections : on montre l'écran d'ouverture.
    if (auth.isLoading) {
      return MaterialApp(
        title: 'AStore',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        darkTheme: AppTheme.dark,
        home: const _SplashScreen(),
      );
    }

    return MaterialApp.router(
      title: 'AStore',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      darkTheme: AppTheme.dark,
      routerConfig: ref.watch(routerProvider),
    );
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AppLogo(size: 52),
            SizedBox(height: 28),
            SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(strokeWidth: 2.4),
            ),
          ],
        ),
      ),
    );
  }
}
