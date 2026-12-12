import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'driver_controller.dart';

/// Coquille de l'espace livreur : ses trois onglets.
///
/// Un livreur ne voit pas le catalogue : son application sert à prendre des
/// courses et à les mener au bout.
class DriverShell extends ConsumerWidget {
  const DriverShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final hasActive = ref.watch(activeDeliveryProvider) != null;

    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: (index) => shell.goBranch(
          index,
          initialLocation: index == shell.currentIndex,
        ),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.explore_outlined),
            selectedIcon: Icon(Icons.explore_rounded),
            label: 'Courses',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: hasActive,
              child: const Icon(Icons.local_shipping_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: hasActive,
              child: const Icon(Icons.local_shipping_rounded),
            ),
            label: 'Mes livraisons',
          ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Compte',
          ),
        ],
      ),
    );
  }
}
