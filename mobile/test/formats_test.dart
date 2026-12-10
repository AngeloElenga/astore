import 'package:astore_mobile/core/formats.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

/// Les montants doivent s'écrire exactement comme sur le site
/// (lib/format.ts) : virgule décimale, espace pour les milliers,
/// et pas de centimes en francs.
void main() {
  setUpAll(() => initializeDateFormatting('fr_FR'));

  group('montants', () {
    test('les dollars gardent deux décimales', () {
      expect(Formats.money(35, 'USD'), '35,00 \$');
      expect(Formats.money(1234.5, 'USD'), contains('1'));
      expect(Formats.money(1234.5, 'USD'), endsWith('234,50 \$'));
    });

    test('les francs sont arrondis, sans centimes', () {
      expect(Formats.money(98000, 'CDF'), endsWith('FC'));
      expect(Formats.money(98000.6, 'CDF'), contains('98'));
      expect(Formats.money(98000, 'CDF'), isNot(contains(',')));
    });

    test('une devise inconnue retombe sur le dollar', () {
      expect(Formats.money(10, null), '10,00 \$');
      expect(Formats.money(10, 'EUR'), '10,00 \$');
    });

    test('un montant absent affiche zéro au lieu de planter', () {
      expect(Formats.money(null, 'USD'), '0,00 \$');
      expect(Formats.money(double.nan, 'USD'), '0,00 \$');
    });
  });

  group('distances', () {
    test('en dessous d\'un kilomètre, on compte en mètres', () {
      expect(Formats.distance(0.45), '450 m');
    });

    test('au dessus, on garde un chiffre après la virgule', () {
      expect(Formats.distance(9.14), '9,1 km');
      expect(Formats.distance(2), '2 km');
    });

    test('sans distance, rien ne s\'affiche', () {
      expect(Formats.distance(null), '');
    });
  });

  group('états de commande', () {
    test('chaque état a son libellé français', () {
      expect(OrderStatusLabels.of('en_livraison'), 'En livraison');
      expect(OrderStatusLabels.of('livree'), 'Livrée');
      expect(OrderStatusLabels.of('annulee'), 'Annulée');
    });

    test('un état inconnu est renvoyé tel quel', () {
      expect(OrderStatusLabels.of('autre_chose'), 'autre_chose');
    });

    test('l\'avancement monte avec l\'état', () {
      expect(OrderStatusLabels.progress('en_attente'), lessThan(0.3));
      expect(OrderStatusLabels.progress('livree'), 1);
      expect(OrderStatusLabels.progress('annulee'), 0);
    });
  });
}
