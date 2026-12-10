import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/product.dart';
import '../../widgets/badges.dart';
import '../../widgets/product_image.dart';
import '../../widgets/state_views.dart';
import '../cart/cart_controller.dart';
import '../favorites/favorite_heart.dart';
import 'catalog_providers.dart';

class ProductDetailScreen extends ConsumerWidget {
  const ProductDetailScreen({super.key, required this.productId});

  final int productId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final product = ref.watch(productProvider(productId));

    return Scaffold(
      body: product.when(
        loading: () => const Scaffold(body: LoadingView()),
        error: (error, _) => Scaffold(
          appBar: AppBar(),
          body: ErrorView(
            error: error,
            onRetry: () => ref.invalidate(productProvider(productId)),
          ),
        ),
        data: (item) => _ProductView(product: item),
      ),
    );
  }
}

class _ProductView extends ConsumerStatefulWidget {
  const _ProductView({required this.product});

  final Product product;

  @override
  ConsumerState<_ProductView> createState() => _ProductViewState();
}

class _ProductViewState extends ConsumerState<_ProductView> {
  late int _quantity;
  int _imageIndex = 0;

  @override
  void initState() {
    super.initState();
    // On part de la quantité minimale imposée par la boutique.
    _quantity = widget.product.minOrderQty;
  }

  Product get product => widget.product;

  void _setQuantity(int value) {
    final max = product.stock;
    setState(() {
      _quantity = value.clamp(product.minOrderQty, max < 1 ? 1 : max);
    });
  }

  void _addToCart() {
    final result = ref.read(cartProvider.notifier).add(
          product,
          quantity: _quantity,
        );

    switch (result) {
      case CartAdded():
        showSnack(context, '${product.name} ajouté au panier.');
      case CartRemoved():
        showSnack(context, 'Article retiré du panier.');
      case CartRefused(reason: final reason):
        showSnack(context, reason, isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final vendor = product.vendor;
    final images = product.images.isNotEmpty ? product.images : product.thumbnails;
    final season = Months.seasonList(product.seasonMonths);

    return Scaffold(
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            expandedHeight: 320,
            pinned: true,
            actions: [
              FavoriteHeart(
                id: product.id,
                kind: FavoriteKind.product,
                filled: true,
                size: 22,
              ),
              const SizedBox(width: 8),
            ],
            flexibleSpace: FlexibleSpaceBar(
              background: Stack(
                fit: StackFit.expand,
                children: [
                  if (images.isEmpty)
                    const ProductImage(url: null)
                  else
                    PageView.builder(
                      itemCount: images.length,
                      onPageChanged: (index) =>
                          setState(() => _imageIndex = index),
                      itemBuilder: (_, index) =>
                          ProductImage(url: images[index]),
                    ),
                  if (images.length > 1)
                    Positioned(
                      bottom: 12,
                      left: 0,
                      right: 0,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          for (var i = 0; i < images.length; i++)
                            Container(
                              width: 7,
                              height: 7,
                              margin: const EdgeInsets.symmetric(horizontal: 3),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: i == _imageIndex
                                    ? Colors.white
                                    : Colors.white.withValues(alpha: 0.45),
                              ),
                            ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 120),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    if (product.onSale && product.salePercent != null)
                      AppBadge(
                        label: '-${product.salePercent} %',
                        color: AppColors.destructive,
                      ),
                    if (product.freshToday) const AppBadge.fresh(),
                    if (vendor?.isProducer ?? false) const AppBadge.producer(),
                    if (!product.inSeason)
                      AppBadge.outOfSeason(
                        label: product.backInSeasonLabel ?? 'Hors saison',
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  product.name,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    height: 1.25,
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      product.priceLabel,
                      style: TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w800,
                        color: scheme.primary,
                      ),
                    ),
                    if (product.strikePriceLabel != null) ...[
                      const SizedBox(width: 10),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(
                          product.strikePriceLabel!,
                          style: TextStyle(
                            fontSize: 15,
                            color: scheme.onSurfaceVariant,
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                if (product.bulkLabel != null) ...[
                  const SizedBox(height: 10),
                  _InfoTile(
                    icon: Icons.local_shipping_outlined,
                    color: AppColors.accent,
                    title: 'Prix de gros',
                    message: product.bulkLabel!,
                  ),
                ],
                if (product.minOrderQty > 1) ...[
                  const SizedBox(height: 8),
                  _InfoTile(
                    icon: Icons.shopping_basket_outlined,
                    title: 'Commande minimum',
                    message: ProductUnits.quantity(
                      product.minOrderQty,
                      product.unit,
                      product.unitLabel,
                    ),
                  ),
                ],
                if (product.freshnessLabel != null) ...[
                  const SizedBox(height: 8),
                  _InfoTile(
                    icon: Icons.eco_outlined,
                    color: AppColors.success,
                    title: 'Fraîcheur',
                    message: product.freshnessLabel!,
                  ),
                ],
                if (season.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  _InfoTile(
                    icon: Icons.calendar_month_outlined,
                    color: product.inSeason ? null : AppColors.warning,
                    title: 'Saison',
                    message: season.join(', '),
                  ),
                ],
                const SizedBox(height: 18),
                _StockLine(product: product),
                if (vendor != null) ...[
                  const SizedBox(height: 18),
                  _VendorCard(vendor: vendor),
                ],
                if (product.description != null) ...[
                  const SizedBox(height: 22),
                  const Text(
                    'Description',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    product.description!,
                    style: const TextStyle(fontSize: 14.5, height: 1.55),
                  ),
                ],
                const SizedBox(height: 22),
                if (product.rating.hasVotes)
                  Row(
                    children: [
                      const Icon(
                        Icons.star_rounded,
                        size: 20,
                        color: Color(0xFFE8A33D),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        product.rating.display,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        product.rating.count == 1
                            ? '1 avis'
                            : '${product.rating.count} avis',
                        style: TextStyle(color: scheme.onSurfaceVariant),
                      ),
                    ],
                  ),
              ]),
            ),
          ),
        ],
      ),
      bottomNavigationBar: _BuyBar(
        product: product,
        quantity: _quantity,
        onQuantityChanged: _setQuantity,
        onAdd: _addToCart,
      ),
    );
  }
}

class _InfoTile extends StatelessWidget {
  const _InfoTile({
    required this.icon,
    required this.title,
    required this.message,
    this.color,
  });

