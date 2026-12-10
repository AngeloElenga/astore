import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../services/location_service.dart';
import '../../widgets/state_views.dart';
import 'catalog_providers.dart';

/// Ouvre le panneau de filtres depuis le bas de l'écran.
Future<void> showFiltersSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (_) => const _FiltersSheet(),
  );
}

class _FiltersSheet extends ConsumerWidget {
  const _FiltersSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final filters = ref.watch(productFiltersProvider);
    final controller = ref.read(productFiltersProvider.notifier);
    final categories = ref.watch(categoriesProvider).value ?? const [];

    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.85,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Filtrer',
                      style: TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (filters.activeCount > 0)
                    TextButton(
                      onPressed: () {
                        controller.reset();
                        Navigator.of(context).pop();
                      },
                      child: const Text('Tout effacer'),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
                children: [
                  const _SectionTitle('Trier par'),
                  _SortOptions(
                    value: filters.sort ?? 'newest',
                    onChanged: (value) async {
                      if (value == 'nearest') {
                        final location =
                            await ref.read(currentLocationProvider.future);
                        if (!context.mounted) return;
                        if (location == null) {
                          showSnack(
                            context,
                            'Activez la position pour trier par distance.',
                            isError: true,
                          );
                          return;
                        }
                        controller.setNearest(
                          location.latitude,
                          location.longitude,
                        );
                      } else {
                        controller.setSort(value);
                      }
                    },
                  ),
                  const SizedBox(height: 20),
                  const _SectionTitle('Producteurs'),
                  SwitchListTile(
                    value: filters.producer,
                    onChanged: controller.setProducer,
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Direct producteur'),
                    subtitle: const Text(
                      'Agriculteurs et éleveurs qui vendent leur production',
                      style: TextStyle(fontSize: 13),
                    ),
                  ),
                  const SizedBox(height: 12),
                  const _SectionTitle('Disponibilité'),
                  SwitchListTile(
                    value: filters.inStock,
                    onChanged: controller.setInStock,
                    contentPadding: EdgeInsets.zero,
                    title: const Text('En stock seulement'),
                  ),
                  SwitchListTile(
                    value: filters.onSale,
                    onChanged: controller.setOnSale,
                    contentPadding: EdgeInsets.zero,
                    title: const Text('En promotion'),
                  ),
                  const SizedBox(height: 20),
                  const _SectionTitle('Devise'),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Toutes'),
                        selected: filters.currency == null,
                        onSelected: (_) => controller.setCurrency(null),
                      ),
                      ChoiceChip(
                        label: const Text('Dollars'),
                        selected: filters.currency == 'USD',
                        onSelected: (_) => controller.setCurrency('USD'),
                      ),
                      ChoiceChip(
                        label: const Text('Francs'),
                        selected: filters.currency == 'CDF',
                        onSelected: (_) => controller.setCurrency('CDF'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  const _SectionTitle('Note du produit'),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Toutes'),
                        selected: filters.minRating == null,
                        onSelected: (_) => controller.setMinRating(null),
                      ),
                      for (final stars in [3, 4])
                        ChoiceChip(
                          label: Text('$stars étoiles et plus'),
                          selected: filters.minRating == stars,
                          onSelected: (_) => controller.setMinRating(stars),
                        ),
                    ],
                  ),
                  if (categories.isNotEmpty) ...[
                    const SizedBox(height: 20),
                    const _SectionTitle('Catégorie'),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        ChoiceChip(
                          label: const Text('Toutes'),
                          selected: filters.categoryId == null,
                          onSelected: (_) => controller.setCategory(null),
                        ),
                        for (final category in categories)
                          ChoiceChip(
                            label: Text(category.name),
                            selected: filters.categoryId == category.id,
                            onSelected: (_) =>
                                controller.setCategory(category.id),
                          ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 28),
                  FilledButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Voir les résultats'),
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

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(
        text,
        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class _SortOptions extends StatelessWidget {
  const _SortOptions({required this.value, required this.onChanged});

  final String value;
  final ValueChanged<String> onChanged;

  static const Map<String, String> _labels = {
    'newest': 'Les plus récents',
    'nearest': 'Les plus proches',
    'popular': 'Les plus demandés',
    'rating': 'Les mieux notés',
    'price_asc': 'Prix croissant',
    'price_desc': 'Prix décroissant',
  };

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final entry in _labels.entries)
          ChoiceChip(
            label: Text(entry.value),
            selected: value == entry.key,
            onSelected: (_) => onChanged(entry.key),
          ),
      ],
    );
  }
}
