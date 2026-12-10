import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/config.dart';
import '../../core/formats.dart';
import '../../models/product.dart';
import 'cart_line.dart';

/// Ce que le panier répond quand on ajoute un article.
sealed class CartResult {
  const CartResult();
}

/// Article ajouté ou quantité changée.
class CartAdded extends CartResult {
  const CartAdded(this.line);
  final CartLine line;
}

/// La ligne est partie du panier (quantité descendue sous le minimum).
class CartRemoved extends CartResult {
  const CartRemoved();
}

/// Refus, avec la raison à montrer à la personne.
class CartRefused extends CartResult {
  const CartRefused(this.reason);
  final String reason;
}

/// Panier gardé sur le téléphone.
///
/// Les prix affichés viennent de cette copie locale ; les montants qui
/// engagent (frais, total à payer) viennent toujours du devis de l'API.
final cartProvider = NotifierProvider<CartController, List<CartLine>>(
  CartController.new,
);

class CartController extends Notifier<List<CartLine>> {
  static const String _storageKey = 'astore_cart';

  @override
  List<CartLine> build() {
    // Le panier est relu du disque juste après le démarrage.
    _restore();
    return const [];
  }

  Future<void> _restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_storageKey);
      if (raw == null || raw.isEmpty) return;

      final decoded = jsonDecode(raw);
      if (decoded is! List) return;

      state = decoded
          .whereType<Map>()
          .map((item) => CartLine.fromJson(item.cast<String, dynamic>()))
          .where((line) => line.productId > 0)
          .toList();
    } on Object catch (error) {
      // Panier illisible (format changé, disque plein) : on repart vide
      // plutôt que de bloquer l'application au démarrage.
      debugPrint('AStore : panier illisible ($error)');
    }
  }

  Future<void> _persist() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = jsonEncode(state.map((line) => line.toJson()).toList());
      await prefs.setString(_storageKey, raw);
    } on Object {
      // Le panier reste utilisable pendant la session même sans écriture.
    }
  }

  /// Ajoute un produit, ou augmente la quantité s'il est déjà au panier.
  ///
  /// La quantité minimale de la boutique et le stock sont contrôlés ici,
  /// pour expliquer le refus tout de suite sans aller-retour réseau.
  /// L'API revérifie tout au moment du devis.
  CartResult add(Product product, {int quantity = 1, int? variantId}) {
    if (!product.isActive) {
      return const CartRefused("Ce produit n'est plus en vente.");
    }
    if (!product.inSeason) {
      final back = product.backInSeasonLabel ?? 'Ce produit est hors saison.';
      return CartRefused(back);
    }
    if (!product.inStock) {
      return const CartRefused('Ce produit est en rupture de stock.');
    }

    final line = CartLine.fromProduct(
      product,
      quantity: quantity,
      variantId: variantId,
    );

    final existing = state.where((item) => item.key == line.key).firstOrNull;
    final current = existing?.quantity ?? 0;

    // La quantité minimale ne s'applique qu'au premier ajout : une fois la
    // ligne au panier, la personne peut augmenter d'une unité à la fois.
    var wanted = current + quantity;
    if (current == 0 && wanted < product.minOrderQty) {
      wanted = product.minOrderQty;
    }

    if (wanted > product.stock) {
      final available = ProductUnits.quantity(
        product.stock,
        product.unit,
        product.unitLabel,
      );
      return CartRefused('Il ne reste que $available en stock.');
    }
    if (wanted > AppConfig.maxQuantity) {
      return CartRefused(
        'La quantité maximale par article est de ${AppConfig.maxQuantity}.',
      );
    }

    final updated = existing == null
        ? [...state, line.copyWith(quantity: wanted)]
        : state
            .map((item) =>
                item.key == line.key ? item.copyWith(quantity: wanted) : item)
            .toList();

    state = updated;
    _persist();
    return CartAdded(line.copyWith(quantity: wanted));
  }

  /// Change la quantité d'une ligne. En dessous du minimum, la ligne part.
  CartResult setQuantity(String key, int quantity) {
    final line = state.where((item) => item.key == key).firstOrNull;
    if (line == null) return const CartRefused('Cet article a déjà été retiré.');

    if (quantity < line.minQty) {
      remove(key);
      return const CartRemoved();
    }

    final stock = line.stock;
    if (stock != null && quantity > stock) {
      final available =
          ProductUnits.quantity(stock, line.unit, line.unitLabel);
      return CartRefused('Il ne reste que $available en stock.');
    }
    if (quantity > AppConfig.maxQuantity) {
      return CartRefused(
        'La quantité maximale par article est de ${AppConfig.maxQuantity}.',
      );
    }

    state = state
        .map((item) => item.key == key ? item.copyWith(quantity: quantity) : item)
        .toList();
    _persist();
    return CartAdded(state.firstWhere((item) => item.key == key));
  }

  void increment(String key) {
    final line = state.where((item) => item.key == key).firstOrNull;
    if (line == null) return;
    setQuantity(key, line.quantity + 1);
  }

  void decrement(String key) {
    final line = state.where((item) => item.key == key).firstOrNull;
    if (line == null) return;
    setQuantity(key, line.quantity - 1);
  }

  void remove(String key) {
    state = state.where((item) => item.key != key).toList();
    _persist();
  }

  void clear() {
    state = const [];
    _persist();
  }

  /// Quantité déjà au panier pour un produit donné.
  int quantityOf(int productId, {int? variantId}) {
    final key = variantId == null ? 'p$productId' : 'p${productId}v$variantId';
    return state.where((item) => item.key == key).firstOrNull?.quantity ?? 0;
  }
}

/// Nombre d'articles, pour la pastille de l'onglet Panier.
final cartCountProvider = Provider<int>((ref) {
  return ref.watch(cartProvider).fold<int>(0, (sum, line) => sum + line.quantity);
});

/// Totaux par devise : l'API n'additionne jamais des dollars et des francs.
final cartTotalsProvider = Provider<Map<String, double>>((ref) {
  final totals = <String, double>{};
  for (final line in ref.watch(cartProvider)) {
    totals[line.currency] = (totals[line.currency] ?? 0) + line.total;
  }
  return totals;
});

/// Lignes groupées par boutique : une commande sera créée par boutique.
final cartByVendorProvider = Provider<Map<int, List<CartLine>>>((ref) {
  final groups = <int, List<CartLine>>{};
  for (final line in ref.watch(cartProvider)) {
    groups.putIfAbsent(line.vendorId, () => []).add(line);
  }
  return groups;
});
