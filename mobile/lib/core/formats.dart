import 'package:intl/intl.dart';

/// Mises en forme identiques à celles du site (lib/format.ts, lib/labels.ts),
/// pour qu'un prix ou une date s'écrive pareil sur le site et dans l'application.
class Formats {
  const Formats._();

  static final NumberFormat _usd = NumberFormat('#,##0.00', 'fr_FR');
  static final NumberFormat _cdf = NumberFormat('#,##0', 'fr_FR');
  static final NumberFormat _distance = NumberFormat('#,##0.#', 'fr_FR');
  static final DateFormat _dateTime = DateFormat('d MMM y à HH:mm', 'fr_FR');
  static final DateFormat _date = DateFormat('d MMMM y', 'fr_FR');
  static final DateFormat _shortDate = DateFormat('dd/MM', 'fr_FR');
  static final DateFormat _time = DateFormat('HH:mm', 'fr_FR');

  /// « 35,00 $ » ou « 98 000 FC ». Les francs n'ont pas de centimes.
  static String money(num? amount, String? currency) {
    final value = (amount ?? 0).toDouble();
    final safe = value.isFinite ? value : 0.0;
    if (currency == 'CDF') {
      return '${_cdf.format(safe.round())} FC';
    }
    return '${_usd.format(safe)} \$';
  }

  static String dateTime(DateTime? value) =>
      value == null ? '' : _dateTime.format(value.toLocal());

  static String date(DateTime? value) =>
      value == null ? '' : _date.format(value.toLocal());

  /// « 28/11 », pour une date de récolte à côté d'un prix.
  static String shortDate(DateTime? value) =>
      value == null ? '' : _shortDate.format(value.toLocal());

  static String time(DateTime? value) =>
      value == null ? '' : _time.format(value.toLocal());

  /// « il y a 5 min », « il y a 2 h », « hier ».
  static String relative(DateTime? value) {
    if (value == null) return '';
    final diff = DateTime.now().difference(value.toLocal());
    if (diff.inMinutes < 1) return 'à l\'instant';
    if (diff.inMinutes < 60) return 'il y a ${diff.inMinutes} min';
    if (diff.inHours < 24) return 'il y a ${diff.inHours} h';
    if (diff.inDays == 1) return 'hier';
    if (diff.inDays < 7) return 'il y a ${diff.inDays} jours';
    return date(value);
  }

  /// « 9,1 km » ou « 450 m ».
  static String distance(num? km) {
    if (km == null) return '';
    final value = km.toDouble();
    if (value < 1) return '${(value * 1000).round()} m';
    return '${_distance.format(value)} km';
  }
}

/// Unités de vente : mêmes valeurs que App\Enums\ProductUnit côté API.
class ProductUnits {
  const ProductUnits._();

  static const Map<String, String> labels = {
    'piece': 'Pièce',
    'kg': 'Kilo',
    'g': 'Gramme',
    'litre': 'Litre',
    'bunch': 'Botte',
    'crate': 'Caisse',
    'bag': 'Sac',
    'pack': 'Lot',
  };

  /// « / caisse » après un prix ; rien pour une pièce.
  static String suffix(String? unit, [String? label]) {
    if (unit == null || unit.isEmpty || unit == 'piece') return '';
    final name = label ?? labels[unit] ?? unit;
    return ' / ${name.toLowerCase()}';
  }

  /// « 3 caisses », pour une quantité dans le panier.
  static String quantity(int quantity, String? unit, [String? label]) {
    if (unit == null || unit.isEmpty || unit == 'piece') {
      return quantity > 1 ? '$quantity pièces' : '$quantity pièce';
    }
    final name = (label ?? labels[unit] ?? unit).toLowerCase();
    // Le kilo, le gramme et le litre se disent « 3 kg », sans accord.
    if (unit == 'kg' || unit == 'g') return '$quantity $name';
    return quantity > 1 ? '$quantity ${name}s' : '$quantity $name';
  }
}

class Months {
  const Months._();

  static const List<String> long = [
    'Janvier',
    'Février',
    'Mars',
    'Avril',
    'Mai',
    'Juin',
    'Juillet',
    'Août',
    'Septembre',
    'Octobre',
    'Novembre',
    'Décembre',
  ];

  static const List<String> short = [
    'Janv.',
    'Févr.',
    'Mars',
    'Avr.',
    'Mai',
    'Juin',
    'Juil.',
    'Août',
    'Sept.',
    'Oct.',
    'Nov.',
    'Déc.',
  ];

  /// Mois de saison à afficher ; vide quand le produit se vend toute l'année.
  static List<String> seasonList(List<int>? months) {
    if (months == null || months.isEmpty || months.length == 12) {
      return const [];
    }
    return months
        .where((m) => m >= 1 && m <= 12)
        .map((m) => long[m - 1])
        .toList();
  }

  /// « mars, avril, mai ».
  static String seasonText(List<int>? months) =>
      seasonList(months).map((m) => m.toLowerCase()).join(', ');

  /// Prochain mois de saison, pour « De retour en mars ».
  static String? nextSeasonMonth(List<int>? months, [DateTime? now]) {
    if (months == null || months.isEmpty) return null;
    final valid = months.where((m) => m >= 1 && m <= 12).toList()..sort();
    if (valid.isEmpty) return null;
    final current = (now ?? DateTime.now()).month;
    final next = valid.firstWhere((m) => m > current, orElse: () => valid.first);
    return long[next - 1];
  }
}

/// États d'une commande : mêmes clés que l'API.
class OrderStatusLabels {
  const OrderStatusLabels._();

  static const List<String> flow = [
    'en_attente',
    'acceptee',
    'en_preparation',
    'prete',
    'en_livraison',
    'livree',
  ];

  static const Map<String, String> labels = {
    'en_attente': 'En attente',
    'acceptee': 'Acceptée',
    'en_preparation': 'En préparation',
    'prete': 'Prête',
    'en_livraison': 'En livraison',
    'livree': 'Livrée',
    'annulee': 'Annulée',
  };

  static const Map<String, String> payment = {
    'unpaid': 'Paiement en attente',
    'paid': 'Payée',
    'cash_due': 'Espèces à la livraison',
    'refunded': 'Remboursée',
  };

  static String of(String? status) => labels[status] ?? status ?? 'État inconnu';

  static String paymentOf(String? status) => payment[status] ?? status ?? '';

  /// Avancement de 0 à 1, pour la barre de suivi.
  static double progress(String? status) {
    final index = flow.indexOf(status ?? '');
    if (index < 0) return 0;
    return (index + 1) / flow.length;
  }
}

/// Opérateurs mobile money acceptés par l'API.
class MobileOperators {
  const MobileOperators._();

  static const Map<String, String> labels = {
    'mpesa': 'M-Pesa (Vodacom)',
    'orange_money': 'Orange Money',
    'airtel_money': 'Airtel Money',
    'afrimoney': 'Afrimoney (Africell)',
  };

  static String of(String? value) => labels[value] ?? value ?? '';
}
