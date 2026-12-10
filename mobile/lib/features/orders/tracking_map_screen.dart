import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';

import '../../core/config.dart';
import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/geo_point.dart';
import '../../models/order.dart';
import '../../widgets/state_views.dart';
import 'orders_providers.dart';

/// Suivi d'une livraison : carte plein écran, position du livreur,
/// boutique et adresse de livraison.
///
/// La position du livreur n'est envoyée par l'API que pendant la course.
/// L'écran se recharge toutes les 15 secondes tant qu'il est ouvert.
class TrackingMapScreen extends ConsumerStatefulWidget {
  const TrackingMapScreen({super.key, required this.orderId});

  final int orderId;

  @override
  ConsumerState<TrackingMapScreen> createState() => _TrackingMapScreenState();
}

class _TrackingMapScreenState extends ConsumerState<TrackingMapScreen> {
  final _map = MapController();
  Timer? _poll;

  /// Vrai tant que la carte n'a pas encore été cadrée sur le trajet.
  bool _framed = false;

  @override
  void initState() {
    super.initState();
    _poll = Timer.periodic(const Duration(seconds: 15), (_) {
      if (mounted) ref.invalidate(orderProvider(widget.orderId));
    });
  }

  @override
  void dispose() {
    _poll?.cancel();
    _map.dispose();
    super.dispose();
  }

  /// Cadre la carte pour que tous les points tiennent à l'écran.
  void _frame(List<LatLng> points) {
    if (_framed || points.length < 2) return;
    _framed = true;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _map.fitCamera(
        CameraFit.coordinates(
          coordinates: points,
          padding: const EdgeInsets.fromLTRB(60, 120, 60, 260),
          maxZoom: 16,
        ),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final order = ref.watch(orderProvider(widget.orderId));

    return Scaffold(
      body: order.when(
        loading: () => const LoadingView(label: 'Recherche du livreur…'),
        error: (error, _) => Stack(
          children: [
            ErrorView(
              error: error,
              onRetry: () => ref.invalidate(orderProvider(widget.orderId)),
            ),
            const _CloseButton(),
          ],
        ),
        data: (item) => _TrackingView(
          order: item,
          map: _map,
          onPoints: _frame,
        ),
      ),
    );
  }
}

class _TrackingView extends StatelessWidget {
  const _TrackingView({
    required this.order,
    required this.map,
    required this.onPoints,
  });

  final Order order;
  final MapController map;
  final ValueChanged<List<LatLng>> onPoints;

  LatLng? _point(GeoPoint? geo) =>
      geo == null ? null : LatLng(geo.latitude, geo.longitude);

  @override
  Widget build(BuildContext context) {
    final driver = _point(order.driverLocation?.point);
    final shop = _point(order.pickup?.location);
    final destination = _point(order.deliveryAddress?.location);

    final points = [driver, shop, destination].whereType<LatLng>().toList();
    onPoints(points);

    final center = driver ??
        destination ??
        shop ??
        const LatLng(AppConfig.defaultLatitude, AppConfig.defaultLongitude);

    // Le trajet restant : du livreur vers l'adresse de livraison.
    final route = [driver, destination].whereType<LatLng>().toList();

    return Stack(
      children: [
        FlutterMap(
          mapController: map,
          options: MapOptions(
            initialCenter: center,
            initialZoom: points.length < 2 ? 14 : 13,
            minZoom: 4,
            maxZoom: 18,
          ),
          children: [
            TileLayer(
              urlTemplate: AppConfig.tileUrl,
              userAgentPackageName: AppConfig.tileUserAgent,
            ),
            if (route.length == 2)
              PolylineLayer(
                polylines: [
                  Polyline(
                    points: route,
                    strokeWidth: 4,
                    color: AppColors.primary.withValues(alpha: 0.75),
                    // Trait pointillé : le trajet réel suit les rues,
                    // ce segment n'en est qu'une indication.
                    pattern: StrokePattern.dashed(segments: const [12, 8]),
                  ),
                ],
              ),
            MarkerLayer(
              markers: [
                if (shop != null)
                  _marker(
                    point: shop,
                    icon: Icons.storefront_rounded,
                    color: AppColors.mutedForeground,
                  ),
                if (destination != null)
                  _marker(
                    point: destination,
                    icon: Icons.home_rounded,
                    color: AppColors.accent,
                  ),
                if (driver != null)
                  _marker(
                    point: driver,
                    icon: Icons.delivery_dining_rounded,
                    color: AppColors.primary,
                    large: true,
                  ),
              ],
            ),
            RichAttributionWidget(
              alignment: AttributionAlignment.bottomLeft,
              attributions: [
                TextSourceAttribution('OpenStreetMap', onTap: null),
              ],
            ),
          ],
        ),
        const _CloseButton(),
        Positioned(
          top: 52,
          right: 16,
          child: _RecenterButton(
            onTap: () {
              if (points.length >= 2) {
                map.fitCamera(
                  CameraFit.coordinates(
                    coordinates: points,
                    padding: const EdgeInsets.fromLTRB(60, 120, 60, 260),
                    maxZoom: 16,
                  ),
                );
              } else {
                map.move(center, 15);
              }
            },
          ),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: _TrackingPanel(order: order),
        ),
      ],
    );
  }

