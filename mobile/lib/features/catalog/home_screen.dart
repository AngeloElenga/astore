import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../widgets/app_logo.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import 'catalog_providers.dart';
import 'product_card.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feed = ref.watch(homeFeedProvider);
    final user = ref.watch(currentUserProvider);

    return Scaffold(
      appBar: AppBar(
        title: const AppLogo(size: 26),
        actions: [
          IconButton(
            onPressed: () => context.push('/recherche'),
            icon: const Icon(Icons.search_rounded),
            tooltip: 'Rechercher',
          ),
          IconButton(
            onPressed: () => context.push('/favoris'),
            icon: const Icon(Icons.favorite_border_rounded),
            tooltip: 'Mes favoris',
          ),
          IconButton(
            onPressed: () => context.push('/notifications'),
            icon: const Icon(Icons.notifications_none_rounded),
            tooltip: 'Notifications',
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(homeFeedProvider);
          await ref.read(homeFeedProvider.future);
        },
        child: feed.when(
          loading: () => const LoadingView(label: 'Chargement du catalogue…'),
          error: (error, _) => ListView(
            // Une liste pour que « tirer pour rafraîchir » marche aussi
            // quand l'écran est en erreur.
            children: [
              SizedBox(
                height: MediaQuery.sizeOf(context).height * 0.6,
                child: ErrorView(
                  error: error,
                  onRetry: () => ref.invalidate(homeFeedProvider),
                ),
              ),
            ],
          ),
          data: (data) => CustomScrollView(
            slivers: [
              SliverToBoxAdapter(
                child: _Greeting(name: user?.name),
              ),
              const SliverToBoxAdapter(child: _CategoryStrip()),
              if (data.isEmpty)
                SliverFillRemaining(
                  hasScrollBody: false,
                  child: EmptyView(
                    icon: Icons.storefront_outlined,
                    title: 'Le catalogue est encore vide',
                    message:
                        'Aucun produit en vente pour le moment. Revenez bientôt.',
                    action: OutlinedButton(
                      onPressed: () => ref.invalidate(homeFeedProvider),
                      child: const Text('Actualiser'),
                    ),
                  ),
                )
              else ...[
                SliverToBoxAdapter(
                  child: Column(
                    children: [
                      const SizedBox(height: 8),
                      ProductCarousel(
                        title: 'Près de vous',
                        subtitle: 'Livraison plus rapide, frais plus bas',
                        products: data.nearYou,
                        onSeeAll: () => context.push('/recherche?tri=nearest'),
                      ),
                      if (data.nearYou.isNotEmpty) const SizedBox(height: 24),
                      ProductCarousel(
                        title: 'Pour vous',
                        subtitle: 'D\'après vos centres d\'intérêt',
                        products: data.forYou,
                        onSeeAll: () => context.push('/recherche'),
                      ),
                      if (data.forYou.isNotEmpty) const SizedBox(height: 24),
                      ProductCarousel(
                        title: 'Les plus demandés',
                        products: data.popular,
                        onSeeAll: () => context.push('/recherche?tri=popular'),
                      ),
                      if (data.popular.isNotEmpty) const SizedBox(height: 24),
                      ProductCarousel(
                        title: 'Vus récemment',
                        products: data.recentlyViewed,
                      ),
                      const SizedBox(height: 32),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Greeting extends StatelessWidget {
  const _Greeting({this.name});

  final String? name;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? 'Bonjour'
        : (hour < 18 ? 'Bon après-midi' : 'Bonsoir');
    final firstName = name?.trim().split(' ').first;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            firstName == null ? greeting : '$greeting, $firstName',
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 2),
          Text(
            'Que cherchez-vous aujourd\'hui ?',
            style: TextStyle(fontSize: 14.5, color: scheme.onSurfaceVariant),
          ),
          const SizedBox(height: 14),
          _SearchBar(onTap: () => context.push('/recherche')),
        ],
      ),
    );
  }
}

class _SearchBar extends StatelessWidget {
  const _SearchBar({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        height: 48,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          color: scheme.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: scheme.outline),
        ),
        child: Row(
          children: [
            Icon(Icons.search_rounded, color: scheme.onSurfaceVariant, size: 22),
            const SizedBox(width: 10),
            Text(
              'Riz, tomates, téléphone…',
              style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 15),
            ),
          ],
        ),
      ),
    );
  }
}

/// Bandeau de catégories, avec un raccourci « Producteurs » en tête.
class _CategoryStrip extends ConsumerWidget {
  const _CategoryStrip();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(categoriesProvider);

    return categories.maybeWhen(
      data: (items) {
        if (items.isEmpty) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.only(top: 14, bottom: 4),
          child: SizedBox(
            height: 38,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _CategoryChip(
                  label: 'Boutiques',
                  icon: Icons.storefront_rounded,
                  onTap: () => context.push('/boutiques'),
                ),
                const SizedBox(width: 8),
                _CategoryChip(
                  label: 'Direct producteur',
                  icon: Icons.agriculture_rounded,
                  onTap: () => context.push('/recherche?producteur=1'),
                ),
                const SizedBox(width: 8),
                for (final category in items) ...[
                  _CategoryChip(
                    label: category.name,
                    onTap: () => context.push('/recherche?categorie=${category.id}'),
                  ),
                  const SizedBox(width: 8),
                ],
              ],
            ),
          ),
        );
      },
      orElse: () => const SizedBox.shrink(),
    );
  }
}

class _CategoryChip extends StatelessWidget {
  const _CategoryChip({required this.label, required this.onTap, this.icon});

  final String label;
  final IconData? icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ActionChip(
      onPressed: onTap,
      avatar: icon == null ? null : Icon(icon, size: 16),
      label: Text(label),
    );
  }
}
