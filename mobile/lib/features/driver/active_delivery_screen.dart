import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/config.dart';
import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/geo_point.dart';
import '../../models/order.dart';
import '../../services/api_exception.dart';
import '../../services/location_service.dart';
import '../../widgets/state_views.dart';
import 'driver_controller.dart';

/// La course en cours : où aller, quoi faire ensuite, et le code à saisir.
///
/// L'écran suit les trois étapes de l'API : récupérer le colis à la boutique
/// avec le code du vendeur, signaler l'arrivée, puis confirmer la remise avec
/// le code du client.
class ActiveDeliveryScreen extends ConsumerWidget {
  const ActiveDeliveryScreen({super.key, required this.deliveryId});

  final int deliveryId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final deliveries = ref.watch(driverDeliveriesProvider);

    return deliveries.when(
      loading: () => const Scaffold(body: LoadingView()),
      error: (error, _) => Scaffold(
        appBar: AppBar(title: const Text('Course')),
        body: ErrorView(
          error: error,
          onRetry: () => ref.invalidate(driverDeliveriesProvider),
        ),
      ),
      data: (items) {
        final delivery = items.where((d) => d.id == deliveryId).firstOrNull;

        if (delivery == null) {
          return Scaffold(
            appBar: AppBar(title: const Text('Course')),
            body: EmptyView(
              icon: Icons.inbox_outlined,
              title: 'Course introuvable',
              message: 'Elle a peut-être été annulée ou reprise.',
              action: FilledButton(
                onPressed: () => context.go('/livreur'),
                style: FilledButton.styleFrom(minimumSize: const Size(200, 48)),
                child: const Text('Voir les courses'),
              ),
            ),
          );
        }

        return _DeliveryView(delivery: delivery);
      },
    );
  }
}

class _DeliveryView extends ConsumerStatefulWidget {
  const _DeliveryView({required this.delivery});

  final Delivery delivery;

  @override
  ConsumerState<_DeliveryView> createState() => _DeliveryViewState();
}

class _DeliveryViewState extends ConsumerState<_DeliveryView> {
  final _map = MapController();
  bool _busy = false;

  Delivery get delivery => widget.delivery;
  Order? get order => widget.delivery.order;

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  LatLng? _point(GeoPoint? geo) =>
      geo == null ? null : LatLng(geo.latitude, geo.longitude);

  /// Là où le livreur doit se rendre maintenant : la boutique tant que le
  /// colis n'est pas pris, le client ensuite.
  LatLng? get _target => delivery.hasPickedUp
      ? _point(order?.deliveryAddress?.location)
      : _point(order?.pickup?.location);

  Future<void> _run(Future<void> Function() action, String done) async {
    setState(() => _busy = true);
    try {
      await action();
      if (!mounted) return;
      ref.invalidate(driverDeliveriesProvider);
      showSnack(context, done);
    } on ApiException catch (error) {
      if (!mounted) return;
      showSnack(context, error.message, isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickup() async {
    final code = await _askCode(
      title: 'Code de retrait',
      message: 'Demandez le code au vendeur et saisissez-le.',
    );
    if (code == null) return;

    await _run(
      () => ref.read(driverServiceProvider).pickup(delivery.id, code),
      'Colis récupéré. En route vers le client.',
    );
  }

  Future<void> _arrived() => _run(
        () => ref.read(driverServiceProvider).arrived(delivery.id),
        'Le client est prévenu de votre arrivée.',
      );

  Future<void> _confirm() async {
    final code = await _askCode(
      title: 'Code de livraison',
      message: 'Demandez son code au client au moment de lui remettre le colis.',
    );
    if (code == null) return;

    // La position sert au contrôle de remise : une confirmation loin de
    // l'adresse est signalée côté AStore.
    final position = await ref.read(locationServiceProvider).current();

    await _run(
      () => ref.read(driverServiceProvider).confirm(
            delivery.id,
            code,
            latitude: position?.latitude,
            longitude: position?.longitude,
          ),
      'Livraison confirmée. Merci.',
    );

    if (mounted) context.go('/livreur');
  }

  Future<String?> _askCode({
    required String title,
    required String message,
  }) async {
    var enteredCode = '';

    final code = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(message, style: const TextStyle(fontSize: 14, height: 1.4)),
            const SizedBox(height: 16),
            TextField(
              keyboardType: TextInputType.number,
              autofocus: true,
              textAlign: TextAlign.center,
              // Les codes de retrait et de livraison font quatre chiffres.
              maxLength: 4,
              style: const TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w700,
                letterSpacing: 10,
              ),
              decoration: const InputDecoration(
                hintText: '0000',
                counterText: '',
              ),
              onChanged: (value) => enteredCode = value,
              onSubmitted: (value) => Navigator.of(context).pop(value.trim()),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(enteredCode.trim()),
            style: FilledButton.styleFrom(minimumSize: const Size(90, 42)),
            child: const Text('Valider'),
          ),
        ],
      ),
    );

