import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/order.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import 'orders_providers.dart';

class OrdersScreen extends ConsumerStatefulWidget {
  const OrdersScreen({super.key});

  @override
  ConsumerState<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends ConsumerState<OrdersScreen> {
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels >= _scroll.position.maxScrollExtent - 300) {
        ref.read(ordersProvider.notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    final orders = ref.watch(ordersProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Mes commandes')),
      body: user == null
          ? EmptyView(
              icon: Icons.receipt_long_outlined,
              title: 'Connectez-vous',
              message: 'Vos commandes apparaîtront ici.',
              action: FilledButton(
                onPressed: () => context.push('/connexion'),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(200, 48),
                ),
                child: const Text('Se connecter'),
              ),
            )
          : orders.when(
              loading: () => const LoadingView(),
              error: (error, _) => ErrorView(
                error: error,
                onRetry: () => ref.invalidate(ordersProvider),
              ),
              data: (page) {
                if (page.isEmpty) {
                  return EmptyView(
                    icon: Icons.receipt_long_outlined,
                    title: 'Aucune commande',
                    message: 'Vos achats apparaîtront ici.',
                    action: FilledButton(
                      onPressed: () => context.go('/'),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(200, 48),
                      ),
                      child: const Text('Voir le catalogue'),
                    ),
                  );
                }

                return RefreshIndicator(
                  onRefresh: () => ref.read(ordersProvider.notifier).refresh(),
                  child: ListView.separated(
                    controller: _scroll,
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
                    itemCount: page.items.length + (page.hasMore ? 1 : 0),
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      if (index >= page.items.length) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 20),
                          child: Center(
                            child: SizedBox(
                              width: 24,
                              height: 24,
                              child: CircularProgressIndicator(strokeWidth: 2.4),
                            ),
                          ),
                        );
                      }
                      return OrderCard(order: page.items[index]);
                    },
                  ),
                );
              },
            ),
    );
  }
}

/// Carte d'une commande dans la liste.
class OrderCard extends StatelessWidget {
  const OrderCard({super.key, required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      child: InkWell(
        onTap: () => context.push('/commandes/${order.id}'),
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      order.orderNumber,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  OrderStatusChip(status: order.status),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                [
                  if (order.vendorName != null) order.vendorName!,
                  Formats.relative(order.createdAt),
                ].join(' · '),
                style: TextStyle(
                  fontSize: 13,
                  color: scheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                order.items
                    .map((item) => '${item.quantity} × ${item.name}')
                    .join(', '),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 13.5, height: 1.35),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Text(
                    order.totalLabel,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (order.isCashOnDelivery)
                    Text(
                      'à payer au livreur',
                      style: TextStyle(
                        fontSize: 12.5,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  const Spacer(),
                  if (order.isTrackable)
                    FilledButton.tonalIcon(
                      onPressed: () =>
                          context.push('/commandes/${order.id}/suivi'),
                      icon: const Icon(Icons.map_outlined, size: 18),
                      label: const Text('Suivre'),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(0, 38),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Pastille colorée de l'état d'une commande.
class OrderStatusChip extends StatelessWidget {
  const OrderStatusChip({super.key, required this.status});

  final String status;

  Color get _color => switch (status) {
        'livree' => AppColors.success,
        'annulee' => AppColors.destructive,
        'en_livraison' => AppColors.accent,
        _ => AppColors.warning,
      };

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: _color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        OrderStatusLabels.of(status),
        style: TextStyle(
          color: _color,
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
