import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../services/location_service.dart';
import '../../widgets/state_views.dart';
import 'catalog_providers.dart';
import 'catalog_service.dart';
import 'filters_sheet.dart';
import 'product_card.dart';

/// Recherche et catalogue filtré.
class ProductListScreen extends ConsumerStatefulWidget {
  const ProductListScreen({
    super.key,
    this.initialSearch,
    this.initialCategoryId,
    this.initialSort,
    this.producerOnly = false,
  });

  final String? initialSearch;
  final int? initialCategoryId;
  final String? initialSort;
  final bool producerOnly;

  @override
  ConsumerState<ProductListScreen> createState() => _ProductListScreenState();
}

class _ProductListScreenState extends ConsumerState<ProductListScreen> {
  final _search = TextEditingController();
  final _scroll = ScrollController();
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _search.text = widget.initialSearch ?? '';
    _scroll.addListener(_onScroll);

    // Les filtres venant du lien sont posés après le premier rendu,
    // pour ne pas modifier un provider pendant la construction.
    WidgetsBinding.instance.addPostFrameCallback((_) => _applyInitialFilters());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scroll.dispose();
    _search.dispose();
    super.dispose();
  }

  Future<void> _applyInitialFilters() async {
    final filters = ref.read(productFiltersProvider.notifier);
    filters.clearAll();

    if (widget.initialSearch != null) filters.setSearch(widget.initialSearch);
    if (widget.initialCategoryId != null) {
      filters.setCategory(widget.initialCategoryId);
    }
    if (widget.producerOnly) filters.setProducer(true);

    if (widget.initialSort == 'nearest') {
      // Le tri par distance a besoin de la position : sans elle,
      // on retombe sur « les plus récents ».
      final location = await ref.read(currentLocationProvider.future);
      if (!mounted) return;
      if (location == null) {
        filters.setSort('newest');
        showSnack(
          context,
          'Position indisponible : tri par nouveauté.',
        );
      } else {
        filters.setNearest(location.latitude, location.longitude);
      }
    } else if (widget.initialSort != null) {
      filters.setSort(widget.initialSort);
    }
  }

  void _onScroll() {
    // On charge la page suivante un peu avant le bas, pour que le
    // défilement ne s'arrête pas.
    if (_scroll.position.pixels >=
        _scroll.position.maxScrollExtent - 400) {
      ref.read(productListProvider.notifier).loadMore();
    }
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 420), () {
      ref.read(productFiltersProvider.notifier).setSearch(value);
    });
  }

  @override
  Widget build(BuildContext context) {
    final list = ref.watch(productListProvider);
    final filters = ref.watch(productFiltersProvider);
    final scheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: TextField(
          controller: _search,
          autofocus: widget.initialSearch == null &&
              widget.initialCategoryId == null &&
              !widget.producerOnly,
          textInputAction: TextInputAction.search,
          onChanged: _onSearchChanged,
          onSubmitted: (value) {
            _debounce?.cancel();
            ref.read(productFiltersProvider.notifier).setSearch(value);
          },
          decoration: InputDecoration(
            hintText: 'Rechercher un produit',
            filled: false,
            border: InputBorder.none,
            enabledBorder: InputBorder.none,
            focusedBorder: InputBorder.none,
            contentPadding: EdgeInsets.zero,
            suffixIcon: _search.text.isEmpty
                ? null
                : IconButton(
                    onPressed: () {
                      _search.clear();
                      _debounce?.cancel();
                      ref.read(productFiltersProvider.notifier).setSearch(null);
                    },
                    icon: const Icon(Icons.close_rounded, size: 20),
                  ),
          ),
        ),
        actions: [
          _FilterButton(count: filters.activeCount),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(
        children: [
          if (filters.activeCount > 0)
            _ActiveFilterChips(filters: filters),
          Expanded(
            child: list.when(
              loading: () => const LoadingView(),
              error: (error, _) => ErrorView(
                error: error,
                onRetry: () => ref.invalidate(productListProvider),
              ),
              data: (page) {
                if (page.isEmpty) {
                  return EmptyView(
                    icon: Icons.search_off_rounded,
                    title: 'Aucun produit trouvé',
                    message: filters.activeCount > 0
                        ? 'Essayez d\'enlever un filtre.'
                        : 'Essayez un autre mot.',
                    action: filters.activeCount == 0
                        ? null
                        : OutlinedButton(
                            onPressed: () => ref
                                .read(productFiltersProvider.notifier)
                                .reset(),
                            child: const Text('Enlever les filtres'),
                          ),
                  );
                }

                return RefreshIndicator(
                  onRefresh: () =>
                      ref.read(productListProvider.notifier).refresh(),
                  child: CustomScrollView(
                    controller: _scroll,
                    slivers: [
                      SliverPadding(
                        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
                        sliver: SliverToBoxAdapter(
                          child: Text(
                            page.total == 1
                                ? '1 produit'
                                : '${page.total} produits',
                            style: TextStyle(
                              fontSize: 13,
                              color: scheme.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ),
                      SliverPadding(
                        padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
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
                      ),
                      if (page.hasMore)
                        const SliverToBoxAdapter(
                          child: Padding(
                            padding: EdgeInsets.only(bottom: 28),
                            child: Center(
                              child: SizedBox(
                                width: 26,
                                height: 26,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.4,
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _FilterButton extends StatelessWidget {
  const _FilterButton({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Stack(
      clipBehavior: Clip.none,
      children: [
        IconButton(
          onPressed: () => showFiltersSheet(context),
          icon: const Icon(Icons.tune_rounded),
          tooltip: 'Filtrer',
        ),
        if (count > 0)
          Positioned(
            right: 6,
            top: 6,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
              decoration: BoxDecoration(
                color: scheme.primary,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                '$count',
                style: TextStyle(
                  color: scheme.onPrimary,
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// Puces des filtres actifs, chacune avec une croix pour l'enlever.
class _ActiveFilterChips extends ConsumerWidget {
  const _ActiveFilterChips({required this.filters});

  final ProductFilters filters;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final controller = ref.read(productFiltersProvider.notifier);
    final categories = ref.watch(categoriesProvider).value ?? const [];

    final chips = <Widget>[];

    if (filters.producer) {
      chips.add(_Chip(
        label: 'Direct producteur',
        onRemove: () => controller.setProducer(false),
      ));
    }
    if (filters.categoryId != null) {
      final name = categories
          .where((c) => c.id == filters.categoryId)
          .map((c) => c.name)
          .firstOrNull;
      chips.add(_Chip(
        label: name ?? 'Catégorie',
        onRemove: () => controller.setCategory(null),
      ));
    }
    if (filters.currency != null) {
      chips.add(_Chip(
        label: filters.currency == 'CDF' ? 'En francs' : 'En dollars',
        onRemove: () => controller.setCurrency(null),
      ));
    }
    if (filters.inStock) {
      chips.add(_Chip(
        label: 'En stock',
        onRemove: () => controller.setInStock(false),
      ));
    }
    if (filters.onSale) {
      chips.add(_Chip(
        label: 'En promotion',
        onRemove: () => controller.setOnSale(false),
      ));
    }
    if (filters.minRating != null) {
      chips.add(_Chip(
        label: '${filters.minRating} étoiles et plus',
        onRemove: () => controller.setMinRating(null),
      ));
    }
    if (filters.minPrice != null || filters.maxPrice != null) {
      chips.add(_Chip(
        label: 'Prix filtré',
        onRemove: () => controller.setPriceRange(null, null),
      ));
    }

    if (chips.isEmpty) return const SizedBox.shrink();

    return SizedBox(
      height: 44,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        itemCount: chips.length,
        separatorBuilder: (_, _) => const SizedBox(width: 6),
        itemBuilder: (_, index) => Center(child: chips[index]),
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.label, required this.onRemove});

  final String label;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return InputChip(
      label: Text(label),
      onDeleted: onRemove,
      deleteIcon: const Icon(Icons.close_rounded, size: 16),
      visualDensity: VisualDensity.compact,
    );
  }
}