    return code == null || code.isEmpty ? null : code;
  }

  Future<void> _release() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Se désister ?'),
        content: const Text(
          'La course repartira aux autres livreurs. '
          'Ce n\'est possible qu\'avant d\'avoir récupéré le colis.',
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
            child: const Text('Se désister'),
          ),
        ],
      ),
    );

    if (!(confirmed ?? false)) return;

    await _run(
      () => ref.read(driverServiceProvider).release(delivery.id),
      'Course rendue aux autres livreurs.',
    );

    if (mounted) context.go('/livreur');
  }

  @override
  Widget build(BuildContext context) {
    final current = order;
    final target = _target;
    final driverPoint = _point(delivery.currentLocation?.point);

    final points = [target, driverPoint].whereType<LatLng>().toList();
    final center = target ??
        driverPoint ??
        const LatLng(AppConfig.defaultLatitude, AppConfig.defaultLongitude);

    return Scaffold(
      appBar: AppBar(
        title: Text(current?.orderNumber ?? 'Course'),
        actions: [
          if (!delivery.hasPickedUp)
            TextButton(
              onPressed: _busy ? null : _release,
              child: const Text('Se désister'),
            ),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(
        children: [
          SizedBox(
            height: 220,
            child: Stack(
              children: [
                FlutterMap(
                  mapController: _map,
                  options: MapOptions(
                    initialCenter: center,
                    initialZoom: points.length < 2 ? 15 : 13,
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: AppConfig.tileUrl,
                      userAgentPackageName: AppConfig.tileUserAgent,
                    ),
                    if (points.length == 2)
                      PolylineLayer(
                        polylines: [
                          Polyline(
                            points: points,
                            strokeWidth: 4,
                            color: AppColors.primary.withValues(alpha: 0.75),
                            pattern: StrokePattern.dashed(
                              segments: const [12, 8],
                            ),
                          ),
                        ],
                      ),
                    MarkerLayer(
                      markers: [
                        if (target != null)
                          _marker(
                            target,
                            delivery.hasPickedUp
                                ? Icons.home_rounded
                                : Icons.storefront_rounded,
                            AppColors.accent,
                          ),
                        if (driverPoint != null)
                          _marker(
                            driverPoint,
                            Icons.delivery_dining_rounded,
                            AppColors.primary,
                          ),
                      ],
                    ),
                  ],
                ),
                Positioned(
                  right: 12,
                  bottom: 12,
                  child: Material(
                    color: Theme.of(context).colorScheme.surface,
                    shape: const CircleBorder(),
                    elevation: 3,
                    child: IconButton(
                      onPressed: () => _map.move(center, 16),
                      icon: const Icon(Icons.my_location_rounded, size: 20),
                      tooltip: 'Recentrer',
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              children: [
                _Steps(delivery: delivery),
                const SizedBox(height: 20),
                if (current != null) ...[
                  _Destination(
                    title: delivery.hasPickedUp
                        ? 'Livrer chez le client'
                        : 'Récupérer à la boutique',
                    name: delivery.hasPickedUp
                        ? null
                        : current.pickup?.name,
                    line: delivery.hasPickedUp
                        ? current.deliveryAddress?.line ?? ''
                        : current.pickup?.line ?? '',
                    instructions: delivery.hasPickedUp
                        ? null
                        : current.pickup?.instructions,
                  ),
                  const SizedBox(height: 16),
                  _Earnings(order: current),
                  if (current.cashToCollect != null) ...[
                    const SizedBox(height: 16),
                    _CashNotice(order: current),
                  ],
                  const SizedBox(height: 16),
                  _Items(order: current),
                ],
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: FilledButton(
            onPressed: _busy
                ? null
                : delivery.hasPickedUp
                    ? (delivery.hasArrived ? _confirm : _arrived)
                    : _pickup,
            child: _busy
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.4,
                      color: Colors.white,
                    ),
                  )
                : Text(delivery.nextStepLabel),
          ),
        ),
      ),
    );
  }

  Marker _marker(LatLng point, IconData icon, Color color) {
    return Marker(
      point: point,
      width: 40,
      height: 40,
      child: Container(
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2.5),
        ),
        child: Icon(icon, color: Colors.white, size: 21),
      ),
    );
  }
}

/// Les trois étapes de la course, dans l'ordre.
class _Steps extends StatelessWidget {
  const _Steps({required this.delivery});

  final Delivery delivery;

  @override
  Widget build(BuildContext context) {
    final steps = [
      ('Course acceptée', true),
      ('Colis récupéré', delivery.hasPickedUp),
      ('Arrivé chez le client', delivery.hasArrived),
    ];

    final scheme = Theme.of(context).colorScheme;

    return Row(
      children: [
        for (var i = 0; i < steps.length; i++) ...[
          if (i > 0)
            Expanded(
              child: Container(
                height: 2,
                color: steps[i].$2 ? AppColors.success : scheme.outline,
              ),
            ),
          Column(
            children: [
              Icon(
                steps[i].$2
                    ? Icons.check_circle_rounded
                    : Icons.radio_button_unchecked_rounded,
                color: steps[i].$2 ? AppColors.success : scheme.outline,
                size: 24,
              ),
              const SizedBox(height: 4),
              SizedBox(
                width: 84,
                child: Text(
                  steps[i].$1,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 11,
                    height: 1.25,
                    fontWeight: steps[i].$2 ? FontWeight.w600 : null,
                    color: steps[i].$2 ? null : scheme.onSurfaceVariant,
                  ),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

class _Destination extends StatelessWidget {
  const _Destination({
    required this.title,
    required this.line,
    this.name,
    this.instructions,
  });

  final String title;
  final String line;
  final String? name;
  final String? instructions;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: TextStyle(fontSize: 12.5, color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 4),
            if (name != null)
              Text(
                name!,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                ),
              ),
            Text(line, style: const TextStyle(fontSize: 14.5, height: 1.4)),
            if (instructions != null && instructions!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.info_outline_rounded,
                      size: 15, color: scheme.onSurfaceVariant),
                  const SizedBox(width: 7),
                  Expanded(
                    child: Text(
                      instructions!,
                      style: TextStyle(
                        fontSize: 13,
                        color: scheme.onSurfaceVariant,
                        height: 1.35,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Earnings extends StatelessWidget {
  const _Earnings({required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final bonus = order.bonus;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Votre gain',
                    style: TextStyle(
                      fontSize: 12.5,
                      color: scheme.onSurfaceVariant,
                    ),
                  ),
                  if (bonus != null && bonus.reason != null)
                    Text(
                      bonus.reason!,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.accent,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                ],
              ),
            ),
            Text(
              Formats.money(order.driverTotal, order.currency),
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: AppColors.success,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CashNotice extends StatelessWidget {
  const _CashNotice({required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    final cash = order.cashToCollect!;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.warning.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.warning.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          const Icon(Icons.payments_rounded, color: AppColors.warning),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'À encaisser auprès du client',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                ),
                Text(
                  Formats.money(cash.amount, cash.currency),
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const Text(
                  'À reverser à AStore ensuite.',
                  style: TextStyle(fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Items extends StatelessWidget {
  const _Items({required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    if (order.items.isEmpty) return const SizedBox.shrink();

    final scheme = Theme.of(context).colorScheme;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Colis',
              style: TextStyle(fontSize: 12.5, color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 8),
            for (final item in order.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Text(
                  '${item.quantity} × ${item.name}',
                  style: const TextStyle(fontSize: 14),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
