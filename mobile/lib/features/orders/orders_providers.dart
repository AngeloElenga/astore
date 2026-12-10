import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/order.dart';
import '../../models/paginated.dart';
import '../../services/providers.dart';
import '../auth/auth_controller.dart';
import 'orders_service.dart';

final ordersServiceProvider = Provider<OrdersService>((ref) {
  return OrdersService(ref.watch(apiClientProvider));
});

/// Commandes du compte connecté. Vide quand personne n'est connecté.
final ordersProvider =
    AsyncNotifierProvider<OrdersController, Paginated<Order>>(
  OrdersController.new,
);

class OrdersController extends AsyncNotifier<Paginated<Order>> {
  bool _loadingMore = false;

  @override
  Future<Paginated<Order>> build() async {
    // Se recharge à la connexion comme à la déconnexion.
    final user = ref.watch(currentUserProvider);
    if (user == null) return Paginated.empty<Order>();
    return ref.watch(ordersServiceProvider).orders();
  }

  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || !current.hasMore || _loadingMore) return;

    _loadingMore = true;
    try {
      final next = await ref
          .read(ordersServiceProvider)
          .orders(page: current.nextPage);
      if (state.value == current) {
        state = AsyncData(current.append(next));
      }
    } on Object catch (error, stack) {
      state = AsyncError(error, stack);
    } finally {
      _loadingMore = false;
    }
  }

  Future<void> refresh() async {
    ref.invalidateSelf();
    await future;
  }
}

/// Une commande, rechargée régulièrement pendant le suivi.
final orderProvider = FutureProvider.family<Order, int>((ref, id) async {
  return ref.watch(ordersServiceProvider).order(id);
});
