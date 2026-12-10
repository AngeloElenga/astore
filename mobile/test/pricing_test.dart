import 'package:astore_mobile/core/formats.dart';
import 'package:astore_mobile/features/cart/cart_line.dart';
import 'package:astore_mobile/models/product.dart';
import 'package:flutter_test/flutter_test.dart';

/// Ces tests vérifient que l'application applique les mêmes règles que
/// l'API (`Product::priceFor()`, `inSeason()`), pour qu'un prix affiché
/// ne diffère jamais du prix facturé.
void main() {
  Product build({
    double price = 30,
    int stock = 500,
    String unit = 'bag',
    String unitLabel = 'Sac',
    int minOrderQty = 1,
    BulkPrice? bulk,
    List<int> seasonMonths = const [],
    bool inSeason = true,
  }) {
    return Product(
      id: 1,
      name: 'Sac de riz 25 kg',
      price: price,
      finalPrice: price,
      currency: 'USD',
      stock: stock,
      unit: unit,
      unitLabel: unitLabel,
      minOrderQty: minOrderQty,
      bulk: bulk,
      seasonMonths: seasonMonths,
      inSeason: inSeason,
      vendor: const ProductVendor(id: 3, name: 'Boutique Démo'),
    );
  }

  group('prix de gros', () {
    test('le prix normal s\'applique sous le seuil', () {
      final product = build(
        price: 30,
        bulk: const BulkPrice(price: 28, minQty: 20),
      );

      expect(product.unitPriceFor(19), 30);
      expect(product.totalFor(19), 570);
    });

    test('le prix de gros s\'applique dès le seuil atteint', () {
      final product = build(
        price: 30,
        bulk: const BulkPrice(price: 28, minQty: 20),
      );

      expect(product.unitPriceFor(20), 28);
      expect(product.totalFor(20), 560);
      expect(product.unitPriceFor(120), 28);
    });

    test('sans prix de gros, le prix ne change jamais', () {
      final product = build(price: 30);

      expect(product.unitPriceFor(1), 30);
      expect(product.unitPriceFor(1000), 30);
    });

    test('la ligne de panier applique la même règle', () {
      final product = build(
        price: 30,
        bulk: const BulkPrice(price: 28, minQty: 20),
      );

      final under = CartLine.fromProduct(product, quantity: 19);
      final over = CartLine.fromProduct(product, quantity: 20);

      expect(under.appliedPrice, 30);
      expect(under.hasBulkApplied, isFalse);
      expect(over.appliedPrice, 28);
      expect(over.hasBulkApplied, isTrue);
      expect(over.total, 560);
    });

    test('le prix de gros ne s\'applique pas à une variante', () {
      // L'API calcule le prix sur la variante, pas sur le produit :
      // le panier ne doit donc pas promettre un prix de gros.
      final product = build(
        price: 30,
        bulk: const BulkPrice(price: 28, minQty: 20),
      );

      final line = CartLine.fromProduct(product, quantity: 50, variantId: 7);

      expect(line.appliedPrice, 30);
    });
  });

  group('saison', () {
    test('un produit de saison n\'affiche aucun retour', () {
      final product = build(seasonMonths: const [3, 4, 5], inSeason: true);

      expect(product.backInSeasonLabel, isNull);
    });

    test('hors saison, on annonce le prochain mois', () {
      final product = build(seasonMonths: const [3, 4, 5], inSeason: false);

      expect(product.backInSeasonLabel, isNotNull);
      expect(product.backInSeasonLabel, contains('De retour en'));
    });

    test('le prochain mois de saison est celui qui suit le mois courant', () {
      final janvier = DateTime(2026, 1, 15);

      expect(Months.nextSeasonMonth(const [3, 4, 5], janvier), 'Mars');
      expect(Months.nextSeasonMonth(const [6], janvier), 'Juin');
    });

    test('en fin de saison, on repart au premier mois de l\'année suivante', () {
      final decembre = DateTime(2026, 12, 10);

      expect(Months.nextSeasonMonth(const [3, 4, 5], decembre), 'Mars');
    });

    test('douze mois de saison veut dire toute l\'année', () {
      final tous = List.generate(12, (index) => index + 1);

      expect(Months.seasonList(tous), isEmpty);
      expect(Months.seasonList(const []), isEmpty);
      expect(Months.seasonList(null), isEmpty);
    });

    test('les mois de saison sortent en français', () {
      expect(Months.seasonList(const [3, 4, 5]), ['Mars', 'Avril', 'Mai']);
      expect(Months.seasonText(const [3, 4]), 'mars, avril');
    });
  });

  group('unités de vente', () {
    test('le suffixe est vide pour une pièce', () {
      expect(ProductUnits.suffix('piece'), '');
      expect(ProductUnits.suffix(null), '');
    });

    test('le suffixe reprend le libellé de l\'API', () {
      expect(ProductUnits.suffix('crate', 'Caisse'), ' / caisse');
      expect(ProductUnits.suffix('bag', 'Sac'), ' / sac');
    });

    test('le pluriel suit la quantité', () {
      expect(ProductUnits.quantity(1, 'bag', 'Sac'), '1 sac');
      expect(ProductUnits.quantity(3, 'bag', 'Sac'), '3 sacs');
      expect(ProductUnits.quantity(1, 'piece', 'Pièce'), '1 pièce');
      expect(ProductUnits.quantity(4, 'piece', 'Pièce'), '4 pièces');
    });

    test('le kilo et le gramme ne prennent pas de pluriel', () {
      expect(ProductUnits.quantity(25, 'kg', 'Kilo'), '25 kilo');
      expect(ProductUnits.quantity(500, 'g', 'Gramme'), '500 gramme');
    });

    test('le prix affiché porte son unité', () {
      final product = build(price: 30, unit: 'bag', unitLabel: 'Sac');

      expect(product.priceLabel, '30,00 \$ / sac');
    });
  });

  group('quantité minimale', () {
    test('la fiche produit démarre à la quantité minimale', () {
      final product = build(minOrderQty: 10);

      expect(product.minOrderQty, 10);
      expect(
        CartLine.fromProduct(product, quantity: 10).quantity,
        10,
      );
    });
  });
}
