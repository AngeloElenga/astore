import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../widgets/state_views.dart';
import '../favorites/shop_card_tile.dart';
import 'catalog_providers.dart';

/// Annuaire des boutiques : on les parcourt, on les suit.
class ShopsScreen extends ConsumerStatefulWidget {
  const ShopsScreen({super.key});

  @override
  ConsumerState<ShopsScreen> createState() => _ShopsScreenState();
}

class _ShopsScreenState extends ConsumerState<ShopsScreen> {
  final _search = TextEditingController();
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  void _onChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 420), () {
      ref.read(shopSearchProvider.notifier).set(value);
    });
  }

  @override
  Widget build(BuildContext context) {
    final shops = ref.watch(shopsProvider);

    return Scaffold(
      appBar: AppBar(
        title: TextField(
          controller: _search,
          textInputAction: TextInputAction.search,
          onChanged: _onChanged,
          onSubmitted: (value) {
            _debounce?.cancel();
            ref.read(shopSearchProvider.notifier).set(value);
          },
          decoration: InputDecoration(
            hintText: 'Rechercher une boutique',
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
                      ref.read(shopSearchProvider.notifier).set('');
                    },
                    icon: const Icon(Icons.close_rounded, size: 20),
                  ),
          ),
        ),
      ),
      body: shops.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorView(
          error: error,
          onRetry: () => ref.invalidate(shopsProvider),
        ),
        data: (page) {
          if (page.isEmpty) {
            return const EmptyView(
              icon: Icons.storefront_outlined,
              title: 'Aucune boutique trouvée',
              message: 'Essayez un autre mot.',
            );
          }

          return RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(shopsProvider);
              await ref.read(shopsProvider.future);
            },
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
              itemCount: page.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, index) =>
                  ShopCardTile(shop: page.items[index]),
            ),
          );
        },
      ),
    );
  }
}
