import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/order.dart';
import '../../services/api_exception.dart';
import '../../widgets/product_image.dart';
import '../../widgets/state_views.dart';
import 'orders_providers.dart';
import 'orders_screen.dart';

class OrderDetailScreen extends ConsumerWidget {
  const OrderDetailScreen({super.key, required this.orderId});

  final int orderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final order = ref.watch(orderProvider(orderId));

    return Scaffold(
      appBar: AppBar(title: const Text('Commande')),
      body: order.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorView(
          error: error,
          onRetry: () => ref.invalidate(orderProvider(orderId)),
        ),
        data: (item) => RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(orderProvider(orderId));
            await ref.read(orderProvider(orderId).future);
          },
          child: _OrderDetailBody(order: item),
        ),
      ),
    );
  }
}

class _OrderDetailBody extends ConsumerWidget {
  const _OrderDetailBody({required this.order});

  final Order order;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheme = Theme.of(context).colorScheme;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                order.orderNumber,
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            OrderStatusChip(status: order.status),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          Formats.dateTime(order.createdAt),
          style: TextStyle(fontSize: 13, color: scheme.onSurfaceVariant),
        ),
        if (order.isTrackable) ...[
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: () => context.push('/commandes/${order.id}/suivi'),
            icon: const Icon(Icons.map_outlined, size: 20),
            label: const Text('Suivre sur la carte'),
          ),
        ],
        if (order.deliveryCode != null && !order.isDelivered) ...[
          const SizedBox(height: 16),
          _CodeCard(code: order.deliveryCode!, isPickup: order.isPickup),
        ],
        const SizedBox(height: 22),
        _Section(
          title: 'Articles',
          child: Column(
            children: [
              for (final item in order.items) _ItemRow(item: item, order: order),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _Section(
          title: 'Montants',
          child: Column(
            children: [
              _AmountRow(
                label: 'Sous-total',
                value: Formats.money(order.subtotal, order.currency),
              ),
              if (order.deliveryFee > 0)
                _AmountRow(
                  label: 'Livraison',
                  value: Formats.money(order.deliveryFee, order.currency),
                ),
              if (order.serviceFee > 0)
                _AmountRow(
                  label: 'Frais de service',
                  value: Formats.money(order.serviceFee, order.currency),
                ),
              if (order.discountAmount > 0)
                _AmountRow(
                  label: 'Remise',
                  value: '-${Formats.money(order.discountAmount, order.currency)}',
                  color: AppColors.success,
                ),
              const Divider(height: 20),
              _AmountRow(
                label: 'Total',
                value: order.totalLabel,
                bold: true,
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Aucun frais en plus : les frais de l\'opérateur mobile money '
                  'sont pris en charge par AStore.',
                  style: TextStyle(
                    fontSize: 12,
                    height: 1.4,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ),
              const SizedBox(height: 6),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  order.paymentLabel,
                  style: TextStyle(
                    fontSize: 13,
                    color: order.isPaid
                        ? AppColors.success
                        : scheme.onSurfaceVariant,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ),
        if (order.isPickup && order.pickup != null) ...[
          const SizedBox(height: 16),
          _Section(
            title: 'Retrait en boutique',
            child: _PlaceBlock(place: order.pickup!),
          ),
        ] else if (order.deliveryAddress != null &&
            !order.deliveryAddress!.isEmpty) ...[
          const SizedBox(height: 16),
          _Section(
            title: 'Adresse de livraison',
            child: _PlaceBlock(place: order.deliveryAddress!),
          ),
        ],
        if (order.statusHistory.isNotEmpty) ...[
          const SizedBox(height: 16),
          _Section(
            title: 'Historique',
            child: Column(
              children: [
                for (final entry in order.statusHistory)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: scheme.primary,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(child: Text(entry.label)),
                        Text(
                          Formats.time(entry.at),
                          style: TextStyle(
                            fontSize: 12.5,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
        if (order.canCancel) ...[
          const SizedBox(height: 24),
          OutlinedButton(
            onPressed: () => _cancel(context, ref),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.destructive,
              side: const BorderSide(color: AppColors.destructive),
            ),
            child: const Text('Annuler la commande'),
          ),
        ],
      ],
    );
  }

  Future<void> _cancel(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Annuler la commande ?'),
        content: const Text(
          'La boutique ne l\'a pas encore acceptée, '
          'vous pouvez encore l\'annuler.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Garder'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: FilledButton.styleFrom(
              minimumSize: const Size(90, 42),
              backgroundColor: AppColors.destructive,
            ),
            child: const Text('Annuler'),
          ),
        ],
      ),
    );

    if (!(confirmed ?? false)) return;

    try {
      await ref.read(ordersServiceProvider).cancel(order.id);
      if (!context.mounted) return;
      ref.invalidate(orderProvider(order.id));
      ref.invalidate(ordersProvider);
      showSnack(context, 'Commande annulée.');
    } on ApiException catch (error) {
      if (!context.mounted) return;
      showSnack(context, error.message, isError: true);
    }
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 10),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: child,
          ),
        ),
      ],
    );
  }
}

class _ItemRow extends StatelessWidget {
  const _ItemRow({required this.item, required this.order});

  final OrderItem item;
  final Order order;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          SizedBox(
            width: 48,
            height: 48,
            child: ProductImage(url: item.thumbnail, radius: 8),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                Text(
                  item.lineLabel(order.currency),
                  style: TextStyle(
                    fontSize: 12.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          Text(
            Formats.money(item.total, order.currency),
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}

class _AmountRow extends StatelessWidget {
  const _AmountRow({
    required this.label,
    required this.value,
    this.bold = false,
    this.color,
  });

  final String label;
  final String value;
  final bool bold;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                color: bold ? null : scheme.onSurfaceVariant,
                fontWeight: bold ? FontWeight.w700 : null,
                fontSize: bold ? 15.5 : 14,
              ),
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
              fontSize: bold ? 16 : 14,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _PlaceBlock extends StatelessWidget {
  const _PlaceBlock({required this.place});

  final OrderPlace place;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (place.name != null)
          Text(
            place.name!,
            style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600),
          ),
        Text(
          place.line,
          style: const TextStyle(fontSize: 14, height: 1.4),
        ),
        if (place.instructions != null) ...[
          const SizedBox(height: 6),
          Text(
            place.instructions!,
            style: TextStyle(fontSize: 13, color: scheme.onSurfaceVariant),
          ),
        ],
      ],
    );
  }
}

class _CodeCard extends StatelessWidget {
  const _CodeCard({required this.code, required this.isPickup});

  final String code;
  final bool isPickup;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: scheme.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: scheme.primary.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            isPickup
                ? 'Code à donner à la boutique'
                : 'Code à donner au livreur',
            style: TextStyle(fontSize: 12.5, color: scheme.onSurfaceVariant),
          ),
          const SizedBox(height: 4),
          Text(
            code,
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w800,
              letterSpacing: 6,
              color: scheme.primary,
            ),
          ),
        ],
      ),
    );
  }
}
