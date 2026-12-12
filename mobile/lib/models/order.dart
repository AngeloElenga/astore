import '../core/formats.dart';
import 'geo_point.dart';
import 'json.dart';
import 'rating.dart';

/// Un article d'une commande.
class OrderItem {
  const OrderItem({
    required this.id,
    required this.name,
    required this.quantity,
    required this.unitPrice,
    required this.total,
    this.productId,
    this.variantId,
    this.variant,
    this.unit,
    this.unitLabel,
    this.thumbnail,
  });

  final int id;
  final String name;
  final int quantity;
  final double unitPrice;
  final double total;
  final int? productId;
  final int? variantId;
  final String? variant;
  final String? unit;
  final String? unitLabel;
  final String? thumbnail;

  /// « 3 caisses × 28,00 $ ».
  String lineLabel(String currency) {
    final qty = ProductUnits.quantity(quantity, unit, unitLabel);
    return '$qty × ${Formats.money(unitPrice, currency)}';
  }

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['name'], 'Article'),
      quantity: Json.integerOr(json['quantity'], 1),
      unitPrice: Json.decimalOr(json['unitPrice'], 0),
      total: Json.decimalOr(json['total'], 0),
      productId: Json.integer(json['productId']),
      variantId: Json.integer(json['variantId']),
      variant: Json.text(json['variant']),
      unit: Json.text(json['unit']),
      unitLabel: Json.text(json['unitLabel']),
      thumbnail: Json.text(json['thumbnail']),
    );
  }
}

/// Adresse figée sur la commande (elle ne bouge plus si le carnet change).
class OrderPlace {
  const OrderPlace({
    this.name,
    this.street,
    this.district,
    this.commune,
    this.city,
    this.instructions,
    this.location,
  });

  final String? name;
  final String? street;
  final String? district;
  final String? commune;
  final String? city;
  final String? instructions;
  final GeoPoint? location;

  bool get isEmpty =>
      street == null && commune == null && district == null && city == null;

  /// « 12 av. des Manguiers, Limete, Kinshasa ».
  String get line => [street, commune ?? district, city]
      .whereType<String>()
      .where((part) => part.isNotEmpty)
      .join(', ');

  factory OrderPlace.deliveryFromJson(Object? raw) {
    final json = Json.map(raw);
    return OrderPlace(
      street: Json.text(json['street']),
      district: Json.text(json['district']),
      commune: Json.text(json['commune']),
      city: Json.text(json['city']),
      location: GeoPoint.tryFromJson(json['location']),
    );
  }

  factory OrderPlace.pickupFromJson(Object? raw) {
    final json = Json.map(raw);
    return OrderPlace(
      name: Json.text(json['businessName']),
      street: Json.text(json['street']),
      district: Json.text(json['district']),
      city: Json.text(json['city']),
      instructions: Json.text(json['instructions']),
      location: GeoPoint.tryFromJson(json['location']),
    );
  }
}

/// Le livreur, tel que le client le voit.
class OrderDriver {
  const OrderDriver({
    required this.id,
    required this.name,
    this.phone,
    this.vehicleType,
    this.rating = const Rating(),
  });

  final int id;
  final String name;
  final String? phone;
  final String? vehicleType;
  final Rating rating;

  factory OrderDriver.fromJson(Map<String, dynamic> json) {
    return OrderDriver(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['name'], 'Livreur'),
      phone: Json.text(json['phone']),
      vehicleType: Json.text(json['vehicleType']),
      rating: Rating.fromJson(json['rating']),
    );
  }
}

/// Position du livreur pendant la course.
class DriverLocation {
  const DriverLocation({required this.point, this.updatedAt});

  final GeoPoint point;
  final DateTime? updatedAt;

  static DriverLocation? tryFromJson(Object? raw) {
    final json = Json.map(raw);
    final point = GeoPoint.tryFromJson(json);
    if (point == null) return null;
    return DriverLocation(
      point: point,
      updatedAt: Json.date(json['updatedAt']),
    );
  }

  /// « Position d'il y a 2 min ».
  String get freshness {
    final at = updatedAt;
    if (at == null) return '';
    return 'Position ${Formats.relative(at)}';
  }
}

/// La livraison attachée à une commande.
class Delivery {
  const Delivery({
    required this.id,
    required this.status,
    this.acceptedAt,
    this.startedAt,
    this.arrivedAt,
    this.completedAt,
    this.driver,
    this.currentLocation,
    this.order,
  });

  final int id;

  /// `acceptee`, `en_cours`, `arrivee`, `confirmee`, `retour`, `annulee`.
  final String status;

  final DateTime? acceptedAt;
  final DateTime? startedAt;
  final DateTime? arrivedAt;
  final DateTime? completedAt;
  final OrderDriver? driver;

  /// Position du livreur : envoyée seulement pendant la course.
  final DriverLocation? currentLocation;

  /// La commande transportée. Chargée côté livreur, où elle porte les
  /// adresses, les articles et le gain ; absente côté client, qui part
  /// déjà de la commande.
  final Order? order;

