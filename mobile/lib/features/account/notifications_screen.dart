import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/formats.dart';
import '../../models/json.dart';
import '../../models/paginated.dart';
import '../../services/providers.dart';
import '../../widgets/state_views.dart';
import '../auth/auth_controller.dart';

/// Une notification du compte (`GET /notifications`).
class AppNotification {
  const AppNotification({
    required this.id,
    required this.title,
    this.body,
    this.readAt,
    this.createdAt,
    this.orderId,
  });

  final String id;
  final String title;
  final String? body;
  final DateTime? readAt;
  final DateTime? createdAt;
  final int? orderId;

  bool get isUnread => readAt == null;

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    final data = Json.map(json['data']);
    return AppNotification(
      id: Json.textOr(json['id'], ''),
      title: Json.text(json['title']) ??
          Json.textOr(data['title'], 'Notification'),
      body: Json.text(json['body']) ?? Json.text(data['message']),
      readAt: Json.date(json['readAt']) ?? Json.date(json['read_at']),
      createdAt: Json.date(json['createdAt']) ?? Json.date(json['created_at']),
      orderId: Json.integer(json['orderId']) ?? Json.integer(data['order_id']),
    );
  }
}

final notificationsProvider =
    FutureProvider<Paginated<AppNotification>>((ref) async {
  // Rechargée à la connexion comme à la déconnexion.
  final user = ref.watch(currentUserProvider);
  if (user == null) return Paginated.empty<AppNotification>();

  final json =
      await ref.watch(apiClientProvider).get<dynamic>('/notifications');
  return Paginated.fromJson(json, AppNotification.fromJson);
});

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    final notifications = ref.watch(notificationsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          if (user != null)
            TextButton(
              onPressed: () async {
                await ref
                    .read(apiClientProvider)
                    .post<dynamic>('/notifications/read-all');
                ref.invalidate(notificationsProvider);
              },
              child: const Text('Tout lire'),
            ),
          const SizedBox(width: 4),
        ],
      ),
      body: user == null
          ? EmptyView(
              icon: Icons.notifications_none_rounded,
              title: 'Connectez-vous',
              message: 'Vos notifications apparaîtront ici.',
              action: FilledButton(
                onPressed: () => context.push('/connexion'),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(200, 48),
                ),
                child: const Text('Se connecter'),
              ),
            )
          : notifications.when(
              loading: () => const LoadingView(),
              error: (error, _) => ErrorView(
                error: error,
                onRetry: () => ref.invalidate(notificationsProvider),
              ),
              data: (page) {
                if (page.isEmpty) {
                  return const EmptyView(
                    icon: Icons.notifications_none_rounded,
                    title: 'Aucune notification',
                    message: 'Vous serez prévenu de l\'avancée de vos commandes.',
                  );
                }

                return RefreshIndicator(
                  onRefresh: () async {
                    ref.invalidate(notificationsProvider);
                    await ref.read(notificationsProvider.future);
                  },
                  child: ListView.separated(
                    itemCount: page.items.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (context, index) {
                      final item = page.items[index];
                      return ListTile(
                        leading: Icon(
                          item.isUnread
                              ? Icons.circle_notifications_rounded
                              : Icons.notifications_none_rounded,
                          color: item.isUnread
                              ? Theme.of(context).colorScheme.primary
                              : Theme.of(context).colorScheme.outline,
                        ),
                        title: Text(
                          item.title,
                          style: TextStyle(
                            fontWeight: item.isUnread
                                ? FontWeight.w700
                                : FontWeight.w500,
                            fontSize: 14.5,
                          ),
                        ),
                        subtitle: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (item.body != null) Text(item.body!),
                            Text(
                              Formats.relative(item.createdAt),
                              style: const TextStyle(fontSize: 12),
                            ),
                          ],
                        ),
                        onTap: item.orderId == null
                            ? null
                            : () => context.push('/commandes/${item.orderId}'),
                      );
                    },
                  ),
                );
              },
            ),
    );
  }
}
