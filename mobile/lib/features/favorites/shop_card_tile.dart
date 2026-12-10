import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/formats.dart';
import '../../core/theme.dart';
import '../../models/shop_card.dart';
import '../../widgets/badges.dart';
import '../../widgets/product_image.dart';
import 'favorite_heart.dart';

/// Carte d'une boutique dans une liste : bannière, logo, nom, repères.
class ShopCardTile extends StatelessWidget {
  const ShopCardTile({super.key, required this.shop});

  final ShopCard shop;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/boutique/${shop.id}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 86,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (shop.banner != null)
                    ProductImage(url: shop.banner)
                  else
                    DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            scheme.primary.withValues(alpha: 0.18),
                            AppColors.accent.withValues(alpha: 0.18),
                          ],
                        ),
                      ),
                    ),
                  Positioned(
                    top: 2,
                    right: 2,
                    child: FavoriteHeart(
                      id: shop.id,
                      kind: FavoriteKind.shop,
                      filled: true,
                      size: 18,
                    ),
                  ),
                  if (shop.isClosed)
                    Positioned(
                      left: 10,
                      top: 10,
                      child: AppBadge(
                        label: shop.isTemporarilyClosed
                            ? 'Fermée'
                            : 'Fermée en ce moment',
                        color: AppColors.mutedForeground,
                        compact: true,
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 34,
                        height: 34,
                        clipBehavior: Clip.antiAlias,
                        decoration: BoxDecoration(
                          color: scheme.primary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: shop.logo != null
                            ? ProductImage(url: shop.logo)
                            : Icon(
                                shop.isProducer
                                    ? Icons.agriculture_rounded
                                    : Icons.storefront_rounded,
                                size: 19,
                                color: scheme.primary,
                              ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              shop.businessName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 14.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            VerificationBadge(tier: shop.verification),
                          ],
                        ),
                      ),
                    ],
                  ),
                  if (shop.isProducer) ...[
                    const SizedBox(height: 8),
                    AppBadge.producer(compact: true),
                  ],
                  if (shop.tagline != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      shop.tagline!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 12.5,
                        height: 1.35,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 12,
                    runSpacing: 4,
                    children: [
                      if (shop.area.isNotEmpty)
                        _Meta(
                          icon: Icons.place_outlined,
                          label: shop.distanceKm == null
                              ? shop.area
                              : '${shop.area} · ${Formats.distance(shop.distanceKm)}',
                        ),
                      _Meta(
                        icon: Icons.inventory_2_outlined,
                        label: shop.productsCount > 1
                            ? '${shop.productsCount} produits'
                            : '${shop.productsCount} produit',
                      ),
                      if (shop.rating.hasVotes)
                        _Meta(
                          icon: Icons.star_rounded,
                          label: '${shop.rating.display} (${shop.rating.count})',
                          color: const Color(0xFFE8A33D),
                        ),
                    ],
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

class _Meta extends StatelessWidget {
  const _Meta({required this.icon, required this.label, this.color});

  final IconData icon;
  final String label;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 13, color: color ?? scheme.onSurfaceVariant),
        const SizedBox(width: 3),
        Text(
          label,
          style: TextStyle(fontSize: 11.5, color: scheme.onSurfaceVariant),
        ),
      ],
    );
  }
}
