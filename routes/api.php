<?php

/*
|==========================================================================
| ROUTES API — AStore
|==========================================================================
|
| Organisation générale (du plus ouvert au plus fermé) :
|
|   1. PUBLIC          → aucune authentification
|   2. AUTHENTIFIÉ     → auth:sanctum, tous rôles confondus
|   3. VENDEUR         → auth:sanctum + role:vendeur
|   4. CLIENT          → auth:sanctum + role:client
|   5. ADMIN           → auth:sanctum + role:admin
|   6. LIVREUR         → auth:sanctum + role:livreur
|   7. DEV             → uniquement en local/testing
|
| Conventions :
|   - Les routes PUBLIQUES sont déclarées en premier (pas de middleware lourd).
|   - Les routes AUTHENTIFIÉES sont regroupées sous auth:sanctum.
|   - Chaque sous-groupe de rôle est isolé pour éviter qu'une route fuite
|     vers un autre rôle par erreur.
|   - Les throttles sont NOMMÉS (3ᵉ argument) pour avoir un bucket distinct
|     par route. Sinon /login et /register partagent le même compteur.
|     → Déclaration obligatoire dans AppServiceProvider::boot().
|   - Middleware 'terms' = l'utilisateur a accepté les CGU.
|   - Middleware 'phone' = le numéro de téléphone est vérifié.
|   - Middleware 'validated' = le compte a été validé par un admin.
|
| Préfixe global : /api (défini dans bootstrap/app.php).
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
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\ClaimController;
use App\Http\Controllers\Api\Dev\PaymentSimulatorController;
use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\Driver\AvailabilityController;
use App\Http\Controllers\Api\Driver\DeliveryController as DriverDeliveryController;
use App\Http\Controllers\Api\Driver\OrderController as DriverOrderController;
use App\Http\Controllers\Api\Driver\ProfileController as DriverProfileController;
use App\Http\Controllers\Api\EmailVerificationController;
use App\Http\Controllers\Api\ExchangeRateController;
use App\Http\Controllers\Api\FavoriteController;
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
use App\Http\Controllers\Api\PromoCodeController;
use App\Http\Controllers\Api\RatingController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\StockAlertController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\Vendor\OrderController as VendorOrderController;
use App\Http\Controllers\Api\Vendor\ProductController as VendorProductController;
use App\Http\Controllers\Api\Vendor\ProductImageController;
use App\Http\Controllers\Api\Vendor\ProfileController;
use App\Http\Controllers\Api\Vendor\ReportController;
use App\Http\Controllers\Api\VendorPublicController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\Webhooks\PaymentWebhookController;
use App\Http\Controllers\Api\Webhooks\WhatsAppWebhookController;
use App\Services\PlatformSettings;
use Illuminate\Support\Facades\Route;

/*
|==========================================================================
| 1. ROUTES PUBLIQUES
|==========================================================================
| Aucune authentification requise.
| Un throttle nommé limite les abus (brute-force, scraping).
*/

// --- 1.1 Authentification ---
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1,register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1,login');
Route::post('/auth/social', [SocialAuthController::class, 'login'])->middleware('throttle:10,1,social');
Route::post('/auth/forgot-password', [PasswordController::class, 'forgot'])->middleware('throttle:10,1,forgot');
Route::post('/auth/reset-password', [PasswordController::class, 'reset'])->middleware('throttle:10,1,reset');
Route::post('/auth/otp/request', [AuthController::class, 'requestLoginCode'])->middleware('throttle:10,1,otp-request');
Route::post('/auth/otp/login', [AuthController::class, 'loginWithCode'])->middleware('throttle:10,1,otp-login');
Route::post('/auth/2fa', [TwoFactorController::class, 'challenge'])->middleware('throttle:5,1,two-factor');

