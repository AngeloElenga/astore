import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'app_shell.dart';
import 'features/account/account_screen.dart';
import 'features/account/notifications_screen.dart';
import 'features/auth/auth_controller.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/register_screen.dart';
import 'features/auth/verify_phone_screen.dart';
import 'features/cart/address_form_screen.dart';
import 'features/cart/cart_screen.dart';
import 'features/cart/checkout_screen.dart';
import 'features/cart/payment_status_screen.dart';
import 'features/catalog/home_screen.dart';
import 'features/catalog/product_detail_screen.dart';
import 'features/catalog/product_list_screen.dart';
import 'features/catalog/shops_screen.dart';
import 'features/catalog/vendor_screen.dart';
import 'features/driver/active_delivery_screen.dart';
import 'features/driver/available_orders_screen.dart';
import 'features/driver/driver_deliveries_screen.dart';
import 'features/driver/driver_shell.dart';
import 'features/favorites/favorites_screen.dart';
import 'features/orders/order_detail_screen.dart';
import 'features/orders/orders_screen.dart';
import 'features/orders/tracking_map_screen.dart';

/// Écrans qui demandent un compte connecté.
const Set<String> _protectedPrefixes = {
  '/commander',
  '/favoris',
  '/paiement',
  '/adresses',
  '/verification-numero',
};

/// Écrans d'authentification : inutiles quand on est déjà connecté.
const Set<String> _authPrefixes = {'/connexion', '/inscription'};

/// L'espace livreur. Un client n'y a rien à faire, et inversement.
const String _driverHome = '/livreur';

/// Écrans ouverts aux deux rôles : la vérification du numéro concerne
/// tout le monde, et un livreur doit pouvoir se déconnecter.
const Set<String> _sharedPrefixes = {'/verification-numero', '/notifications'};

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = _AuthRefresh(ref);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    initialLocation: '/',
    refreshListenable: refresh,
    debugLogDiagnostics: kDebugMode,
    redirect: (context, state) {
      final signedIn = ref.read(currentUserProvider) != null;
      final path = state.matchedLocation;

      final needsAuth =
          _protectedPrefixes.any((prefix) => path.startsWith(prefix));
      if (needsAuth && !signedIn) return '/connexion';

      final isDriver = ref.read(currentUserProvider)?.isDriver ?? false;
      final isAuthScreen =
          _authPrefixes.any((prefix) => path.startsWith(prefix));

      // Après connexion, chacun arrive chez lui.
      if (isAuthScreen && signedIn) return isDriver ? _driverHome : '/';

      final isShared = _sharedPrefixes.any((prefix) => path.startsWith(prefix));
      final inDriverSpace = path.startsWith(_driverHome);

      // Un livreur n'a pas de catalogue ni de panier : son application
      // sert à prendre des courses et à les mener au bout.
      if (isDriver && !inDriverSpace && !isShared) return _driverHome;

      // Et un client n'a rien à faire dans l'espace livreur.
      if (!isDriver && inDriverSpace) return '/';

      return null;
    },
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => AppShell(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/',
                builder: (context, state) => const HomeScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/panier',
                builder: (context, state) => const CartScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/commandes',
                builder: (context, state) => const OrdersScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/compte',
                builder: (context, state) => const AccountScreen(),
              ),
            ],
          ),
        ],
      ),

      // Espace livreur
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => DriverShell(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/livreur',
                builder: (context, state) => const AvailableOrdersScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/livreur/livraisons',
                builder: (context, state) => const DriverDeliveriesScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/livreur/compte',
                builder: (context, state) => const AccountScreen(),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/livreur/course/:id',
        builder: (context, state) {
          final id = int.tryParse(state.pathParameters['id'] ?? '');
          if (id == null) return const AvailableOrdersScreen();
          return ActiveDeliveryScreen(deliveryId: id);
        },
      ),

      // Catalogue
      GoRoute(
        path: '/recherche',
        builder: (context, state) {
          final query = state.uri.queryParameters;
          return ProductListScreen(
            initialSearch: query['q'],
            initialCategoryId: int.tryParse(query['categorie'] ?? ''),
            initialSort: query['tri'],
            producerOnly: query['producteur'] == '1',
          );
        },
      ),
      GoRoute(
        path: '/produit/:id',
        builder: (context, state) {
          final id = int.tryParse(state.pathParameters['id'] ?? '');
          if (id == null) return const HomeScreen();
          return ProductDetailScreen(productId: id);
        },
      ),
      GoRoute(
        path: '/boutiques',
        builder: (context, state) => const ShopsScreen(),
      ),
      GoRoute(
        path: '/favoris',
        builder: (context, state) => const FavoritesScreen(),
      ),
      GoRoute(
        path: '/boutique/:id',
        builder: (context, state) {
          final id = int.tryParse(state.pathParameters['id'] ?? '');
          if (id == null) return const HomeScreen();
          return VendorScreen(vendorId: id);
        },
      ),

      // Commande et paiement
      GoRoute(
        path: '/commander',
        builder: (context, state) => const CheckoutScreen(),
      ),
      GoRoute(
        path: '/paiement/:id',
        builder: (context, state) => PaymentStatusScreen(
          checkoutId: state.pathParameters['id'] ?? '',
        ),
      ),
      GoRoute(
        path: '/adresses/nouvelle',
        builder: (context, state) => const AddressFormScreen(),
      ),

      // Commandes
      GoRoute(
        path: '/commandes/:id',
        builder: (context, state) {
          final id = int.tryParse(state.pathParameters['id'] ?? '');
          if (id == null) return const OrdersScreen();
          return OrderDetailScreen(orderId: id);
        },
        routes: [
          GoRoute(
            path: 'suivi',
            builder: (context, state) {
              final id = int.tryParse(state.pathParameters['id'] ?? '');
              if (id == null) return const OrdersScreen();
              return TrackingMapScreen(orderId: id);
            },
          ),
        ],
      ),

      // Compte
      GoRoute(
        path: '/notifications',
        builder: (context, state) => const NotificationsScreen(),
      ),

      // Authentification
      GoRoute(
        path: '/connexion',
        builder: (context, state) => const LoginScreen(),
        routes: [
          GoRoute(
            path: 'code',
            builder: (context, state) => const OtpLoginScreen(),
          ),
          GoRoute(
            path: '2fa',
            builder: (context, state) => TwoFactorScreen(
              challenge: state.extra is String ? state.extra as String : '',
            ),
          ),
          GoRoute(
            path: 'mot-de-passe-oublie',
            builder: (context, state) => const ForgotPasswordScreen(),
          ),
        ],
      ),
      GoRoute(
        path: '/inscription',
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/verification-numero',
        builder: (context, state) => const VerifyPhoneScreen(),
      ),
    ],
  );
});

/// Fait relire les redirections à go_router quand la connexion change.
class _AuthRefresh extends ChangeNotifier {
  _AuthRefresh(Ref ref) {
    _subscription = ref.listen<Object?>(
      currentUserProvider,
      (_, _) => notifyListeners(),
    );
  }

  late final ProviderSubscription<Object?> _subscription;

  @override
  void dispose() {
    _subscription.close();
    super.dispose();
  }
}
