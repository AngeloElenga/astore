<?php

/*
|--------------------------------------------------------------------------
| Routes API — AStore
|--------------------------------------------------------------------------
| Ce fichier définit toutes les routes de l'API, préfixées par /api.
| Il est organisé en plusieurs blocs :
|   1. Routes publiques (auth, catalogue)
|   2. Webhooks (paiements, WhatsApp)
|   3. Routes protégées par Sanctum (utilisateurs connectés)
|   4. Sous-groupes par rôle : vendeur, client, admin, livreur
|
| NOTE : les throttles sont nommés (ex: throttle:5,1,login) pour que chaque
| limiteur ait son propre compteur. Sinon, tous les throttle:5,1 partagent
| le même bucket et une attaque sur /login épuiserait aussi /register.
| Voir AppServiceProvider::boot() pour la définition des limiteurs nommés.
*/
use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AddressController;
use App\Http\Controllers\Api\Admin\AdjustmentController;
use App\Http\Controllers\Api\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\ExchangeRateController as AdminExchangeRateController;
use App\Http\Controllers\Api\Admin\FinanceController;
use App\Http\Controllers\Api\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\Admin\ReviewController as AdminReviewController;
use App\Http\Controllers\Api\Admin\SettingsController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\Dev\PaymentSimulatorController;
use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\Driver\AvailabilityController;
use App\Http\Controllers\Api\Driver\DeliveryController as DriverDeliveryController;
use App\Http\Controllers\Api\Driver\OrderController as DriverOrderController;
use App\Http\Controllers\Api\Driver\ProfileController as DriverProfileController;
use App\Http\Controllers\Api\ExchangeRateController;
use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\LegalController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\OrderDocumentController;
use App\Http\Controllers\Api\PasswordController;
use App\Http\Controllers\Api\PersonalizationController;
use App\Http\Controllers\Api\PhoneVerificationController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProductReviewController;
use App\Http\Controllers\Api\RatingController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\Vendor\OrderController as VendorOrderController;
use App\Http\Controllers\Api\Vendor\ProductController as VendorProductController;
use App\Http\Controllers\Api\Vendor\ProductImageController;
use App\Http\Controllers\Api\Vendor\ProfileController;
use App\Http\Controllers\Api\VendorPublicController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\Webhooks\PaymentWebhookController;
use App\Http\Controllers\Api\Webhooks\WhatsAppWebhookController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| 1. Routes d'authentification (publiques)
|--------------------------------------------------------------------------
| Accessibles sans être connecté.
| Chaque route a son propre limiteur nommé pour éviter le partage de bucket.
*/
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1,register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1,login');
Route::post('/auth/social', [SocialAuthController::class, 'login'])->middleware('throttle:10,1,social');
Route::post('/auth/forgot-password', [PasswordController::class, 'forgot'])->middleware('throttle:10,1,forgot');
Route::post('/auth/reset-password', [PasswordController::class, 'reset'])->middleware('throttle:10,1,reset');
Route::get('/legal/{type}', [LegalController::class, 'show']);

Route::get('/home', [HomeController::class, 'index']);
/*
|--------------------------------------------------------------------------
| 2. Routes publiques du catalogue (produits et catégories)
|--------------------------------------------------------------------------
| Consultation libre, sans authentification.
*/
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{product}', [ProductController::class, 'show']);
Route::get('/products/{product}/reviews', [ProductReviewController::class, 'index']);
Route::get('/vendors/{user}', [VendorProductController::class, 'show']);

/*
|--------------------------------------------------------------------------
| 3. Routes publiques diverses
|--------------------------------------------------------------------------
| Taux de change du jour, webhooks de paiement et WhatsApp.
*/
Route::get('/exchange-rate', [ExchangeRateController::class, 'current']);

// Webhooks : limiteur nommé pour ne pas partager le bucket avec les autres routes
Route::post('/webhooks/payments', [PaymentWebhookController::class, 'handle'])
    ->middleware('throttle:120,1,webhook-pay');

