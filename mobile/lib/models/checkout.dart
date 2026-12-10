import 'json.dart';
import 'order.dart';

/// État du paiement attaché à un panier.
class PaymentState {
  const PaymentState({
    required this.id,
    required this.status,
    this.operator,
    this.failureReason,
  });

  final String id;

  /// `pending`, `succeeded`, `failed`, `expired`, `review`, `refunded`.
  final String status;

  final String? operator;
  final String? failureReason;

  bool get isPending => status == 'pending' || status == 'review';
  bool get isSucceeded => status == 'succeeded';
  bool get isFailed => status == 'failed' || status == 'expired';

  String get label => switch (status) {
        'pending' => 'Paiement en cours',
        'review' => 'Paiement en vérification',
        'succeeded' => 'Paiement reçu',
        'failed' => 'Paiement refusé',
        'expired' => 'Paiement expiré',
        'refunded' => 'Paiement remboursé',
        _ => status,
      };

  static PaymentState? tryFromJson(Object? raw) {
    final json = Json.map(raw);
    final id = Json.text(json['id']);
    if (id == null) return null;
    return PaymentState(
      id: id,
      status: Json.textOr(json['status'], 'pending'),
      operator: Json.text(json['operator']),
      failureReason: Json.text(json['failureReason']),
    );
  }
}

/// Panier à payer (`POST /checkouts/quote`, `POST /checkouts`).
///
/// Le devis renvoie le même objet sans `id` ni `payment` : il sert à montrer
/// les frais avant que la personne ne confirme.
class Checkout {
  const Checkout({
    this.id,
    this.status,
    this.paymentMethod,
    this.paymentCurrency,
    this.exchangeRate,
    this.subtotal = 0,
    this.deliveryFee = 0,
    this.clientFee = 0,
    this.discount = 0,
    this.passDiscount = 0,
    this.total = 0,
    this.expiresAt,
    this.paidAt,
    this.payment,
    this.orders = const [],
  });

  final String? id;

  /// `pending_payment`, `paid`, `cash_due`, `expired`.
  final String? status;

  final String? paymentMethod;

  /// Devise réellement débitée : `USD` ou `CDF`.
  final String? paymentCurrency;

  /// Taux appliqué quand le paiement se fait en francs.
  final double? exchangeRate;

  final double subtotal;
  final double deliveryFee;

  /// Frais de service payés par le client (3 %).
  final double clientFee;

  final double discount;
  final double passDiscount;
  final double total;

  final DateTime? expiresAt;
  final DateTime? paidAt;
  final PaymentState? payment;

  /// Un panier peut créer plusieurs commandes : une par boutique et par devise.
  final List<Order> orders;

  /// Devise dans laquelle les montants ci-dessus sont exprimés.
  String get currency => paymentCurrency ?? 'USD';

  bool get isPaid => status == 'paid';
  bool get isAwaitingPayment => status == 'pending_payment';
  bool get isCashDue => status == 'cash_due';
  bool get isExpired => status == 'expired';

  /// Le devis n'a pas d'identifiant : rien n'est encore engagé.
  bool get isQuote => id == null;

  factory Checkout.fromJson(Map<String, dynamic> json) {
    return Checkout(
      id: Json.text(json['id']),
      status: Json.text(json['status']),
      paymentMethod: Json.text(json['paymentMethod']),
      paymentCurrency: Json.text(json['paymentCurrency']),
      exchangeRate: Json.decimal(json['exchangeRate']),
      subtotal: Json.decimalOr(json['subtotal'], 0),
      deliveryFee: Json.decimalOr(json['deliveryFee'], 0),
      clientFee: Json.decimalOr(json['clientFee'], 0),
      discount: Json.decimalOr(json['discount'], 0),
      passDiscount: Json.decimalOr(json['passDiscount'], 0),
      total: Json.decimalOr(json['total'], 0),
      expiresAt: Json.date(json['expiresAt']),
      paidAt: Json.date(json['paidAt']),
      payment: PaymentState.tryFromJson(json['payment']),
      orders: Json.objects(json['orders'], Order.fromJson),
    );
  }
}
