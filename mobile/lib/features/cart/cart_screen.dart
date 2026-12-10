import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../widgets/product_image.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import 'cart_controller.dart';
import 'cart_line.dart';

class CartScreen extends ConsumerWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lines = ref.watch(cartProvider);
    final byVendor = ref.watch(cartByVendorProvider);
    final totals = ref.watch(cartTotalsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Panier'),
        actions: [
          if (lines.isNotEmpty)
            TextButton(
              onPressed: () => _confirmClear(context, ref),
              child: const Text('Vider'),
            ),
          const SizedBox(width: 4),
        ],
      ),
      body: lines.isEmpty
          ? EmptyView(
              icon: Icons.shopping_cart_outlined,
              title: 'Votre panier est vide',
              message: 'Parcourez le catalogue et ajoutez ce qu\'il vous faut.',
              action: FilledButton(
                onPressed: () => context.go('/'),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(200, 48),
                ),
                child: const Text('Voir le catalogue'),
              ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
              children: [
                if (totals.length > 1) const _MixedCurrencyNotice(),
                for (final group in byVendor.entries) ...[
                  _VendorGroup(
                    vendorName: group.value.first.vendorName,
                    lines: group.value,
                  ),
                  const SizedBox(height: 12),
                ],
                const SizedBox(height: 8),
                _TotalsCard(totals: totals),
              ],
            ),
      bottomNavigationBar:
          lines.isEmpty ? null : _CheckoutBar(totals: totals),
    );
  }

  Future<void> _confirmClear(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Vider le panier ?'),
        content: const Text('Tous les articles seront retirés.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: FilledButton.styleFrom(
              minimumSize: const Size(90, 42),
              backgroundColor: AppColors.destructive,
            ),
            child: const Text('Vider'),
          ),
        ],
      ),
    );

    if (confirmed ?? false) {
      ref.read(cartProvider.notifier).clear();
    }
  }
}

/// Un panier peut créer plusieurs commandes : une par boutique.
/// On le montre clairement pour que les frais ne surprennent pas.
class _VendorGroup extends StatelessWidget {
  const _VendorGroup({required this.vendorName, required this.lines});

  final String vendorName;
  final List<CartLine> lines;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
            child: Row(
              children: [
                Icon(Icons.storefront_rounded, size: 17, color: scheme.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    vendorName,
                    style: const TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          for (final line in lines) _CartLineTile(line: line),
        ],
      ),
    );
  }
}

class _CartLineTile extends ConsumerWidget {
  const _CartLineTile({required this.line});

  final CartLine line;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheme = Theme.of(context).colorScheme;
    final controller = ref.read(cartProvider.notifier);

    void apply(CartResult result) {
      if (result is CartRefused) {
        showSnack(context, result.reason, isError: true);
      }
    }

    return Dismissible(
      key: ValueKey(line.key),
      direction: DismissDirection.endToStart,
      background: Container(
        color: AppColors.destructive,
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 20),
        child: const Icon(Icons.delete_outline_rounded, color: Colors.white),
      ),
      onDismissed: (_) => controller.remove(line.key),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 62,
              height: 62,
              child: ProductImage(url: line.thumbnail, radius: 8),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    line.name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    line.priceLabel,
                    style: TextStyle(
                      fontSize: 13,
                      color: scheme.onSurfaceVariant,
                    ),
                  ),
                  if (line.hasBulkApplied)
                    const Text(
                      'Prix de gros appliqué',
                      style: TextStyle(
                        fontSize: 12,
                        color: AppColors.accent,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      _MiniStepper(
                        value: line.quantity,
                        canDecrease: line.quantity > line.minQty,
                        onDecrease: () =>
                            apply(controller.setQuantity(line.key, line.quantity - 1)),
                        onIncrease: () =>
                            apply(controller.setQuantity(line.key, line.quantity + 1)),
                      ),
                      const Spacer(),
                      Text(
                        Formats.money(line.total, line.currency),
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  if (line.minQty > 1)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text(
                        'Minimum : ${ProductUnits.quantity(line.minQty, line.unit, line.unitLabel)}',
                        style: TextStyle(
                          fontSize: 11.5,
                          color: scheme.onSurfaceVariant,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MiniStepper extends StatelessWidget {
  const _MiniStepper({
    required this.value,
    required this.canDecrease,
    required this.onDecrease,
    required this.onIncrease,
  });

  final int value;
  final bool canDecrease;
  final VoidCallback onDecrease;
  final VoidCallback onIncrease;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: scheme.outline),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        children: [
          _StepButton(
            icon: canDecrease
                ? Icons.remove_rounded
                : Icons.delete_outline_rounded,
            onTap: onDecrease,
          ),
          Container(
            constraints: const BoxConstraints(minWidth: 34),
            alignment: Alignment.center,
            child: Text(
              '$value',
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          _StepButton(icon: Icons.add_rounded, onTap: onIncrease),
        ],
      ),
    );
  }
}

class _StepButton extends StatelessWidget {
  const _StepButton({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.all(7),
        child: Icon(icon, size: 17),
      ),
    );
  }
}

/// Les dollars et les francs ne s'additionnent pas : l'API crée une
/// commande par devise. On prévient avant le paiement.
class _MixedCurrencyNotice extends StatelessWidget {
  const _MixedCurrencyNotice();

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.warning.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.info_outline_rounded,
              size: 19, color: AppColors.warning),
          const SizedBox(width: 10),
          const Expanded(
            child: Text(
              'Votre panier mélange des dollars et des francs. '
              'Cela fera une commande par devise.',
              style: TextStyle(fontSize: 13, height: 1.4),
            ),
          ),
        ],
      ),
    );
  }
}

class _TotalsCard extends StatelessWidget {
  const _TotalsCard({required this.totals});

  final Map<String, double> totals;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            for (final entry in totals.entries)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        totals.length > 1
                            ? 'Sous-total (${entry.key == 'CDF' ? 'francs' : 'dollars'})'
                            : 'Sous-total',
                        style: TextStyle(color: scheme.onSurfaceVariant),
                      ),
                    ),
                    Text(
                      Formats.money(entry.value, entry.key),
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 4),
            Text(
              'Les frais de livraison et de service sont calculés '
              'à l\'étape suivante.',
              style: TextStyle(
                fontSize: 12.5,
                color: scheme.onSurfaceVariant,
                height: 1.4,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CheckoutBar extends ConsumerWidget {
  const _CheckoutBar({required this.totals});

  final Map<String, double> totals;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheme = Theme.of(context).colorScheme;
    final user = ref.watch(currentUserProvider);

    return SafeArea(
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        decoration: BoxDecoration(
          color: scheme.surface,
          border: Border(top: BorderSide(color: scheme.outline)),
        ),
        child: FilledButton(
          onPressed: () {
            if (user == null) {
              context.push('/connexion');
              return;
            }
            if (user.needsPhoneVerification) {
              context.push('/verification-numero');
              return;
            }
            context.push('/commander');
          },
          child: Text(
            user == null ? 'Se connecter pour commander' : 'Passer la commande',
          ),
        ),
      ),
    );
  }
}
