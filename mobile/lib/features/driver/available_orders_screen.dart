import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/order.dart';
import '../../services/api_exception.dart';
import '../../widgets/state_views.dart';
import 'driver_controller.dart';

/// Courses à prendre, les plus proches d'abord.
class AvailableOrdersScreen extends ConsumerWidget {
  const AvailableOrdersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final online = ref.watch(driverOnlineProvider);
    final orders = ref.watch(availableOrdersProvider);
    final active = ref.watch(activeDeliveryProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Courses disponibles'),
        actions: [
          IconButton(
            onPressed: () => ref.invalidate(availableOrdersProvider),
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Actualiser',
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(
        children: [
          const OnlineSwitch(),
          if (active != null) _ActiveDeliveryBanner(delivery: active),
          Expanded(
            child: !online
                ? const EmptyView(
                    icon: Icons.wifi_off_rounded,
                    title: 'Vous êtes hors ligne',
                    message: 'Mettez-vous en ligne pour voir les courses '
                        'autour de vous.',
                  )
                : orders.when(
                    loading: () => const LoadingView(
                      label: 'Recherche des courses proches…',
                    ),
                    error: (error, _) => ErrorView(
                      error: error,
                      onRetry: () => ref.invalidate(availableOrdersProvider),
                    ),
                    data: (items) {
                      if (items.isEmpty) {
                        return const EmptyView(
                          icon: Icons.inbox_outlined,
                          title: 'Aucune course pour le moment',
                          message: 'Restez en ligne : la liste se met à jour '
                              'quand une boutique a un colis prêt.',
                        );
                      }

                      return RefreshIndicator(
                        onRefresh: () async {
                          ref.invalidate(availableOrdersProvider);
                          await ref.read(availableOrdersProvider.future);
                        },
                        child: ListView.separated(
                          padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
                          itemCount: items.length,
                          separatorBuilder: (_, _) => const SizedBox(height: 10),
                          itemBuilder: (context, index) => _AvailableOrderCard(
                            order: items[index],
                            // Une seule course à la fois : on n'en propose
                            // pas une autre tant que la précédente est ouverte.
                            blocked: active != null,
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

/// Interrupteur en ligne / hors ligne, avec l'état de l'envoi de position.
class OnlineSwitch extends ConsumerStatefulWidget {
  const OnlineSwitch({super.key});

  @override
  ConsumerState<OnlineSwitch> createState() => _OnlineSwitchState();
}

class _OnlineSwitchState extends ConsumerState<OnlineSwitch> {
  bool _busy = false;

  Future<void> _toggle(bool value) async {
    setState(() => _busy = true);
    try {
      await ref.read(driverOnlineProvider.notifier).setOnline(value);
      if (!mounted) return;
      ref.invalidate(availableOrdersProvider);
      showSnack(
        context,
        value
            ? 'Vous êtes en ligne. Votre position est partagée pendant vos courses.'
            : 'Vous êtes hors ligne.',
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      showSnack(context, error.message, isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final online = ref.watch(driverOnlineProvider);
    final scheme = Theme.of(context).colorScheme;

    return Container(
      margin: const EdgeInsets.fromLTRB(12, 12, 12, 0),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: online
            ? AppColors.success.withValues(alpha: 0.1)
            : scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: online
              ? AppColors.success.withValues(alpha: 0.35)
              : scheme.outline,
        ),
      ),
      child: Row(
        children: [
          Icon(
            online ? Icons.wifi_tethering_rounded : Icons.wifi_off_rounded,
            color: online ? AppColors.success : scheme.onSurfaceVariant,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  online ? 'En ligne' : 'Hors ligne',
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  online
                      ? 'Position partagée toutes les 20 secondes'
                      : 'Vous ne recevez aucune course',
                  style: TextStyle(
                    fontSize: 12.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          if (_busy)
            const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(strokeWidth: 2.4),
            )
          else
            Switch(value: online, onChanged: _toggle),
        ],
      ),
    );
  }
}

/// Rappel de la course en cours, visible depuis la liste.
class _ActiveDeliveryBanner extends StatelessWidget {
  const _ActiveDeliveryBanner({required this.delivery});

  final Delivery delivery;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final number = delivery.order?.orderNumber ?? 'Course en cours';

    return Container(
      margin: const EdgeInsets.fromLTRB(12, 10, 12, 0),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: scheme.primary.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: scheme.primary.withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          Icon(Icons.local_shipping_rounded, color: scheme.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Course en cours · $number',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  delivery.nextStepLabel,
                  style: TextStyle(
                    fontSize: 12.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          FilledButton(
            onPressed: () => context.push('/livreur/course/${delivery.id}'),
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 38),
              padding: const EdgeInsets.symmetric(horizontal: 14),
            ),
            child: const Text('Ouvrir'),
          ),
        ],
      ),
    );
  }
}

class _AvailableOrderCard extends ConsumerStatefulWidget {
  const _AvailableOrderCard({required this.order, required this.blocked});

  final Order order;

  /// Une autre course est déjà en cours.
  final bool blocked;

  @override
  ConsumerState<_AvailableOrderCard> createState() =>
      _AvailableOrderCardState();
}

class _AvailableOrderCardState extends ConsumerState<_AvailableOrderCard> {
  bool _busy = false;

  Order get order => widget.order;

  Future<void> _claim() async {
    setState(() => _busy = true);
    try {
      final deliveryId = await ref.read(driverServiceProvider).claim(order.id);
      if (!mounted) return;
      ref.invalidate(availableOrdersProvider);
      ref.invalidate(driverDeliveriesProvider);
      context.push('/livreur/course/$deliveryId');
    } on ApiException catch (error) {
      if (!mounted) return;
      // 409 : la course vient d'être prise, ou une règle l'interdit.
      showSnack(context, error.message, isError: true);
      ref.invalidate(availableOrdersProvider);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final cash = order.cashToCollect;
    final locked = order.isLocked;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    order.pickup?.name ?? order.vendorName ?? 'Boutique',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      Formats.money(order.driverTotal, order.currency),
                      style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        color: AppColors.success,
                      ),
                    ),
                    if (order.bonus != null)
                      Text(
                        'dont ${Formats.money(order.bonus!.amount, order.currency)} de bonus',
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppColors.accent,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 10),
            _Leg(
              icon: Icons.storefront_rounded,
              label: order.pickup?.line ?? 'Adresse de la boutique',
              trailing: order.pickupDistanceKm == null
                  ? null
                  : 'à ${Formats.distance(order.pickupDistanceKm)}',
            ),
            const SizedBox(height: 6),
            _Leg(
              icon: Icons.home_rounded,
              label: order.deliveryAddress?.line ?? 'Adresse du client',
              trailing: order.distanceKm == null
                  ? null
                  : '${Formats.distance(order.distanceKm)} de course',
            ),
            if (cash != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                decoration: BoxDecoration(
                  color: AppColors.warning.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.payments_outlined,
                        size: 16, color: AppColors.warning),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'À encaisser : ${Formats.money(cash.amount, cash.currency)}',
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            if (locked) ...[
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.lock_outline_rounded,
                      size: 16, color: scheme.onSurfaceVariant),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      // L'API renvoie une phrase complète, pas un code.
                      order.lockedReason!,
                      style: TextStyle(
                        fontSize: 12.5,
                        height: 1.35,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 12),
            FilledButton(
              onPressed: locked || widget.blocked || _busy ? null : _claim,
              child: _busy
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.4,
                        color: Colors.white,
                      ),
                    )
                  : Text(
                      widget.blocked
                          ? 'Terminez votre course en cours'
                          : 'Prendre la course',
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Leg extends StatelessWidget {
  const _Leg({required this.icon, required this.label, this.trailing});

  final IconData icon;
  final String label;
  final String? trailing;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 17, color: scheme.onSurfaceVariant),
        const SizedBox(width: 9),
        Expanded(
          child: Text(
            label,
            style: const TextStyle(fontSize: 13.5, height: 1.3),
          ),
        ),
        if (trailing != null) ...[
          const SizedBox(width: 8),
          Text(
            trailing!,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: scheme.onSurfaceVariant,
            ),
          ),
        ],
      ],
    );
  }
}
