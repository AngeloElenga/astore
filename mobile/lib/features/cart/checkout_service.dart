import '../../models/address.dart';
import '../../models/checkout.dart';
import '../../models/json.dart';
import '../../services/api_client.dart';
import 'cart_line.dart';

/// Modes de remise proposés par une boutique (`GET /checkouts/options`).
class VendorFulfillment {
  const VendorFulfillment({
    required this.vendorId,
    required this.name,
    this.modes = const ['driver'],
    this.vendorFee,
    this.cashPickup = false,
  });

  final int vendorId;
  final String name;

  /// `driver` (livreur AStore), `pickup` (retrait), `vendor` (la boutique livre).
  final List<String> modes;

  /// Frais de livraison propres à la boutique, quand elle livre elle-même.
  final double? vendorFee;

  /// La boutique accepte les espèces au retrait.
  final bool cashPickup;

  static String label(String mode) => switch (mode) {
        'driver' => 'Livreur AStore',
        'pickup' => 'Retrait en boutique',
        'vendor' => 'La boutique livre',
        _ => mode,
      };

  static String description(String mode) => switch (mode) {
        'driver' => 'Un livreur vient chercher la commande et vous l\'apporte.',
        'pickup' => 'Vous passez prendre la commande à la boutique.',
        'vendor' => 'La boutique assure elle-même la livraison.',
        _ => '',
      };

  factory VendorFulfillment.fromJson(Map<String, dynamic> json) {
    final modes = Json.strings(json['modes']);
    return VendorFulfillment(
      vendorId: Json.integerOr(json['vendorId'], 0),
      name: Json.textOr(json['name'], 'Boutique'),
      modes: modes.isEmpty ? const ['driver'] : modes,
      vendorFee: Json.decimal(json['vendorFee']),
      cashPickup: Json.boolean(json['cashPickup']),
    );
  }
}

/// Appels du carnet d'adresses et de la commande.
class CheckoutService {
  const CheckoutService(this._api);

  final ApiClient _api;

  Future<List<Address>> addresses() async {
    final json = await _api.get<dynamic>('/addresses');
    if (json is List) return Json.objects(json, Address.fromJson);
    return Json.objects(Json.map(json)['data'], Address.fromJson);
  }

  Future<Address> createAddress({
    required String street,
    required String city,
    required double latitude,
    required double longitude,
    String? label,
    String? commune,
    String? district,
    bool isDefault = false,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/addresses',
      body: {
        'street': street.trim(),
        'city': city.trim(),
        'latitude': latitude,
        'longitude': longitude,
        if (label != null && label.trim().isNotEmpty) 'label': label.trim(),
        if (commune != null && commune.trim().isNotEmpty)
          'commune': commune.trim(),
        if (district != null && district.trim().isNotEmpty)
          'district': district.trim(),
        'is_default': isDefault,
      },
    );
    // Selon les versions, l'adresse arrive seule ou sous `data`.
    final data = Json.map(json['data']);
    return Address.fromJson(data.isEmpty ? json : data);
  }

  Future<void> deleteAddress(int id) async {
    await _api.delete<dynamic>('/addresses/$id');
  }

  /// Communes de la ville, pour le formulaire d'adresse.
  Future<List<String>> communes({String? city}) async {
    final json = await _api.get<dynamic>('/communes', query: {'city': city});
    final list = json is List ? json : Json.list(Json.map(json)['data']);
    return list
        .map((item) => item is Map ? Json.text(item['name']) : Json.text(item))
        .whereType<String>()
        .toList();
  }

  /// Modes de remise proposés par les boutiques du panier.
  Future<List<VendorFulfillment>> fulfillmentOptions(List<int> vendorIds) async {
    if (vendorIds.isEmpty) return const [];
    final json = await _api.get<dynamic>(
      '/checkouts/options',
      query: {'vendors': vendorIds},
    );
    final data = json is List ? json : Json.list(Json.map(json)['data']);
    return Json.objects(data, VendorFulfillment.fromJson);
  }

  /// Devis : montre les frais réels avant de confirmer. Rien n'est engagé.
  Future<Checkout> quote({
    required List<CartLine> lines,
    int? addressId,
    Map<int, String> fulfillment = const {},
    required String paymentMethod,
    required String paymentCurrency,
    String? promoCode,
    bool groupedDelivery = false,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/checkouts/quote',
      body: _body(
        lines: lines,
        addressId: addressId,
        fulfillment: fulfillment,
        paymentMethod: paymentMethod,
        paymentCurrency: paymentCurrency,
        promoCode: promoCode,
        groupedDelivery: groupedDelivery,
      ),
    );
    return Checkout.fromJson(json);
  }

  /// Crée la commande et lance le paiement.
  Future<Checkout> create({
    required List<CartLine> lines,
    int? addressId,
    Map<int, String> fulfillment = const {},
    required String paymentMethod,
    required String paymentCurrency,
    String? operator,
    String? phone,
    String? promoCode,
    bool groupedDelivery = false,
    String? notes,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/checkouts',
      body: {
        ..._body(
          lines: lines,
          addressId: addressId,
          fulfillment: fulfillment,
          paymentMethod: paymentMethod,
          paymentCurrency: paymentCurrency,
          promoCode: promoCode,
          groupedDelivery: groupedDelivery,
        ),
        'operator': ?operator,
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    );
    return Checkout.fromJson(json);
  }

  /// Suit l'avancement du paiement mobile money.
  Future<Checkout> status(String checkoutId) async {
    final json = await _api.get<Map<String, dynamic>>('/checkouts/$checkoutId');
    return Checkout.fromJson(json);
  }

  /// Relance le paiement quand le premier essai a échoué.
  Future<Checkout> retryPayment({
    required String checkoutId,
    required String operator,
    required String phone,
  }) async {
    final json = await _api.post<Map<String, dynamic>>(
      '/checkouts/$checkoutId/payments',
      body: {'operator': operator, 'phone': phone.trim()},
    );
    return Checkout.fromJson(json);
  }

  /// Taux du jour, pour afficher l'équivalent en francs.
  Future<double?> exchangeRate() async {
    try {
      final json = await _api.get<Map<String, dynamic>>('/exchange-rate');
      return Json.decimal(json['usdToCdf']);
    } on Object {
      return null;
    }
  }

  Map<String, dynamic> _body({
    required List<CartLine> lines,
    int? addressId,
    required Map<int, String> fulfillment,
    required String paymentMethod,
    required String paymentCurrency,
    String? promoCode,
    required bool groupedDelivery,
  }) {
    return {
      'items': lines.map((line) => line.toCheckoutItem()).toList(),
      'address_id': ?addressId,
      if (fulfillment.isNotEmpty)
        'fulfillment': {
          for (final entry in fulfillment.entries) '${entry.key}': entry.value,
        },
      'payment_method': paymentMethod,
      'payment_currency': paymentCurrency,
      if (promoCode != null && promoCode.trim().isNotEmpty)
        'promo_code': promoCode.trim(),
      if (groupedDelivery) 'grouped_delivery': true,
    };
  }
}
