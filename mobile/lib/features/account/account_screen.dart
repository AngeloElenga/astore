import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/config.dart';
import '../../core/theme.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';
import '../cart/checkout_providers.dart';

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    final scheme = Theme.of(context).colorScheme;

    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Mon compte')),
        body: EmptyView(
          icon: Icons.person_outline_rounded,
          title: 'Pas encore connecté',
          message: 'Connectez-vous pour commander et suivre vos livraisons.',
          action: Column(
            children: [
              FilledButton(
                onPressed: () => context.push('/connexion'),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(220, 48),
                ),
                child: const Text('Se connecter'),
              ),
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: () => context.push('/inscription'),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(220, 48),
                ),
                child: const Text('Créer un compte'),
              ),
            ],
          ),
        ),
      );
    }

    final addresses = ref.watch(addressesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Mon compte')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Row(
            children: [
              Container(
                width: 58,
                height: 58,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: scheme.primary.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: Text(
                  user.initials,
                  style: TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w700,
                    color: scheme.primary,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user.name,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (user.phone != null)
                      Text(
                        user.phone!,
                        style: TextStyle(
                          fontSize: 13.5,
                          color: scheme.onSurfaceVariant,
                        ),
                      ),
                    if (user.email != null)
                      Text(
                        user.email!,
                        style: TextStyle(
                          fontSize: 13.5,
                          color: scheme.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          if (user.needsPhoneVerification) ...[
            const SizedBox(height: 18),
            _Notice(
              icon: Icons.warning_amber_rounded,
              color: AppColors.warning,
              title: 'Numéro non vérifié',
              message: 'Vérifiez votre numéro pour pouvoir commander.',
              actionLabel: 'Vérifier',
              onAction: () => context.push('/verification-numero'),
            ),
          ],
          const SizedBox(height: 24),
          _Group(
            title: 'Mes adresses',
            children: [
              addresses.when(
                loading: () => const Padding(
                  padding: EdgeInsets.all(16),
                  child: Center(
                    child: SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(strokeWidth: 2.4),
                    ),
                  ),
                ),
                error: (_, _) => const Padding(
                  padding: EdgeInsets.all(16),
                  child: Text('Impossible de lire vos adresses.'),
                ),
                data: (items) => Column(
                  children: [
                    if (items.isEmpty)
                      const Padding(
                        padding: EdgeInsets.fromLTRB(16, 14, 16, 14),
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: Text('Aucune adresse enregistrée.'),
                        ),
                      )
                    else
                      for (final address in items)
                        ListTile(
                          leading: Icon(
                            address.isDefault
                                ? Icons.home_rounded
                                : Icons.place_outlined,
                            color: scheme.primary,
                          ),
                          title: Text(address.label ?? address.street),
                          subtitle: Text(
                            address.label == null
                                ? address.area
                                : '${address.street}, ${address.area}',
                          ),
                        ),
                    ListTile(
                      leading: const Icon(Icons.add_rounded),
                      title: const Text('Ajouter une adresse'),
                      onTap: () => context.push('/adresses/nouvelle'),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _Group(
            title: 'AStore',
            children: [
              ListTile(
                leading: const Icon(Icons.receipt_long_outlined),
                title: const Text('Mes commandes'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => context.go('/commandes'),
              ),
              ListTile(
                leading: const Icon(Icons.notifications_none_rounded),
                title: const Text('Notifications'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => context.push('/notifications'),
              ),
              ListTile(
                leading: const Icon(Icons.favorite_border_rounded),
                title: const Text('Mes favoris'),
                subtitle: const Text('Produits et boutiques'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => context.push('/favoris'),
              ),
              ListTile(
                leading: const Icon(Icons.storefront_outlined),
                title: const Text('Toutes les boutiques'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => context.push('/boutiques'),
              ),
              ListTile(
                leading: const Icon(Icons.agriculture_outlined),
                title: const Text('Acheter direct producteur'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => context.push('/recherche?producteur=1'),
              ),
            ],
          ),
          const SizedBox(height: 24),
          OutlinedButton.icon(
            onPressed: () => _signOut(context, ref),
            icon: const Icon(Icons.logout_rounded, size: 20),
            label: const Text('Se déconnecter'),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.destructive,
              side: const BorderSide(color: AppColors.destructive),
            ),
          ),
          const SizedBox(height: 28),
          Center(
            child: Text(
              // Utile pendant la mise au point : on voit tout de suite
              // quel serveur l'application interroge.
              'Serveur : ${AppConfig.apiBaseUrl}',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 11.5, color: scheme.outline),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _signOut(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Se déconnecter ?'),
        content: const Text('Votre panier reste enregistré sur ce téléphone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: FilledButton.styleFrom(minimumSize: const Size(90, 42)),
            child: const Text('Se déconnecter'),
          ),
        ],
      ),
    );

    if (!(confirmed ?? false)) return;
    await ref.read(authControllerProvider.notifier).signOut();
    if (!context.mounted) return;
    showSnack(context, 'À bientôt.');
  }
}

class _Group extends StatelessWidget {
  const _Group({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text(
            title,
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
          ),
        ),
        Card(child: Column(children: children)),
      ],
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({
    required this.icon,
    required this.color,
    required this.title,
    required this.message,
    required this.actionLabel,
    required this.onAction,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String message;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 22),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  message,
                  style: const TextStyle(fontSize: 13, height: 1.35),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          FilledButton(
            onPressed: onAction,
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 38),
              padding: const EdgeInsets.symmetric(horizontal: 14),
              backgroundColor: color,
            ),
            child: Text(actionLabel),
          ),
        ],
      ),
    );
  }
}