// --- 1.2 Catalogue (lecture seule) ---
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);
Route::get('/categories/{category}/attributes', [\App\Http\Controllers\Api\Admin\CategoryAttributeController::class, 'index']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{product}', [ProductController::class, 'show']);
Route::get('/products/{product}/share.jpg', [ProductController::class, 'shareImage'])->middleware('throttle:120,1,share-image');
Route::get('/products/{product}/reviews', [ProductReviewController::class, 'index']);
Route::get('/vendors/{user}', [VendorPublicController::class, 'show']);
// Route::get('/vendors', [VendorPublicController::class, 'index']);

Route::get('/features', fn (PlatformSettings $s) => response()->json($s->all()['features'] ?? []));

// --- 1.3 Accueil personnalisé public ---
// (recommandations "Pour vous" si connecté, sinon populaires)
Route::get('/home', [HomeController::class, 'index']);

// --- 1.4 Légal ---
Route::get('/legal/{type}', [LegalController::class, 'show']);

// --- 1.5 Taux de change ---
Route::get('/exchange-rate', [ExchangeRateController::class, 'current']);

// --- 1.6 Webhooks (appelés par des services externes, pas par le frontend) ---
Route::post('/webhooks/payments', [PaymentWebhookController::class, 'handle'])
    ->middleware('throttle:120,1,webhook-pay');
Route::get('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'handle'])
    ->middleware('throttle:120,1,webhook-wa');

/*
|==========================================================================
| 2. ROUTES AUTHENTIFIÉES (tous rôles)
|==========================================================================
| L'utilisateur est connecté (token Sanctum valide), mais son rôle
| n'importe pas encore. Ces routes concernent le compte lui-même.
*/
Route::middleware('auth:sanctum')->group(function () {

    // --- 2.1 Profil et sécurité du compte ---
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/me/social', [SocialAuthController::class, 'link'])
        ->middleware('throttle:10,1,social-link');
    Route::patch('/me/password', [PasswordController::class, 'change']);
    Route::patch('/me/profile', [AuthController::class, 'updateProfile']);
    Route::post('/me/avatar', [AuthController::class, 'updateAvatar'])->middleware('throttle:10,1,avatar');

    // --- 2.2 Suppression / export du compte (RGPD) ---
    Route::get('/me/export', [AccountController::class, 'export'])->middleware('throttle:3,60,export');
    Route::delete('/me', [AccountController::class, 'destroy'])->middleware('throttle:5,1,delete-account');

    // --- 2.3 Consentement légal (CGU / confidentialité) ---
    Route::post('/me/legal/accept', [LegalController::class, 'accept']);

    // --- 2.4 Vérification du téléphone ---
    // Accessible à tous car la vérification est nécessaire avant certaines actions
    Route::post('/me/phone/verification', [PhoneVerificationController::class, 'send']);
    Route::post('/me/phone/verify', [PhoneVerificationController::class, 'verify'])
        ->middleware('throttle:10,1,phone-verify');
    Route::patch('/me/phone', [PhoneVerificationController::class, 'update']);

    // Directement dans auth:sanctum (pas dans le groupe admin : il faut pouvoir l'activer)
    Route::post('/me/2fa/setup', [TwoFactorController::class, 'setup'])->middleware('throttle:5,1,two-factor-setup');
    Route::post('/me/2fa/confirm', [TwoFactorController::class, 'confirm'])->middleware('throttle:10,1,two-factor-confirm');
    Route::delete('/me/2fa', [TwoFactorController::class, 'disable']);

    Route::post('/me/email/verification', [EmailVerificationController::class, 'send']);
    Route::post('/me/email/verify', [EmailVerificationController::class, 'verify'])->middleware('throttle:10,1,email-verify');
    Route::patch('/me/email', [EmailVerificationController::class, 'update'])->middleware('throttle:5,1,email-change');

    // --- 2.5 Notifications ---
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
    Route::patch('/me/notifications', [NotificationController::class, 'settings']);

    // --- 2.6 Appareils (push notifications) ---
    Route::post('/me/devices', [DeviceController::class, 'store'])->middleware('throttle:20,1,devices');
    Route::delete('/me/devices', [DeviceController::class, 'destroy']);

    // --- 2.7 Personnalisation (recommandations, historique) ---
    Route::get('/me/preferences/categories', [PersonalizationController::class, 'categories']);
    Route::put('/me/preferences/categories', [PersonalizationController::class, 'updateCategories']);
    Route::delete('/me/history', [PersonalizationController::class, 'clearHistory']);
    Route::post('/events', [PersonalizationController::class, 'event'])->middleware('throttle:60,1,events');

    // --- 2.8 Notes et avis (liés à une commande) ---
    // Le client note vendeur/livreur après livraison ; le contrôleur vérifie l'appartenance.
    Route::get('/orders/{order}/ratings', [RatingController::class, 'show']);
    Route::post('/orders/{order}/ratings', [RatingController::class, 'store']);

    // --- 2.9 Documents de commande ---
    Route::get('/orders/{order}/receipt', [OrderDocumentController::class, 'receipt']);
    Route::get('/orders/{order}/proof-photo', [OrderDocumentController::class, 'proofPhoto']);

    // Directement dans auth:sanctum (client, boutique et admin)
    Route::get('/claims/{claim}/photos/{index}', [\App\Http\Controllers\Api\ClaimController::class, 'photo'])->whereNumber('index');

    /*
    |======================================================================
    | 3. ESPACE VENDEUR
    |======================================================================
    | rôle: vendeur
    | terms : CGU acceptées (obligatoire avant de vendre)
    | scopeBindings() : garantit que {product}, {order}, etc. appartiennent
    |                   bien au vendeur connecté.
    */
    Route::middleware(['role:vendeur', 'terms'])
        ->prefix('vendor')
        ->scopeBindings()
        ->group(function () {

        // --- 3.1 Produits ---
        Route::get('/products', [VendorProductController::class, 'index']);
        Route::post('/products', [VendorProductController::class, 'store']);
        Route::get('/products/{product}', [VendorProductController::class, 'show']);
        Route::put('/products/{product}', [VendorProductController::class, 'update']);
        Route::delete('/products/{product}', [VendorProductController::class, 'destroy']);
        Route::post('/products/{product}/images', [ProductImageController::class, 'store']);
        Route::delete('/products/{product}/images/{image}', [ProductImageController::class, 'destroy']);

        // --- 3.2 Commandes reçues ---
        Route::get('/orders', [VendorOrderController::class, 'index']);
        Route::get('/orders/{order}', [VendorOrderController::class, 'show']);
        Route::post('/orders/{order}/accept', [VendorOrderController::class, 'accept']);
        Route::post('/orders/{order}/prepare', [VendorOrderController::class, 'prepare']);
        Route::post('/orders/{order}/ready', [VendorOrderController::class, 'ready']);
        Route::post('/orders/{order}/cancel', [VendorOrderController::class, 'cancel']);

        // --- 3.3 Profil et stats ---
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);
        Route::post('/profile/logo', [ProfileController::class, 'uploadLogo'])->middleware('throttle:20,1,shop-images');
        Route::post('/profile/banners', [ProfileController::class, 'uploadBanners'])->middleware('throttle:20,1,shop-images');
        Route::delete('/profile/banners/{index}', [ProfileController::class, 'deleteBanner'])->whereNumber('index');
        Route::get('/stats', [StatsController::class, 'vendor']);

        // --- 3.4 Portefeuille et retraits ---
        // Exige en plus : compte validé + téléphone vérifié + CGU
        Route::middleware(['validated', 'phone', 'terms'])->group(function () {
            Route::get('/wallet', [WalletController::class, 'show']);
            Route::get('/payouts', [WalletController::class, 'payouts']);
            Route::post('/payouts', [WalletController::class, 'requestPayout'])
                ->middleware('throttle:10,1,payouts');
        });

        Route::get('/reports/sales', [ReportController::class, 'sales'])
            ->middleware('throttle:10,1,sales-report');

        Route::get('claims', [ClaimController::class, 'vendorIndex']);
        Route::post('claims/{claim}/respond', [ClaimController::class, 'vendorRespond']);

        // Dans le groupe vendeur (préfixe vendor déjà présent)
        Route::get('/promo-codes', [PromoCodeController::class, 'index']);
        Route::post('/promo-codes', [PromoCodeController::class, 'store'])->middleware('throttle:20,1,promo-create');
        Route::patch('/promo-codes/{promoCode}', [PromoCodeController::class, 'update']);
        Route::delete('/promo-codes/{promoCode}', [PromoCodeController::class, 'destroy']);
    });

    /*
    |======================================================================
    | 4. ESPACE CLIENT
    |======================================================================
    | rôle: client
    */
    Route::middleware('role:client')->group(function () {

        // --- 4.1 Adresses ---
        Route::apiResource('addresses', AddressController::class);

        // --- 4.2 Commandes et paiement ---
        // 'phone' + 'terms' obligatoires pour créer un checkout
        Route::get('/orders', [OrderController::class, 'index']);
        Route::post('/checkouts/quote', [CheckoutController::class, 'quote'])
            ->middleware(['phone', 'terms', 'throttle:10,1,quote']);
        Route::post('/checkouts', [CheckoutController::class, 'store'])->middleware(['phone', 'terms']);
        Route::get('/checkouts/{checkout}', [CheckoutController::class, 'show']);
        Route::post('/checkouts/{checkout}/payments', [CheckoutController::class, 'pay']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);

        Route::get('/me/stats', [StatsController::class, 'client']);
        Route::get('/me/favorites', [FavoriteController::class, 'index']);
        Route::get('/me/favorites/ids', [FavoriteController::class, 'ids']);
        Route::put('/me/favorites/{product}', [FavoriteController::class, 'store']);
        Route::delete('/me/favorites/{productId}', [FavoriteController::class, 'destroy'])->whereNumber('productId');

        Route::get('/me/stock-alerts/ids', [StockAlertController::class, 'ids']);
        Route::put('/products/{product}/stock-alert', [StockAlertController::class, 'store']);
        Route::delete('/products/{productId}/stock-alert', [StockAlertController::class, 'destroy'])->whereNumber('productId');

        Route::get('/orders/{order}/claim', [\App\Http\Controllers\Api\ClaimController::class, 'show']);
        Route::post('/orders/{order}/claims', [\App\Http\Controllers\Api\ClaimController::class, 'store'])
            ->middleware(['feature:claims', 'throttle:5,1,claims']);
    });

    /*
    |======================================================================
    | 5. ESPACE ADMIN
    |======================================================================
    | rôle: admin
    | Toutes les routes sont préfixées /admin.
    */
    Route::middleware('role:admin')->prefix('admin')->group(function () {

        // --- 5.1 Paramètres ---
        Route::get('/settings', [SettingsController::class, 'show']);
        Route::put('/settings', [SettingsController::class, 'update']);

        // --- 5.2 Utilisateurs ---
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::get('/users/{user}', [AdminUserController::class, 'show']);
        Route::patch('/users/{user}', [AdminUserController::class, 'update']);
        Route::get('/users/{user}/id-document', [UserController::class, 'idDocument']);

        // --- 5.3 Statistiques ---
        Route::get('/stats', [StatsController::class, 'admin']);

        // --- 5.4 Commandes ---
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
        Route::post('/orders/{order}/cancel', [AdminOrderController::class, 'cancel']);
        Route::post('/orders/{order}/unassign-driver', [AdminOrderController::class, 'unassignDriver']);

        // --- 5.5 Taux de change ---
        Route::get('/exchange-rates', [AdminExchangeRateController::class, 'index']);
        Route::post('/exchange-rates', [AdminExchangeRateController::class, 'store']);

        // --- 5.6 Finance ---
        Route::get('/finance', [FinanceController::class, 'summary']);
        Route::get('/payouts', [FinanceController::class, 'payouts']);
        Route::post('/payouts/{payout}/retry', [FinanceController::class, 'retryPayout']);
        Route::get('/payments/review', [FinanceController::class, 'paymentsToReview']);
        Route::post('/payments/{payment}/refund', [FinanceController::class, 'refundPayment']);
        Route::post('/drivers/{user}/cash-remittances', [FinanceController::class, 'remitCash']);

        // --- 5.7 Cautions livreurs ---
        Route::post('/drivers/{user}/deposit', [FinanceController::class, 'receiveDeposit']);
        Route::post('/drivers/{user}/deposit/deduct', [FinanceController::class, 'deductDeposit']);
        Route::post('/drivers/{user}/deposit/return', [FinanceController::class, 'returnDeposit']);
        Route::get('/drivers/{user}/money', [FinanceController::class, 'driverMoney']);

        // --- 5.8 Ajustements et remboursements ---
        Route::get('/adjustments', [AdjustmentController::class, 'index']);
        Route::post('/adjustments', [AdjustmentController::class, 'wallet']);
        Route::post('/orders/{order}/refund-after-delivery', [AdjustmentController::class, 'refundDelivered']);

        // --- 5.9 Modération des avis ---
        Route::get('/ratings', [AdminReviewController::class, 'index']);
        Route::patch('/ratings/{rating}', [AdminReviewController::class, 'updateRating']);
        Route::patch('/product-reviews/{review}', [AdminReviewController::class, 'updateProductReview']);

        // --- 5.10 Modération du catalogue ---
        Route::get('/categories', [AdminCategoryController::class, 'index']);
        Route::post('/categories', [AdminCategoryController::class, 'store']);
        Route::patch('/categories/{category}', [AdminCategoryController::class, 'update']);
        Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy']);
        Route::post('/categories/{category}/attributes', [\App\Http\Controllers\Api\Admin\CategoryAttributeController::class, 'store']);
        Route::patch('/category-attributes/{attribute}', [\App\Http\Controllers\Api\Admin\CategoryAttributeController::class, 'update']);
        Route::delete('/category-attributes/{attribute}', [\App\Http\Controllers\Api\Admin\CategoryAttributeController::class, 'destroy']);

        Route::get('/products', [AdminProductController::class, 'index']);
        Route::post('/products/{product}/block', [AdminProductController::class, 'block']);
        Route::post('/products/{product}/unblock', [AdminProductController::class, 'unblock']);
        Route::delete('/products/{product}', [AdminProductController::class, 'destroy']);

        // --- 5.11 Publication des documents légaux ---
        Route::post('/legal', [LegalController::class, 'publish']);

        Route::get('claims', [ClaimController::class, 'adminIndex']);
        Route::post('claims/{claim}/resolve', [ClaimController::class, 'resolve']);

        // Dans le groupe vendeur (préfixe vendor déjà présent)
        Route::get('/promo-codes', [PromoCodeController::class, 'index']);
        Route::post('/promo-codes', [PromoCodeController::class, 'store'])->middleware('throttle:20,1,promo-create');
        Route::patch('/promo-codes/{promoCode}', [PromoCodeController::class, 'update']);
        Route::delete('/promo-codes/{promoCode}', [PromoCodeController::class, 'destroy']);
    });

    /*
    |======================================================================
    | 6. ESPACE LIVREUR
    |======================================================================
    | rôle: livreur
    | Toutes les routes sont préfixées /driver.
    */
    Route::middleware('role:livreur')->prefix('driver')->group(function () {

        // --- 6.1 Profil et stats (accessibles dès la connexion) ---
        Route::get('/profile', [DriverProfileController::class, 'show']);
        Route::put('/profile', [DriverProfileController::class, 'update']);
        Route::get('/stats', [StatsController::class, 'driver']);

        // --- 6.2 Actions opérationnelles ---
        // Exige : compte validé + téléphone vérifié + CGU
        Route::middleware(['validated', 'phone', 'terms'])->group(function () {

            // Disponibilité et position
            Route::patch('/availability', [AvailabilityController::class, 'update']);
            Route::post('/location', [AvailabilityController::class, 'updateLocation'])
                ->middleware('throttle:30,1,location');

            // Commandes disponibles à récupérer
            Route::get('/orders/available', [DriverOrderController::class, 'available']);
            Route::post('/orders/{order}/claim', [DriverOrderController::class, 'claim']);
            Route::get('/orders/{order}/route', [DriverOrderController::class, 'route'])
                ->middleware('throttle:30,1,route');

            // Livraisons en cours
            Route::get('/deliveries', [DriverDeliveryController::class, 'index']);
            Route::get('/deliveries/{delivery}', [DriverDeliveryController::class, 'show']);
            Route::post('/deliveries/{delivery}/pickup', [DriverDeliveryController::class, 'pickup'])
                ->middleware('throttle:6,1,pickup');
            Route::post('/deliveries/{delivery}/arrived', [DriverDeliveryController::class, 'arrived']);
            Route::post('/deliveries/{delivery}/confirm', [DriverDeliveryController::class, 'confirm'])
                ->middleware('throttle:6,1,confirm');
            Route::post('/deliveries/{delivery}/release', [DriverDeliveryController::class, 'release']);
            Route::post('/deliveries/{delivery}/proof', [DriverDeliveryController::class, 'proof'])
                ->middleware('throttle:10,1,proof');
        });

        // --- 6.3 Portefeuille et retraits ---
        Route::get('/wallet', [WalletController::class, 'show']);
        Route::get('/payouts', [WalletController::class, 'payouts']);
        Route::post('/payouts', [WalletController::class, 'requestPayout'])
            ->middleware('throttle:10,1,payouts');
    });
});

/*
|==========================================================================
| 7. ROUTES DE DÉVELOPPEMENT (local/testing uniquement)
|==========================================================================
| Désactivées en production. Ne pas déployer en prod.
*/
if (app()->environment('local', 'testing')) {
    Route::post('/dev/payments/{payment}/simulate', [PaymentSimulatorController::class, 'simulate']);
}