import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/checkout.dart';
import '../../services/api_exception.dart';
import '../../widgets/state_views.dart';
import '../orders/orders_providers.dart';
import 'checkout_providers.dart';

/// Attente du paiement mobile money.
///
/// L'opérateur envoie une demande sur le téléphone de la personne ; l'API
/// n'apprend le résultat qu'après. On interroge donc `GET /checkouts/{id}`
/// toutes les 4 secondes, jusqu'à 2 minutes.
class PaymentStatusScreen extends ConsumerStatefulWidget {
  const PaymentStatusScreen({super.key, required this.checkoutId});

  final String checkoutId;

  @override
  ConsumerState<PaymentStatusScreen> createState() =>
      _PaymentStatusScreenState();
}

class _PaymentStatusScreenState extends ConsumerState<PaymentStatusScreen> {
  static const Duration _interval = Duration(seconds: 4);
  static const int _maxAttempts = 30;

  Checkout? _checkout;
  ApiException? _error;
  Timer? _timer;
  int _attempts = 0;

  @override
  void initState() {
    super.initState();
    _check();
    _timer = Timer.periodic(_interval, (_) => _check());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    if (!mounted) return;

    try {
      final checkout =
          await ref.read(checkoutServiceProvider).status(widget.checkoutId);
      if (!mounted) return;

      setState(() {
        _checkout = checkout;
        _error = null;
        _attempts += 1;
      });

      final payment = checkout.payment;
      final settled = checkout.isPaid ||
          checkout.isCashDue ||
          checkout.isExpired ||
          (payment != null && !payment.isPending);

      if (settled) {
        _timer?.cancel();
        // Les commandes viennent d'être créées : la liste doit les voir.
        ref.invalidate(ordersProvider);
      } else if (_attempts >= _maxAttempts) {
        _timer?.cancel();
      }
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error);
      // Une coupure réseau ne doit pas arrêter le suivi : on réessaiera.
    }
  }

  @override
  Widget build(BuildContext context) {
    final checkout = _checkout;
    final error = _error;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Paiement'),
        automaticallyImplyLeading: false,
      ),
      body: checkout == null
          ? (error != null
              ? ErrorView(error: error, onRetry: _check)
              : const LoadingView(label: 'Vérification du paiement…'))
          : _StatusBody(
              checkout: checkout,
              timedOut: _attempts >= _maxAttempts,
              onRetryCheck: _check,
            ),
    );
  }
}

class _StatusBody extends ConsumerWidget {
  const _StatusBody({
    required this.checkout,
    required this.timedOut,
    required this.onRetryCheck,
  });

  final Checkout checkout;
  final bool timedOut;
  final VoidCallback onRetryCheck;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheme = Theme.of(context).colorScheme;
    final payment = checkout.payment;

    final (icon, color, title, message) = _state();

    return ListView(
      padding: const EdgeInsets.fromLTRB(24, 36, 24, 32),
      children: [
        Center(
          child: Container(
            width: 84,
            height: 84,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 40, color: color),
          ),
        ),
        const SizedBox(height: 24),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 10),
        Text(
          message,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 14.5,
            color: scheme.onSurfaceVariant,
            height: 1.5,
          ),
        ),
        const SizedBox(height: 24),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Montant',
                        style: TextStyle(color: scheme.onSurfaceVariant),
                      ),
                    ),
                    Text(
                      Formats.money(checkout.total, checkout.currency),
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
                if (payment?.operator != null) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Opérateur',
                          style: TextStyle(color: scheme.onSurfaceVariant),
                        ),
                      ),
                      Text(
                        MobileOperators.of(payment!.operator),
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ],
                if (checkout.orders.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          checkout.orders.length > 1
                              ? 'Commandes créées'
                              : 'Commande créée',
                          style: TextStyle(color: scheme.onSurfaceVariant),
                        ),
                      ),
                      Text(
                        checkout.orders.map((o) => o.orderNumber).join(', '),
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 28),
        if (checkout.isPaid || checkout.isCashDue) ...[
          FilledButton(
            onPressed: () => context.go('/commandes'),
            child: const Text('Voir mes commandes'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => context.go('/'),
            child: const Text('Continuer mes achats'),
          ),
        ] else if (payment?.isFailed ?? false) ...[
          FilledButton(
            onPressed: () => context.go('/panier'),
            child: const Text('Réessayer le paiement'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => context.go('/commandes'),
            child: const Text('Voir mes commandes'),
          ),
        ] else ...[
          OutlinedButton.icon(
            onPressed: onRetryCheck,
            icon: const Icon(Icons.refresh_rounded, size: 20),
            label: const Text('Vérifier maintenant'),
          ),
          const SizedBox(height: 10),
          TextButton(
            onPressed: () => context.go('/commandes'),
            child: const Text('Voir mes commandes'),
          ),
        ],
      ],
    );
  }

  (IconData, Color, String, String) _state() {
    if (checkout.isPaid) {
      return (
        Icons.check_circle_rounded,
        AppColors.success,
        'Paiement reçu',
        'Votre commande est transmise à la boutique. '
            'Vous serez prévenu dès qu\'elle est acceptée.',
      );
    }
    if (checkout.isCashDue) {
      return (
        Icons.payments_rounded,
        AppColors.accent,
        'À payer à la livraison',
        'Préparez le montant exact : le livreur l\'encaissera à la remise.',
      );
    }
    if (checkout.isExpired) {
      return (
        Icons.timer_off_rounded,
        AppColors.destructive,
        'Paiement expiré',
        'La demande a expiré sans être validée. Reprenez votre panier.',
      );
    }

    final payment = checkout.payment;
    if (payment?.isFailed ?? false) {
      return (
        Icons.error_rounded,
        AppColors.destructive,
        'Paiement refusé',
        payment?.failureReason ??
            'L\'opérateur a refusé le paiement. Vérifiez votre solde.',
      );
    }
    if (timedOut) {
      return (
        Icons.hourglass_empty_rounded,
        AppColors.warning,
        'Toujours en attente',
        'Nous n\'avons pas encore de réponse de l\'opérateur. '
            'Vos commandes sont créées : vérifiez leur état dans un instant.',
      );
    }

    return (
      Icons.phone_android_rounded,
      AppColors.warning,
      'Validez sur votre téléphone',
      'Une demande de paiement a été envoyée. '
          'Entrez votre code secret pour la confirmer.',
    );
  }
}
