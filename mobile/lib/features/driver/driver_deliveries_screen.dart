import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/order.dart';
import '../../widgets/state_views.dart';
import 'driver_controller.dart';

/// Les livraisons du livreur : celle en cours d'abord, puis les passées.
class DriverDeliveriesScreen extends ConsumerWidget {
  const DriverDeliveriesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final deliveries = ref.watch(driverDeliveriesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Mes livraisons')),
      body: deliveries.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorView(
          error: error,
          onRetry: () => ref.invalidate(driverDeliveriesProvider),
        ),
        data: (items) {
          if (items.isEmpty) {
            return const EmptyView(
              icon: Icons.local_shipping_outlined,
              title: 'Aucune livraison',
              message: 'Vos courses apparaîtront ici une fois acceptées.',
            );
          }

          final active = items.where((d) => d.isActive).toList();
          final past = items.where((d) => !d.isActive).toList();

          return RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(driverDeliveriesProvider);
              await ref.read(driverDeliveriesProvider.future);
            },
            child: ListView(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
              children: [
                if (active.isNotEmpty) ...[
                  const _SectionTitle('En cours'),
                  for (final delivery in active)
                    _DeliveryTile(delivery: delivery),
                  const SizedBox(height: 18),
                ],
                if (past.isNotEmpty) ...[
                  const _SectionTitle('Terminées'),
                  for (final delivery in past)
                    _DeliveryTile(delivery: delivery),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(
        text,
        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class _DeliveryTile extends StatelessWidget {
  const _DeliveryTile({required this.delivery});

  final Delivery delivery;

  /// Libellés des états renvoyés par l'API pour une livraison.
  static const Map<String, String> _status = {
    'acceptee': 'Acceptée',
    'en_cours': 'En cours',
    'arrivee': 'Arrivé chez le client',
    'confirmee': 'Livrée',
    'retour': 'Retour',
    'annulee': 'Annulée',
  };

  Color get _color => switch (delivery.status) {
        'confirmee' => AppColors.success,
        'annulee' || 'retour' => AppColors.destructive,
        _ => AppColors.accent,
      };

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final order = delivery.order;

    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: delivery.isActive
            ? () => context.push('/livreur/course/${delivery.id}')
            : null,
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
                      order?.orderNumber ?? 'Course ${delivery.id}',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: _color.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      _status[delivery.status] ?? delivery.status,
                      style: TextStyle(
                        color: _color,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              if (order != null) ...[
                const SizedBox(height: 6),
                Text(
                  order.deliveryAddress?.line ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 13,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Text(
                      Formats.money(order.driverTotal, order.currency),
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: AppColors.success,
                      ),
                    ),
                    const Spacer(),
                    Text(
                      Formats.relative(
                        delivery.completedAt ?? delivery.acceptedAt,
                      ),
                      style: TextStyle(
                        fontSize: 12,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