  bool get isActive =>
      status == 'acceptee' || status == 'en_cours' || status == 'arrivee';

  bool get hasArrived => status == 'arrivee';

  /// Le colis est pris : on ne peut plus se désister.
  bool get hasPickedUp => startedAt != null || hasArrived;

  /// Prochaine action du livreur, dans l'ordre de la course.
  String get nextStepLabel {
    if (!hasPickedUp) return 'Récupérer le colis';
    if (!hasArrived) return 'Je suis arrivé';
    return 'Confirmer la remise';
  }

  factory Delivery.fromJson(Map<String, dynamic> json) {
    final driverJson = Json.map(json['driver']);
    return Delivery(
      id: Json.integerOr(json['id'], 0),
      status: Json.textOr(json['status'], 'acceptee'),
      acceptedAt: Json.date(json['acceptedAt']),
      startedAt: Json.date(json['startedAt']),
      arrivedAt: Json.date(json['arrivedAt']),
      completedAt: Json.date(json['completedAt']),
      driver: driverJson.isEmpty ? null : OrderDriver.fromJson(driverJson),
      currentLocation: DriverLocation.tryFromJson(json['currentLocation']),
      order: Json.map(json['order']).isEmpty
          ? null
          : Order.fromJson(Json.map(json['order'])),
    );
  }
}

/// Une étape de l'historique d'une commande.
class OrderStatusEntry {
  const OrderStatusEntry({required this.status, this.note, this.at});

  final String status;
  final String? note;
  final DateTime? at;

  String get label => OrderStatusLabels.of(status);

  factory OrderStatusEntry.fromJson(Map<String, dynamic> json) {
    return OrderStatusEntry(
      status: Json.textOr(json['status'], ''),
      note: Json.text(json['note']),
      at: Json.date(json['at']),
    );
  }
}

/// État de la circulation sur le trajet.
class TrafficInfo {
  const TrafficInfo({required this.level});

  /// `green`, `yellow` ou `red`.
  final String level;

  String get label => switch (level) {
        'green' => 'Circulation fluide',
        'yellow' => 'Circulation ralentie',
        'red' => 'Embouteillages',
        _ => '',
      };

  static TrafficInfo? tryFromJson(Object? raw) {
    final json = Json.map(raw);
    final level = Json.text(json['level']);
    if (level == null) return null;
    return TrafficInfo(level: level);
  }
}

/// Bonus proposé ou acquis sur une course.
class DriverBonus {
  const DriverBonus({required this.amount, this.reason, this.fixed = false});

  final double amount;
  final String? reason;

  /// Acquis (la course est prise) plutôt que simplement proposé.
  final bool fixed;

  static DriverBonus? tryFromJson(Object? raw) {
    final json = Json.map(raw);
    final amount = Json.decimal(json['amount']);
    if (amount == null || amount <= 0) return null;
    return DriverBonus(
      amount: amount,
      reason: Json.text(json['reason']),
      fixed: Json.boolean(json['fixed']),
    );
  }
}

/// Commande (`GET /orders`, `GET /orders/{id}`).
class Order {
  const Order({
    required this.id,
    required this.orderNumber,
    required this.status,
    required this.paymentStatus,
    required this.currency,
    required this.total,
    this.checkoutId,
    this.fulfillment = 'driver',
    this.subtotal = 0,
    this.deliveryFee = 0,
    this.serviceFee = 0,
    this.discountAmount = 0,
    this.paymentCurrency,
    this.chargeAmount,
    this.items = const [],
    this.deliveryAddress,
    this.pickup,
    this.delivery,
    this.driver,
    this.vendorName,
    this.vendorId,
    this.distanceKm,
    this.statusHistory = const [],
    this.traffic,
    this.deliveryCode,
    this.driverEarning,
    this.bonus,
    this.lockedReason,
    this.pickupDistanceKm,
    this.estimatedDelivery,
    this.createdAt,
    this.updatedAt,
  });

  final int id;

  /// « CMD-261126-AB12C », le numéro montré à la personne.
  final String orderNumber;

  /// `en_attente` … `livree`, `annulee`.
  final String status;

  /// `unpaid`, `paid`, `cash_due`, `refunded`.
  final String paymentStatus;

  final String currency;
  final double total;
  final String? checkoutId;

  /// `driver` (livreur AStore), `pickup` (retrait) ou `vendor` (la boutique livre).
  final String fulfillment;

  final double subtotal;
  final double deliveryFee;
  final double serviceFee;
  final double discountAmount;

  /// Devise réellement débitée (mobile money en francs).
  final String? paymentCurrency;
  final double? chargeAmount;

  final List<OrderItem> items;
  final OrderPlace? deliveryAddress;
  final OrderPlace? pickup;
  final Delivery? delivery;
  final OrderDriver? driver;
  final String? vendorName;
  final int? vendorId;
  final double? distanceKm;
  final List<OrderStatusEntry> statusHistory;
  final TrafficInfo? traffic;

  /// Code à donner au livreur : visible du client seulement.
  final String? deliveryCode;