// Webhooks WhatsApp : GET pour la vérification, POST pour les messages entrants
Route::get('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'handle'])
    ->middleware('throttle:120,1,webhook-wa');

/*
|--------------------------------------------------------------------------
| 4. Simulateur de paiement (local/testing uniquement)
|--------------------------------------------------------------------------
| Permet de simuler un paiement sans passer par un vrai prestataire.
| Route désactivée en production.
*/
if (app()->environment('local', 'testing')) {
    Route::post('/dev/payments/{payment}/simulate', [PaymentSimulatorController::class, 'simulate']);
}

/*
|--------------------------------------------------------------------------
| 5. Routes protégées par Sanctum (utilisateur connecté)
|--------------------------------------------------------------------------
| Toutes les routes ci-dessous exigent un token Bearer valide.
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/me/legal/accept', [LegalController::class, 'accept']);
    Route::get('/me/export', [AccountController::class, 'export'])->middleware('throttle:3,60,export');
    Route::delete('/me', [AccountController::class, 'destroy'])->middleware('throttle:5,1,delete-account');
    // --- Profil de l'utilisateur connecté ---
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/me/social', [SocialAuthController::class, 'link'])
        ->middleware('throttle:10,1,social-link');

    Route::patch('/me/password', [PasswordController::class, 'change']);

    // --- Notes et avis par commande ---
    Route::get('/orders/{order}/ratings', [RatingController::class, 'show']);
    Route::post('/orders/{order}/ratings', [RatingController::class, 'store']);

    // --- Notifications ---
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
    Route::patch('/me/notifications', [NotificationController::class, 'settings']);

    // --- Vérification du numéro de téléphone ---
    // Accessible à tout utilisateur connecté, sans restriction de rôle
    Route::post('/me/phone/verification', [PhoneVerificationController::class, 'send']);
    Route::post('/me/phone/verify', [PhoneVerificationController::class, 'verify'])
        ->middleware('throttle:10,1,phone-verify');
    Route::patch('/me/phone', [PhoneVerificationController::class, 'update']);

    Route::get('/me/preferences/categories', [PersonalizationController::class, 'categories']);
    Route::put('/me/preferences/categories', [PersonalizationController::class, 'updateCategories']);
    Route::delete('/me/history', [PersonalizationController::class, 'clearHistory']);
    Route::post('/events', [PersonalizationController::class, 'event'])->middleware('throttle:60,1,events');
    Route::get('/orders/{order}/receipt', [OrderDocumentController::class, 'receipt']);
    Route::get('/orders/{order}/proof-photo', [OrderDocumentController::class, 'proofPhoto']);

    Route::post('/me/devices', [DeviceController::class, 'store'])->middleware('throttle:20,1,devices');
    Route::delete('/me/devices', [DeviceController::class, 'destroy']);
    

    /*
    |----------------------------------------------------------------------
    | 5.1. Espace VENDEUR
    |----------------------------------------------------------------------
    | Réservé aux utilisateurs ayant le rôle "vendeur".
    | scopeBindings() : le modèle est résolu automatiquement depuis l'URL
    | (ex: /products/{product}) en s'assurant qu'il appartient au vendeur.
    */
    Route::middleware(['auth:sanctum', 'role:vendeur', 'terms'])
        ->prefix('vendor')
        ->scopeBindings()
        ->group(function () {

        // --- Gestion des produits ---
        Route::get('/products', [VendorProductController::class, 'index']);
        Route::post('/products', [VendorProductController::class, 'store']);
        Route::get('/products/{product}', [VendorProductController::class, 'show']);
        Route::put('/products/{product}', [VendorProductController::class, 'update']);
        Route::delete('/products/{product}', [VendorProductController::class, 'destroy']);
        Route::post('/products/{product}/images', [ProductImageController::class, 'store']);
        Route::delete('/products/{product}/images/{image}', [ProductImageController::class, 'destroy']);

        // --- Gestion des commandes reçues ---
        Route::get('/orders', [VendorOrderController::class, 'index']);
        Route::get('/orders/{order}', [VendorOrderController::class, 'show']);
        Route::post('/orders/{order}/accept', [VendorOrderController::class, 'accept']);
        Route::post('/orders/{order}/prepare', [VendorOrderController::class, 'prepare']);
        Route::post('/orders/{order}/ready', [VendorOrderController::class, 'ready']);
        Route::post('/orders/{order}/cancel', [VendorOrderController::class, 'cancel']);

        // --- Profil du vendeur ---
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);

        // --- Statistiques vendeur ---
        Route::get('/stats', [StatsController::class, 'vendor']);

        // --- Portefeuille et retraits ---
        // Nécessite un compte validé ET un téléphone vérifié
        Route::middleware('validated', 'phone', 'terms')->group(function () {
            Route::get('/wallet', [WalletController::class, 'show']);
            Route::get('/payouts', [WalletController::class, 'payouts']);
            Route::post('/payouts', [WalletController::class, 'requestPayout'])
                ->middleware('throttle:10,1,payouts');
        });
    });

    /*
    |----------------------------------------------------------------------
    | 5.2. Espace CLIENT
    |----------------------------------------------------------------------
    | Réservé aux utilisateurs ayant le rôle "client".
    */
    Route::middleware('role:client')->group(function () {

        // --- Carnet d'adresses ---
        Route::apiResource('addresses', AddressController::class);

        // --- Commandes ---
        Route::get('/orders', [OrderController::class, 'index']);
        Route::post('/checkouts', [CheckoutController::class, 'store'])->middleware('phone', 'terms');
        Route::get('/checkouts/{checkout}', [CheckoutController::class, 'show']);
        Route::post('/checkouts/{checkout}/payments', [CheckoutController::class, 'pay']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);
    });

    /*
    |----------------------------------------------------------------------
    | 5.3. Espace ADMIN
    |----------------------------------------------------------------------
    | Réservé aux utilisateurs ayant le rôle "admin".
    */
    Route::middleware('role:admin')->prefix('admin')->group(function () {

        // --- Paramètres de la plateforme ---
        Route::get('/settings', [SettingsController::class, 'show']);
        Route::put('/settings', [SettingsController::class, 'update']);

        // --- Gestion des utilisateurs ---
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::get('/users/{user}', [AdminUserController::class, 'show']);
        Route::patch('/users/{user}', [AdminUserController::class, 'update']);

        // --- Statistiques globales ---
        Route::get('/stats', [StatsController::class, 'admin']);

        // --- Commandes (vue admin) ---
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
        Route::post('/orders/{order}/cancel', [AdminOrderController::class, 'cancel']);
        Route::post('/orders/{order}/unassign-driver', [AdminOrderController::class, 'unassignDriver']);

        // --- Taux de change ---
        Route::get('/exchange-rates', [AdminExchangeRateController::class, 'index']);
        Route::post('/exchange-rates', [AdminExchangeRateController::class, 'store']);

        // --- Finance : résumé, retraits, paiements, cautions ---
        Route::get('/finance', [FinanceController::class, 'summary']);
        Route::get('/payouts', [FinanceController::class, 'payouts']);
        Route::post('/payouts/{payout}/retry', [FinanceController::class, 'retryPayout']);
        Route::get('/payments/review', [FinanceController::class, 'paymentsToReview']);
        Route::post('/payments/{payment}/refund', [FinanceController::class, 'refundPayment']);
        Route::post('/drivers/{user}/cash-remittances', [FinanceController::class, 'remitCash']);

        // Gestion de la caution des livreurs
        Route::post('/drivers/{user}/deposit', [FinanceController::class, 'receiveDeposit']);
        Route::post('/drivers/{user}/deposit/deduct', [FinanceController::class, 'deductDeposit']);
        Route::post('/drivers/{user}/deposit/return', [FinanceController::class, 'returnDeposit']);

        // --- Ajustements et remboursements ---
        Route::get('/adjustments', [AdjustmentController::class, 'index']);
        Route::post('/adjustments', [AdjustmentController::class, 'wallet']);
        Route::post('/orders/{order}/refund-after-delivery', [AdjustmentController::class, 'refundDelivered']);

        // --- Modération des notes et avis ---
        Route::get('/ratings', [AdminReviewController::class, 'index']);
        Route::patch('/ratings/{rating}', [AdminReviewController::class, 'updateRating']);
        Route::patch('/product-reviews/{review}', [AdminReviewController::class, 'updateProductReview']);

        Route::get('/categories', [AdminCategoryController::class, 'index']);
        Route::post('/categories', [AdminCategoryController::class, 'store']);
        Route::patch('/categories/{category}', [AdminCategoryController::class, 'update']);
        Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy']);
        Route::get('/products', [AdminProductController::class, 'index']);
        Route::post('/products/{product}/block', [AdminProductController::class, 'block']);
        Route::post('/products/{product}/unblock', [AdminProductController::class, 'unblock']);
        Route::delete('/products/{product}', [AdminProductController::class, 'destroy']);
        Route::post('/legal', [LegalController::class, 'publish']);
    });

    /*
    |----------------------------------------------------------------------
    | 5.4. Espace LIVREUR
    |----------------------------------------------------------------------
    | Réservé aux utilisateurs ayant le rôle "livreur".
    */
    Route::middleware('role:livreur')->prefix('driver')->group(function () {

        // --- Profil du livreur ---
        Route::get('/profile', [DriverProfileController::class, 'show']);
        Route::put('/profile', [DriverProfileController::class, 'update']);

        // --- Statistiques livreur ---
        Route::get('/stats', [StatsController::class, 'driver']);

        // --- Actions nécessitant un livreur validé et un téléphone vérifié ---
        Route::middleware('validated', 'phone', 'terms')->group(function () {

            // Disponibilité et position
            Route::patch('/availability', [AvailabilityController::class, 'update']);
            Route::post('/location', [AvailabilityController::class, 'updateLocation'])
                ->middleware('throttle:30,1,location');

            // Commandes disponibles à récupérer
            Route::get('/orders/available', [DriverOrderController::class, 'available']);
            Route::post('/orders/{order}/claim', [DriverOrderController::class, 'claim']);

            // Livraisons en cours
            Route::get('/deliveries', [DriverDeliveryController::class, 'index']);
            Route::get('/deliveries/{delivery}', [DriverDeliveryController::class, 'show']);
            Route::post('/deliveries/{delivery}/pickup', [DriverDeliveryController::class, 'pickup'])
                ->middleware('throttle:6,1,pickup');
            Route::post('/deliveries/{delivery}/arrived', [DriverDeliveryController::class, 'arrived']);
            Route::post('/deliveries/{delivery}/confirm', [DriverDeliveryController::class, 'confirm'])
                ->middleware('throttle:6,1,confirm');
            Route::post('/deliveries/{delivery}/release', [DriverDeliveryController::class, 'release']);

            Route::post('/deliveries/{delivery}/proof', [DriverDeliveryController::class, 'proof'])->middleware('throttle:10,1,proof');

            Route::get('/orders/{order}/route', [DriverOrderController::class, 'route'])->middleware('throttle:30,1,route');
        });

        // --- Portefeuille et retraits du livreur ---
        Route::get('/wallet', [WalletController::class, 'show']);
        Route::get('/payouts', [WalletController::class, 'payouts']);
        Route::post('/payouts', [WalletController::class, 'requestPayout'])
            ->middleware('throttle:10,1,payouts');
    });
});