  final IconData icon;
  final String title;
  final String message;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final tone = color ?? scheme.onSurfaceVariant;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 19, color: tone),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  fontSize: 12.5,
                  color: scheme.onSurfaceVariant,
                ),
              ),
              Text(
                message,
                style: const TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _StockLine extends StatelessWidget {
  const _StockLine({required this.product});

  final Product product;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    if (!product.inStock) {
      return Text(
        'Rupture de stock',
        style: TextStyle(color: scheme.error, fontWeight: FontWeight.w600),
      );
    }
    if (product.isLowStock) {
      return Text(
        'Plus que ${ProductUnits.quantity(product.stock, product.unit, product.unitLabel)} en stock',
        style: const TextStyle(
          color: AppColors.warning,
          fontWeight: FontWeight.w600,
        ),
      );
    }
    return Text(
      'En stock',
      style: TextStyle(
        color: AppColors.success,
        fontWeight: FontWeight.w600,
      ),
    );
  }
}

class _VendorCard extends StatelessWidget {
  const _VendorCard({required this.vendor});

  final ProductVendor vendor;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      child: InkWell(
        onTap: () => context.push('/boutique/${vendor.id}'),
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: scheme.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  vendor.isProducer
                      ? Icons.agriculture_rounded
                      : Icons.storefront_rounded,
                  color: scheme.primary,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      vendor.name,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    if (vendor.isProducer && vendor.productionPlace != null)
                      Text(
                        'Produit à ${vendor.productionPlace}',
                        style: TextStyle(
                          fontSize: 13,
                          color: scheme.onSurfaceVariant,
                        ),
                      )
                    else if (vendor.rating.hasVotes)
                      Row(
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            size: 14,
                            color: Color(0xFFE8A33D),
                          ),
                          const SizedBox(width: 2),
                          Text(
                            '${vendor.rating.display} · ${vendor.rating.count} avis',
                            style: TextStyle(
                              fontSize: 13,
                              color: scheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    const SizedBox(height: 4),
                    VerificationBadge(tier: vendor.verification),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: scheme.outline),
            ],
          ),
        ),
      ),
    );
  }
}

