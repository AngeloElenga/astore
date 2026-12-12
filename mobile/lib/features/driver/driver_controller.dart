import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/order.dart';
import '../../services/api_exception.dart';
import '../../services/location_service.dart';
import '../../services/providers.dart';
import '../auth/auth_controller.dart';
import 'driver_models.dart';
import 'driver_service.dart';

final driverServiceProvider = Provider<DriverService>((ref) {
  return DriverService(ref.watch(apiClientProvider));
});

/// Le livreur est-il en ligne, et sa position part-elle au serveur ?
///
/// L'API n'expose pas l'état courant : au démarrage de l'application on
/// repart donc hors ligne, et le livreur se remet en ligne d'un geste. Ce
/// geste renvoie l'état au serveur, donc les deux se raccordent aussitôt.
final driverOnlineProvider =
    NotifierProvider<DriverOnlineController, bool>(DriverOnlineController.new);

class DriverOnlineController extends Notifier<bool> {
  /// Toutes les 20 secondes : largement sous la limite de 30 envois par
  /// minute de l'API, et assez fréquent pour que la carte du client bouge.
  static const Duration _interval = Duration(seconds: 20);

  Timer? _timer;

  @override
  bool build() {
    ref.onDispose(_stopReporting);

    // Se déconnecter coupe l'envoi de position.
    ref.listen(currentUserProvider, (_, user) {
      if (user == null) {
        _stopReporting();
        state = false;
      }
    });

    return false;
  }

  /// Passe en ligne ou hors ligne. Lève [ApiException] si le serveur refuse.
  Future<void> setOnline(bool online) async {
    final position = online
        ? await ref.read(locationServiceProvider).current()
        : null;

    await ref.read(driverServiceProvider).setAvailable(
          available: online,
          latitude: position?.latitude,
          longitude: position?.longitude,
        );

    state = online;

    if (online) {
      _startReporting();
    } else {
      _stopReporting();
    }
  }

  /// Envoi périodique de la position.
  ///
  /// C'est ce qui fait vivre la carte de suivi du client : sans ces envois,
  /// il voit sa commande en livraison mais aucun livreur sur la carte.
  void _startReporting() {
    _timer?.cancel();
    _sendOnce();
    _timer = Timer.periodic(_interval, (_) => _sendOnce());
  }

  void _stopReporting() {
    _timer?.cancel();
    _timer = null;
  }

  Future<void> _sendOnce() async {
    if (!state) return;

    final position = await ref.read(locationServiceProvider).current();
    if (position == null) return;

    try {
      await ref
          .read(driverServiceProvider)
          .sendLocation(position.latitude, position.longitude);
    } on ApiException catch (error) {
      // Une position perdue n'est pas grave : la suivante repart dans 20 s.
      // On ne dérange pas le livreur, qui est en train de conduire.
      debugPrint('AStore : position non envoyée (${error.message})');
    }
  }
}

/// Courses proches à prendre. Vide quand le livreur est hors ligne.
final availableOrdersProvider = FutureProvider<List<Order>>((ref) async {
  final user = ref.watch(currentUserProvider);
  if (user == null || !user.isDriver) return const [];

  // Repasser en ligne recharge la liste.
  if (!ref.watch(driverOnlineProvider)) return const [];

  return ref.watch(driverServiceProvider).availableOrders();
});

/// Les livraisons du livreur, la plus récente d'abord.
final driverDeliveriesProvider = FutureProvider<List<Delivery>>((ref) async {
  final user = ref.watch(currentUserProvider);
  if (user == null || !user.isDriver) return const [];

  return ref.watch(driverServiceProvider).deliveries();
});

/// La course en cours, s'il y en a une. C'est l'écran par défaut du livreur
/// quand elle existe : on ne lui montre pas une liste alors qu'il a déjà
/// un colis à livrer.
final activeDeliveryProvider = Provider<Delivery?>((ref) {
  final deliveries = ref.watch(driverDeliveriesProvider).value ?? const [];
  for (final delivery in deliveries) {
    if (delivery.isActive) return delivery;
  }
  return null;
});

/// Trajet d'une course : vers la boutique, puis vers le client.
final deliveryRouteProvider =
    FutureProvider.family<DeliveryRoute, int>((ref, orderId) async {
  return ref.watch(driverServiceProvider).route(orderId);
});

/// Caution et espèces à reverser.
final driverMoneyProvider = FutureProvider<DriverMoney>((ref) async {
  return ref.watch(driverServiceProvider).money();
});
