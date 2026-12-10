import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/address.dart';
import '../../services/providers.dart';
import 'checkout_service.dart';

final checkoutServiceProvider = Provider<CheckoutService>((ref) {
  return CheckoutService(ref.watch(apiClientProvider));
});

/// Carnet d'adresses du compte.
final addressesProvider = FutureProvider<List<Address>>((ref) async {
  return ref.watch(checkoutServiceProvider).addresses();
});

/// Communes de Kinshasa, pour le formulaire d'adresse.
final communesProvider = FutureProvider<List<String>>((ref) async {
  return ref.watch(checkoutServiceProvider).communes();
});

/// Taux du jour, pour montrer l'équivalent en francs.
final exchangeRateProvider = FutureProvider<double?>((ref) async {
  return ref.watch(checkoutServiceProvider).exchangeRate();
});