/// Barre du bas : quantité et bouton d'ajout au panier.
class _BuyBar extends ConsumerWidget {
  const _BuyBar({
    required this.product,
    required this.quantity,
    required this.onQuantityChanged,
    required this.onAdd,
  });

  final Product product;
  final int quantity;
  final ValueChanged<int> onQuantityChanged;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheme = Theme.of(context).colorScheme;
    final inCart = ref.watch(cartProvider.notifier).quantityOf(product.id);

    if (!product.inSeason) {
      return _Banner(
        icon: Icons.schedule_rounded,
        color: AppColors.warning,
        message: product.backInSeasonLabel ?? 'Hors saison',
      );
    }
    if (!product.inStock) {
      return _Banner(
        icon: Icons.inventory_2_outlined,
        color: scheme.error,
        message: 'Rupture de stock',
      );
    }

    final total = product.totalFor(quantity);

    return SafeArea(
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        decoration: BoxDecoration(
          color: scheme.surface,
          border: Border(top: BorderSide(color: scheme.outline)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                _QuantityStepper(
                  value: quantity,
                  min: product.minOrderQty,
                  max: product.stock,
                  onChanged: onQuantityChanged,
                ),
                const Spacer(),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      'Total',
                      style: TextStyle(
                        fontSize: 12,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                    Text(
                      Formats.money(total, product.currency),
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ],
            ),
            if (product.bulk != null && quantity < product.bulk!.minQty) ...[
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Encore ${product.bulk!.minQty - quantity} pour le prix de gros',
                  style: const TextStyle(
                    fontSize: 12.5,
                    color: AppColors.accent,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: onAdd,
                    icon: const Icon(Icons.add_shopping_cart_rounded, size: 20),
                    label: Text(
                      inCart > 0 ? 'Ajouter encore' : 'Ajouter au panier',
                    ),
                  ),
                ),
                if (inCart > 0) ...[
                  const SizedBox(width: 10),
                  OutlinedButton(
                    onPressed: () => context.push('/panier'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(56, 50),
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                    ),
                    child: Text('Panier ($inCart)'),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner({
    required this.icon,
    required this.message,
    required this.color,
  });

  final IconData icon;
  final String message;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return SafeArea(
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: scheme.surface,
          border: Border(top: BorderSide(color: scheme.outline)),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 20),
            const SizedBox(width: 10),
            Text(
              message,
              style: TextStyle(
                color: color,
                fontSize: 15,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Compteur de quantité : moins, nombre saisissable, plus.
class _QuantityStepper extends StatelessWidget {
  const _QuantityStepper({
    required this.value,
    required this.min,
    required this.max,
    required this.onChanged,
  });

  final int value;
  final int min;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: scheme.outline),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          IconButton(
            onPressed: value > min ? () => onChanged(value - 1) : null,
            icon: const Icon(Icons.remove_rounded, size: 20),
            visualDensity: VisualDensity.compact,
            tooltip: 'Diminuer',
          ),
          // Saisie directe : indispensable pour commander 120 sacs
          // sans appuyer 120 fois.
          GestureDetector(
            onTap: () => _askQuantity(context),
            child: Container(
              constraints: const BoxConstraints(minWidth: 44),
              alignment: Alignment.center,
              child: Text(
                '$value',
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
          IconButton(
            onPressed: value < max ? () => onChanged(value + 1) : null,
            icon: const Icon(Icons.add_rounded, size: 20),
            visualDensity: VisualDensity.compact,
            tooltip: 'Augmenter',
          ),
        ],
      ),
    );
  }

  Future<void> _askQuantity(BuildContext context) async {
    final controller = TextEditingController(text: '$value');

    final result = await showDialog<int>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Quantité'),
        content: TextField(
          controller: controller,
          keyboardType: TextInputType.number,
          autofocus: true,
          decoration: InputDecoration(
            helperText: 'Entre $min et $max',
          ),
          onSubmitted: (text) =>
              Navigator.of(context).pop(int.tryParse(text.trim())),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context)
                .pop(int.tryParse(controller.text.trim())),
            style: FilledButton.styleFrom(
              minimumSize: const Size(90, 42),
            ),
            child: const Text('Valider'),
          ),
        ],
      ),
    );

    controller.dispose();
    if (result != null) onChanged(result);
  }
}