  Marker _marker({
    required LatLng point,
    required IconData icon,
    required Color color,
    bool large = false,
  }) {
    final size = large ? 46.0 : 38.0;

    return Marker(
      point: point,
      width: size,
      height: size,
      child: Container(
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2.5),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.25),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Icon(icon, color: Colors.white, size: large ? 24 : 20),
      ),
    );
  }
}

class _CloseButton extends StatelessWidget {
  const _CloseButton();

  @override
  Widget build(BuildContext context) {
    return Positioned(
      top: 52,
      left: 16,
      child: _MapButton(
        icon: Icons.arrow_back_rounded,
        tooltip: 'Retour',
        onTap: () => context.pop(),
      ),
    );
  }
}

class _RecenterButton extends StatelessWidget {
  const _RecenterButton({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return _MapButton(
      icon: Icons.my_location_rounded,
      tooltip: 'Recentrer',
      onTap: onTap,
    );
  }
}

class _MapButton extends StatelessWidget {
  const _MapButton({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Material(
      color: scheme.surface,
      shape: const CircleBorder(),
      elevation: 3,
      child: IconButton(
        onPressed: onTap,
        icon: Icon(icon, size: 22),
        tooltip: tooltip,
      ),
    );
  }
}

/// Panneau du bas : état, livreur, code de livraison.
class _TrackingPanel extends StatelessWidget {
  const _TrackingPanel({required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final driver = order.assignedDriver;
    final position = order.driverLocation;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 16,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    order.statusLabel,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                if (order.estimatedDelivery != null)
                  Text(
                    'Vers ${Formats.time(order.estimatedDelivery)}',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: order.progress,
                minHeight: 6,
                backgroundColor: scheme.surfaceContainerHighest,
              ),
            ),
            if (order.traffic != null && order.traffic!.label.isNotEmpty) ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  Icon(
                    Icons.traffic_rounded,
                    size: 16,
                    color: switch (order.traffic!.level) {
                      'green' => AppColors.success,
                      'red' => AppColors.destructive,
                      _ => AppColors.warning,
                    },
                  ),
                  const SizedBox(width: 6),
                  Text(
                    order.traffic!.label,
                    style: TextStyle(
                      fontSize: 13,
                      color: scheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ],
            if (driver != null) ...[
              const SizedBox(height: 16),
              Row(
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: scheme.primary.withValues(alpha: 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      Icons.delivery_dining_rounded,
                      color: scheme.primary,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          driver.name,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (position != null)
                          Text(
                            position.freshness,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: scheme.onSurfaceVariant,
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (driver.phone != null)
                    IconButton.filledTonal(
                      onPressed: () => _showPhone(context, driver.phone!),
                      icon: const Icon(Icons.phone_rounded, size: 20),
                      tooltip: 'Numéro du livreur',
                    ),
                ],
              ),
            ] else ...[
              const SizedBox(height: 14),
              Text(
                'Aucun livreur assigné pour le moment.',
                style: TextStyle(
                  fontSize: 13.5,
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ],
            if (position == null && driver != null) ...[
              const SizedBox(height: 10),
              Text(
                'La position du livreur apparaît dès que la course commence.',
                style: TextStyle(
                  fontSize: 12.5,
                  color: scheme.onSurfaceVariant,
                  height: 1.4,
                ),
              ),
            ],
            if (order.deliveryCode != null) ...[
              const SizedBox(height: 16),
              _DeliveryCode(code: order.deliveryCode!),
            ],
          ],
        ),
      ),
    );
  }

  void _showPhone(BuildContext context, String phone) {
    // L'application n'appelle pas elle-même : on montre le numéro et la
    // personne choisit ce qu'elle en fait.
    showSnack(context, 'Livreur : $phone');
  }
}

/// Code que le client donne au livreur pour confirmer la remise.
class _DeliveryCode extends StatelessWidget {
  const _DeliveryCode({required this.code});

  final String code;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: scheme.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: scheme.primary.withValues(alpha: 0.25)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Code à donner au livreur',
                  style: TextStyle(
                    fontSize: 12.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  code,
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 4,
                    color: scheme.primary,
                  ),
                ),
              ],
            ),
          ),
          Icon(Icons.lock_outline_rounded, color: scheme.primary),
        ],
      ),
    );
  }
}
