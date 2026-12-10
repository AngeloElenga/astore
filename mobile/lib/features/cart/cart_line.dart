import '../../core/formats.dart';
import '../../models/json.dart';
import '../../models/product.dart';

/// Une ligne du panier.
///
/// Le panier garde une copie des informations utiles (prix, unité, seuil de
/// gros) pour s'afficher sans réseau. Les prix sont recalculés par l'API au
/// moment du devis : cette copie ne sert qu'à l'affichage.
class CartLine {
  const CartLine({
    required this.productId,
    required this.name,
    required this.unitPrice,
    required this.currency,
    required this.quantity,
    required this.vendorId,
    required this.vendorName,
    this.variantId,
    this.thumbnail,
    this.unit = 'piece',
    this.unitLabel = 'pièce',
    this.stock,
    this.minQty = 1,
    this.bulkPrice,
    this.bulkMinQty,
  });

  final int productId;
  final int? variantId;
  final String name;

  /// Prix unitaire hors remise de gros.
  final double unitPrice;

  final String currency;
  final int quantity;
  final int vendorId;
  final String vendorName;
  final String? thumbnail;
  final String unit;
  final String unitLabel;
  final int? stock;

  /// Quantité minimale imposée par la boutique.
  final int minQty;

  /// Prix de gros et seuil à partir duquel il s'applique.
  final double? bulkPrice;
  final int? bulkMinQty;

  /// Clé unique d'une ligne : un produit et sa variante.
  String get key => variantId == null ? 'p$productId' : 'p${productId}v$variantId';

  /// Prix réellement appliqué, remise de gros comprise.
  /// Même règle que `Product::priceFor()` côté API.
  double get appliedPrice {
    final price = bulkPrice;
    final threshold = bulkMinQty;
    if (price != null && threshold != null && quantity >= threshold) {
      return price;
    }
    return unitPrice;
  }

  double get total => appliedPrice * quantity;

  bool get hasBulkApplied => appliedPrice < unitPrice;

  /// « 3 caisses ».
  String get quantityLabel => ProductUnits.quantity(quantity, unit, unitLabel);

  /// « 28,00 $ / caisse ».
  String get priceLabel =>
      Formats.money(appliedPrice, currency) + ProductUnits.suffix(unit, unitLabel);

  CartLine copyWith({int? quantity}) {
    return CartLine(
      productId: productId,
      variantId: variantId,
      name: name,
      unitPrice: unitPrice,
      currency: currency,
      quantity: quantity ?? this.quantity,
      vendorId: vendorId,
      vendorName: vendorName,
      thumbnail: thumbnail,
      unit: unit,
      unitLabel: unitLabel,
      stock: stock,
      minQty: minQty,
      bulkPrice: bulkPrice,
      bulkMinQty: bulkMinQty,
    );
  }

  /// Construit une ligne à partir d'une fiche produit.
  ///
  /// Le prix de gros ne s'applique pas aux variantes : l'API calcule le prix
  /// sur la variante, pas sur le produit.
  factory CartLine.fromProduct(
    Product product, {
    required int quantity,
    int? variantId,
  }) {
    final isVariant = variantId != null;
    return CartLine(
      productId: product.id,
      variantId: variantId,
      name: product.name,
      unitPrice: product.finalPrice,
      currency: product.currency,
      quantity: quantity,
      vendorId: product.vendor?.id ?? 0,
      vendorName: product.vendor?.name ?? 'Boutique',
      thumbnail: product.thumbnail,
      unit: product.unit,
      unitLabel: product.unitLabel,
      stock: product.stock,
      minQty: product.minOrderQty,
      bulkPrice: isVariant ? null : product.bulk?.price,
      bulkMinQty: isVariant ? null : product.bulk?.minQty,
    );
  }

  Map<String, dynamic> toJson() => {
        'productId': productId,
        'variantId': variantId,
        'name': name,
        'unitPrice': unitPrice,
        'currency': currency,
        'quantity': quantity,
        'vendorId': vendorId,
        'vendorName': vendorName,
        'thumbnail': thumbnail,
        'unit': unit,
        'unitLabel': unitLabel,
        'stock': stock,
        'minQty': minQty,
        'bulkPrice': bulkPrice,
        'bulkMinQty': bulkMinQty,
      };

  factory CartLine.fromJson(Map<String, dynamic> json) {
    return CartLine(
      productId: Json.integerOr(json['productId'], 0),
      variantId: Json.integer(json['variantId']),
      name: Json.textOr(json['name'], 'Article'),
      unitPrice: Json.decimalOr(json['unitPrice'], 0),
      currency: Json.textOr(json['currency'], 'USD'),
      quantity: Json.integerOr(json['quantity'], 1),
      vendorId: Json.integerOr(json['vendorId'], 0),
      vendorName: Json.textOr(json['vendorName'], 'Boutique'),
      thumbnail: Json.text(json['thumbnail']),
      unit: Json.textOr(json['unit'], 'piece'),
      unitLabel: Json.textOr(json['unitLabel'], 'pièce'),
      stock: Json.integer(json['stock']),
      minQty: Json.integerOr(json['minQty'], 1),
      bulkPrice: Json.decimal(json['bulkPrice']),
      bulkMinQty: Json.integer(json['bulkMinQty']),
    );
  }

  /// Format attendu par `POST /checkouts`.
  Map<String, dynamic> toCheckoutItem() => {
        'product_id': productId,
        if (variantId != null) 'variant_id': variantId,
        'quantity': quantity,
      };
}
