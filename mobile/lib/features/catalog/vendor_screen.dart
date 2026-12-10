import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme.dart';
import '../../models/json.dart';
import '../../models/paginated.dart';
import '../../models/product.dart';
import '../../models/rating.dart';
import '../../services/providers.dart';
import '../../widgets/badges.dart';
import '../../widgets/state_views.dart';
import '../favorites/favorite_heart.dart';
import 'catalog_providers.dart';
import 'catalog_service.dart';
import 'product_card.dart';

/// Page boutique (`GET /vendors/{id}`).
class Vendor {
  const Vendor({
    required this.id,
    required this.name,
    this.description,
    this.verification = 'unverified',
    this.isProducer = false,
    this.productionPlace,
    this.commune,
    this.city,
    this.rating = const Rating(),
    this.productsCount,
    this.followersCount = 0,
  });

  final int id;
  final String name;
  final String? description;
  final String verification;
  final bool isProducer;
  final String? productionPlace;
  final String? commune;
  final String? city;
  final Rating rating;
  final int? productsCount;

  /// Clients qui suivent la boutique.
  final int followersCount;

  String get area => [commune, city]
      .whereType<String>()
      .where((part) => part.isNotEmpty)
      .join(', ');

  factory Vendor.fromJson(Map<String, dynamic> json) {
    return Vendor(
      id: Json.integerOr(json['id'], 0),
      name: Json.textOr(json['businessName'], Json.textOr(json['name'], 'Boutique')),
      description: Json.text(json['description']),
      verification: Json.textOr(json['verification'], 'unverified'),
      isProducer: Json.boolean(json['isProducer']),
      productionPlace: Json.text(json['productionPlace']),
      commune: Json.text(json['commune']),
      city: Json.text(json['city']),
      rating: Rating.fromJson(json['rating']),
      productsCount: Json.integer(json['productsCount']),
      followersCount: Json.integerOr(json['followersCount'], 0),
    );
  }
}

final vendorProvider = FutureProvider.family<Vendor, int>((ref, id) async {
  final json = await ref.watch(apiClientProvider).get<Map<String, dynamic>>(
        '/vendors/$id',
      );
  final data = Json.map(json['data']);
  return Vendor.fromJson(data.isEmpty ? json : data);
});

final vendorProductsProvider =
    FutureProvider.family<Paginated<Product>, int>((ref, id) async {
  return ref.watch(catalogServiceProvider).products(
        ProductFilters(vendorId: id),
      );
});

class VendorScreen extends ConsumerWidget {
  const VendorScreen({super.key, required this.vendorId});

  final int vendorId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vendor = ref.watch(vendorProvider(vendorId));
    final products = ref.watch(vendorProductsProvider(vendorId));

    return Scaffold(
      appBar: AppBar(
        title: Text(vendor.value?.name ?? 'Boutique'),
        actions: [
          FavoriteHeart(id: vendorId, kind: FavoriteKind.shop, size: 22),
          const SizedBox(width: 8),
        ],
      ),
      body: vendor.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorView(
          error: error,
          onRetry: () => ref.invalidate(vendorProvider(vendorId)),
        ),
        data: (shop) => RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(vendorProvider(vendorId));
            ref.invalidate(vendorProductsProvider(vendorId));
            await ref.read(vendorProvider(vendorId).future);
          },
          child: CustomScrollView(
            slivers: [
              SliverToBoxAdapter(child: _VendorHeader(vendor: shop)),
              products.when(
                loading: () => const SliverToBoxAdapter(
                  child: Padding(
                    padding: EdgeInsets.all(40),
                    child: Center(child: CircularProgressIndicator()),
                  ),
                ),
                error: (error, _) => SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: ErrorView(
                      error: error,
                      onRetry: () =>
                          ref.invalidate(vendorProductsProvider(vendorId)),
                    ),
                  ),
                ),
                data: (page) {
                  if (page.isEmpty) {
                    return const SliverToBoxAdapter(
                      child: Padding(
                        padding: EdgeInsets.all(40),
                        child: EmptyView(
                          icon: Icons.inventory_2_outlined,
                          title: 'Aucun produit en vente',
                        ),
                      ),
                    );
                  }
                  return SliverPadding(
                    padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
                    sliver: SliverGrid(
                      gridDelegate:
                          const SliverGridDelegateWithMaxCrossAxisExtent(
                        maxCrossAxisExtent: 220,
                        mainAxisSpacing: 10,
                        crossAxisSpacing: 10,
                        childAspectRatio: 0.62,
                      ),
                      delegate: SliverChildBuilderDelegate(
                        (context, index) =>
                            ProductCard(product: page.items[index]),
                        childCount: page.items.length,
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _VendorHeader extends StatelessWidget {
  const _VendorHeader({required this.vendor});

  final Vendor vendor;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 56,
                height: 56,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: scheme.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(
                  vendor.isProducer
                      ? Icons.agriculture_rounded
                      : Icons.storefront_rounded,
                  color: scheme.primary,
                  size: 28,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      vendor.name,
                      style: const TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 4),
                    VerificationBadge(tier: vendor.verification),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              if (vendor.isProducer) const AppBadge.producer(),
              if (vendor.rating.hasVotes)
                AppBadge(
                  label: '${vendor.rating.display} · ${vendor.rating.count} avis',
                  icon: Icons.star_rounded,
                  color: const Color(0xFFE8A33D),
                ),
              if (vendor.followersCount > 0)
                AppBadge(
                  label: vendor.followersCount > 1
                      ? '${vendor.followersCount} clients suivent'
                      : '1 client suit',
                  icon: Icons.favorite_rounded,
                  color: AppColors.destructive,
                ),
            ],
          ),
          if (vendor.isProducer && vendor.productionPlace != null) ...[
            const SizedBox(height: 12),
            Text(
              'Production à ${vendor.productionPlace}',
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
            ),
          ],
          if (vendor.area.isNotEmpty) ...[
            const SizedBox(height: 6),
            Row(
              children: [
                Icon(Icons.place_outlined, size: 15, color: scheme.outline),
                const SizedBox(width: 5),
                Text(
                  vendor.area,
                  style: TextStyle(
                    fontSize: 13.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ],
          if (vendor.description != null) ...[
            const SizedBox(height: 12),
            Text(
              vendor.description!,
              style: const TextStyle(fontSize: 14, height: 1.5),
            ),
          ],
        ],
      ),
    );
  }
}