  /// Ce que la course rapporte au livreur, bonus non compris.
  /// Envoyé aux livreurs et à l'admin seulement.
  final double? driverEarning;

  /// Bonus proposé sur la course, ou acquis une fois prise.
  final DriverBonus? bonus;

  /// Pourquoi la course n'est pas prenable : véhicule inadapté,
  /// trop d'espèces détenues, commande de grande valeur…
  final String? lockedReason;

  /// Distance du livreur jusqu'à la boutique.
  final double? pickupDistanceKm;

  final DateTime? estimatedDelivery;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  String get statusLabel => OrderStatusLabels.of(status);
  String get paymentLabel => OrderStatusLabels.paymentOf(paymentStatus);
  double get progress => OrderStatusLabels.progress(status);

  bool get isDelivered => status == 'livree';
  bool get isCancelled => status == 'annulee';
  bool get isPickup => fulfillment == 'pickup';
  bool get isPaid => paymentStatus == 'paid';
  bool get isCashOnDelivery => paymentStatus == 'cash_due';

  /// La commande peut encore être annulée par le client.
  bool get canCancel => status == 'en_attente';

  /// Le suivi sur carte a un sens : la course est en route.
  bool get isTrackable =>
      !isPickup &&
      (status == 'en_livraison' || status == 'prete') &&
      !isCancelled;

  /// La course ne peut pas être prise, et [lockedReason] dit pourquoi.
  bool get isLocked => lockedReason != null;

  /// Gain total de la course, bonus compris.
  double get driverTotal => (driverEarning ?? 0) + (bonus?.amount ?? 0);

  /// Position actuelle du livreur, si l'API la donne.
  DriverLocation? get driverLocation => delivery?.currentLocation;

  /// Le livreur, qu'il vienne de la commande ou de la livraison.
  OrderDriver? get assignedDriver => driver ?? delivery?.driver;

  /// Montant à payer en espèces au livreur ; null si déjà payé.
  ({double amount, String currency})? get cashToCollect {
    if (paymentStatus != 'cash_due') return null;
    return (
      amount: chargeAmount ?? total,
      currency: paymentCurrency ?? currency,
    );
  }

  /// Total dans la devise réellement débitée.
  String get totalLabel => chargeAmount != null && paymentCurrency != null
      ? Formats.money(chargeAmount, paymentCurrency)
      : Formats.money(total, currency);

  factory Order.fromJson(Map<String, dynamic> json) {
    final vendorJson = Json.map(json['vendor']);
    final driverJson = Json.map(json['driver']);
    final deliveryJson = Json.map(json['delivery']);
    final addressJson = Json.map(json['deliveryAddress']);
    final pickupJson = Json.map(json['pickup']);

    return Order(
      id: Json.integerOr(json['id'], 0),
      orderNumber: Json.textOr(json['orderNumber'], ''),
      status: Json.textOr(json['status'], 'en_attente'),
      paymentStatus: Json.textOr(json['paymentStatus'], 'unpaid'),
      currency: Json.textOr(json['currency'], 'USD'),
      total: Json.decimalOr(json['total'], 0),
      checkoutId: Json.text(json['checkoutId']),
      fulfillment: Json.textOr(json['fulfillment'], 'driver'),
      subtotal: Json.decimalOr(json['subtotal'], 0),
      deliveryFee: Json.decimalOr(json['deliveryFee'], 0),
      serviceFee: Json.decimalOr(json['serviceFee'], 0),
      discountAmount: Json.decimalOr(json['discountAmount'], 0),
      paymentCurrency: Json.text(json['paymentCurrency']),
      chargeAmount: Json.decimal(json['chargeAmount']),
      items: Json.objects(json['items'], OrderItem.fromJson),
      deliveryAddress: addressJson.isEmpty
          ? null
          : OrderPlace.deliveryFromJson(addressJson),
      pickup: pickupJson.isEmpty ? null : OrderPlace.pickupFromJson(pickupJson),
      delivery: deliveryJson.isEmpty ? null : Delivery.fromJson(deliveryJson),
      driver: driverJson.isEmpty ? null : OrderDriver.fromJson(driverJson),
      vendorName: Json.text(vendorJson['name']),
      vendorId: Json.integer(vendorJson['id']),
      distanceKm: Json.decimal(json['distanceKm']),
      statusHistory:
          Json.objects(json['statusHistory'], OrderStatusEntry.fromJson),
      traffic: TrafficInfo.tryFromJson(json['traffic']),
      deliveryCode: Json.text(json['deliveryCode']),
      driverEarning: Json.decimal(json['driverEarning']),
      bonus: DriverBonus.tryFromJson(json['bonus']),
      lockedReason: Json.text(json['lockedReason']),
      pickupDistanceKm: Json.decimal(json['pickupDistanceKm']),
      estimatedDelivery: Json.date(json['estimatedDelivery']),
      createdAt: Json.date(json['createdAt']),
      updatedAt: Json.date(json['updatedAt']),
    );
  }
}
