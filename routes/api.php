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
use App\Http\Controllers\Api\Admin\AuditController;
use App\Http\Controllers\Api\Admin\CategoryAttributeController;
use App\Http\Controllers\Api\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\ExchangeRateController as AdminExchangeRateController;
use App\Http\Controllers\Api\Admin\FinanceController;
use App\Http\Controllers\Api\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\Admin\ReviewController as AdminReviewController;
use App\Http\Controllers\Api\Admin\SettingsController;
use App\Http\Controllers\Api\Admin\SystemHealthController;
use App\Http\Controllers\Api\Admin\TeamController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AssistantController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\ClaimController;
use App\Http\Controllers\Api\ClientErrorController;
use App\Http\Controllers\Api\ContactMessageController;
use App\Http\Controllers\Api\DeliveryPassController;
use App\Http\Controllers\Api\Dev\PaymentSimulatorController;
use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\Driver\AvailabilityController;
use App\Http\Controllers\Api\Driver\DeliveryController as DriverDeliveryController;
use App\Http\Controllers\Api\Driver\MoneyController;
use App\Http\Controllers\Api\Driver\OrderController as DriverOrderController;
use App\Http\Controllers\Api\Driver\ProfileController as DriverProfileController;
use App\Http\Controllers\Api\Driver\WorkSettingsController;
use App\Http\Controllers\Api\EmailVerificationController;
use App\Http\Controllers\Api\ExchangeRateController;
use App\Http\Controllers\Api\ExpressCheckoutController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\FavoriteVendorController;
use App\Http\Controllers\Api\GroupBuyController;
use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\LegalController;
use App\Http\Controllers\Api\LoyaltyController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\OrderDocumentController;
use App\Http\Controllers\Api\PasswordController;
use App\Http\Controllers\Api\PersonalizationController;
use App\Http\Controllers\Api\PhoneVerificationController;
use App\Http\Controllers\Api\PriceOfferController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProductReviewController;
use App\Http\Controllers\Api\PromoCodeController;
use App\Http\Controllers\Api\PublicInfoController;
use App\Http\Controllers\Api\RatingController;
use App\Http\Controllers\Api\ReferralController;
use App\Http\Controllers\Api\SidebarCountsController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\StockAlertController;
use App\Http\Controllers\Api\TeamAlertController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\Vendor\OrderController as VendorOrderController;
use App\Http\Controllers\Api\Vendor\ProductController as VendorProductController;
use App\Http\Controllers\Api\Vendor\ProductImageController;
use App\Http\Controllers\Api\Vendor\ProductImportController;
use App\Http\Controllers\Api\Vendor\ProfileController;
use App\Http\Controllers\Api\Vendor\ReportController;
use App\Http\Controllers\Api\Vendor\ReviewController;
use App\Http\Controllers\Api\Vendor\StaffController;
use App\Http\Controllers\Api\Vendor\SubscriptionController;
use App\Http\Controllers\Api\Vendor\VerificationController;
use App\Http\Controllers\Api\VendorPublicController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\Webhooks\PawaPayWebhookController;
use App\Http\Controllers\Api\Webhooks\PaymentWebhookController;
use App\Http\Controllers\Api\Webhooks\WhatsAppWebhookController;
use App\Http\Controllers\Api\WishlistController;
use App\Services\DriverLevelService;
use App\Services\PlatformSettings;
use App\Services\SubscriptionService;
use App\Services\SurgeService;
use App\Support\Communes;
use Illuminate\Http\Request;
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

// Commander sans compte (numéro confirmé par code)
Route::middleware('feature:guest_checkout')->group(function () {
    Route::post('/auth/express/request', [ExpressCheckoutController::class, 'request'])->middleware('throttle:5,1,express-request');
    Route::post('/auth/express/confirm', [ExpressCheckoutController::class, 'confirm'])->middleware('throttle:10,1,express-confirm');
});

// --- 1.2 Catalogue (lecture seule) ---
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);
Route::get('/categories/{category}/attributes', [CategoryAttributeController::class, 'index']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{product}', [ProductController::class, 'show']);
Route::get('/products/{product}/share.jpg', [ProductController::class, 'shareImage'])->middleware('throttle:120,1,share-image');
Route::get('/products/{product}/reviews', [ProductReviewController::class, 'index']);
Route::get('/vendors/{user}', [VendorPublicController::class, 'show']);
Route::get('/vendors', [VendorPublicController::class, 'index']);   // toutes les boutiques

Route::get('/features', fn (PlatformSettings $s) => response()->json($s->all()['features'] ?? []));
Route::get('/communes', fn (Request $r) => response()->json(['data' => Communes::of($r->query('city'))]));
// Villes ouvertes (couverture nationale) : une seule, Kinshasa, tant que l'interrupteur « multi_city » est éteint
Route::get('/cities', fn (PlatformSettings $s) => response()->json([
    'multiCity' => \App\Support\Cities::multi($s->all()),
    'default' => \App\Support\Cities::DEFAULT,
    'data' => \App\Support\Cities::publicList($s->all()),
]));
// Formules d'abonnement des boutiques (page « Vendre sur AStore »)
Route::get('/subscription-plans', fn (SubscriptionService $s) => response()->json([
    'enabled' => $s->enabled(),
    'data' => $s->enabled() ? $s->plans()->where('is_active', true)->values()->map->toApi()->all() : [],
]));
// Liste d'envies : page du lien partagé (visible sans compte)
Route::get('/promotions/featured', [\App\Http\Controllers\Api\PromotionController::class, 'featured'])->middleware(['feature:promo_popup', 'throttle:60,1,promotions']);
Route::get('/wishlists/{code}', [WishlistController::class, 'show'])->middleware(['feature:wishlists', 'throttle:120,1,wishlist-show']);
// Achat groupé : page du lien partagé (visible sans compte)
Route::get('/group-buys/{code}', [GroupBuyController::class, 'show'])->middleware(['feature:group_buy', 'throttle:120,1,group-buy-show']);

// Pages publiques : coordonnées, règles réelles et chiffres publiés
Route::get('/public/info', PublicInfoController::class);
Route::post('/contact', [ContactMessageController::class, 'store'])
    ->middleware(['feature:contact_form', 'throttle:5,60,contact']);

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
Route::post('/client-errors', [ClientErrorController::class, 'store'])->middleware('throttle:20,1,client-errors');
Route::post('/webhooks/pawapay/{kind}', [PawaPayWebhookController::class, 'handle'])
    ->whereIn('kind', ['deposits', 'payouts', 'refunds'])
    ->middleware('throttle:240,1,webhook-pawapay');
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
    Route::put('/me/preferences/currency', [PersonalizationController::class, 'updateCurrency']);
    Route::delete('/me/history', [PersonalizationController::class, 'clearHistory']);
    Route::post('/events', [PersonalizationController::class, 'event'])->middleware('throttle:60,1,events');

    // --- 2.8 Notes et avis (liés à une commande) ---
    // Le client note vendeur/livreur après livraison ; le contrôleur vérifie l'appartenance.
    Route::get('/orders/{order}/ratings', [RatingController::class, 'show']);
    Route::post('/orders/{order}/ratings', [RatingController::class, 'store']);
    Route::get('/me/referral', [ReferralController::class, 'show'])->middleware('feature:referral');
    Route::get('/me/vouchers', [ReferralController::class, 'vouchers']);

    // --- 2.11 Alerter l'équipe (urgence, SOS du livreur) ---
    Route::middleware('feature:team_alerts')->group(function () {
        Route::post('/alerts', [TeamAlertController::class, 'store'])->middleware('throttle:6,10,team-alert');
        Route::post('/alerts/{alert}/position', [TeamAlertController::class, 'position'])->middleware('throttle:30,1,alert-position');
        Route::get('/me/alerts', [TeamAlertController::class, 'mine']);
    });

    // --- 2.10 Discussions (client ↔ boutique, équipe admin, équipe de la boutique) ---
    Route::prefix('chat')->group(function () {
        $c = ChatController::class;
        Route::get('/conversations', [$c, 'index']);
        Route::get('/unread', [$c, 'unread']);
        Route::get('/teammates', [$c, 'teammates']);
        Route::post('/shop', [$c, 'openShop'])->middleware('throttle:20,1,chat-open');
        Route::post('/direct', [$c, 'openDirect'])->middleware('throttle:20,1,chat-open');
        Route::get('/conversations/{conversation}/messages', [$c, 'messages']);
        Route::post('/conversations/{conversation}/messages', [$c, 'send'])->middleware('throttle:30,1,chat-send');
        Route::post('/conversations/{conversation}/read', [$c, 'read']);
        Route::post('/conversations/{conversation}/report', [$c, 'report'])->middleware('throttle:5,10,chat-report');
        Route::get('/messages/{message}/image', [$c, 'image']);
    });
    Route::post('/orders/{order}/products/{product}/review-photos', [ProductReviewController::class, 'photos'])
        ->middleware(['feature:review_photos', 'throttle:10,1,review-photos']);

    // --- 2.9 Documents de commande ---
    Route::get('/orders/{order}/receipt', [OrderDocumentController::class, 'receipt']);
    Route::get('/orders/{order}/proof-photo', [OrderDocumentController::class, 'proofPhoto']);

    // Directement dans auth:sanctum (client, boutique et admin)
    Route::get('/claims/{claim}/photos/{index}', [ClaimController::class, 'photo'])->whereNumber('index');

    /*
    |======================================================================
    | 3. ESPACE VENDEUR
    |======================================================================
    | rôle: vendeur
    | terms : CGU acceptées (obligatoire avant de vendre)
    | scopeBindings() : garantit que {product}, {order}, etc. appartiennent
    |                   bien au vendeur connecté.
    */
    // vendor.staff : un employé de la boutique passe ici « au nom » du vendeur, dans les limites de son rôle
    Route::middleware(['vendor.staff', 'role:vendeur', 'terms', 'audit:vendor'])
        ->prefix('vendor')
        ->scopeBindings()
        ->group(function () {

            // --- 3.1 Produits ---
            Route::get('/products', [VendorProductController::class, 'index']);
            Route::middleware(['feature:product_import', 'plan:product_import'])->group(function () {
                Route::get('/products/import/template', [ProductImportController::class, 'template']);
                Route::get('/products/export', [ProductImportController::class, 'export'])->middleware('throttle:10,1,products-export');
                Route::post('/products/import', [ProductImportController::class, 'import'])->middleware('throttle:20,10,products-import');
            });
            Route::post('/products', [VendorProductController::class, 'store']);
            Route::get('/products/{product}', [VendorProductController::class, 'show']);
            Route::put('/products/{product}', [VendorProductController::class, 'update']);
            Route::delete('/products/{product}', [VendorProductController::class, 'destroy']);
            Route::post('/products/{product}/images', [ProductImageController::class, 'store']);
            Route::post('/ai/product-draft', [AiController::class, 'productDraft'])
                ->middleware(['feature:ai_product_assistant', 'plan:ai_assistant', 'throttle:20,60,ai-draft']);
            Route::delete('/products/{product}/images/{image}', [ProductImageController::class, 'destroy']);

            // --- 3.2 Commandes reçues ---
            Route::get('/orders', [VendorOrderController::class, 'index']);
            Route::get('/orders/{order}', [VendorOrderController::class, 'show']);
            Route::post('/orders/{order}/accept', [VendorOrderController::class, 'accept']);
            Route::post('/orders/{order}/prepare', [VendorOrderController::class, 'prepare']);
            Route::post('/orders/{order}/ready', [VendorOrderController::class, 'ready']);
            Route::post('/orders/{order}/cancel', [VendorOrderController::class, 'cancel']);
            Route::post('/orders/{order}/return-received', [VendorOrderController::class, 'returnReceived']);
            // Retrait en boutique / livraison par la boutique
            Route::post('/orders/{order}/ship', [VendorOrderController::class, 'ship']);
            Route::post('/orders/{order}/handover', [VendorOrderController::class, 'handover'])->middleware('throttle:20,10,handover');

            // --- 3.3 Profil et stats ---
            Route::get('/profile', [ProfileController::class, 'show']);
            Route::put('/profile', [ProfileController::class, 'update']);
            Route::post('/ai/shop-draft', [AiController::class, 'shopDraft'])
                ->middleware(['feature:ai_product_assistant', 'throttle:10,60,ai-shop']);
            Route::post('/profile/logo', [ProfileController::class, 'uploadLogo'])->middleware('throttle:20,1,shop-images');
            Route::post('/profile/banners', [ProfileController::class, 'uploadBanners'])->middleware('throttle:20,1,shop-images');
            Route::delete('/profile/banners/{index}', [ProfileController::class, 'deleteBanner'])->whereNumber('index');
            Route::get('/stats', [StatsController::class, 'vendor']);
            Route::get('/counts', [SidebarCountsController::class, 'vendor']);   // pastilles du menu
            Route::get('/stats/sales', [StatsController::class, 'vendorSales'])->middleware(['feature:sales_charts', 'plan:sales_charts']);

            // --- 3.3 bis Avis des clients et réponses de la boutique ---
            Route::get('/reviews', [ReviewController::class, 'index']);
            Route::get('/group-buys', [GroupBuyController::class, 'vendorIndex'])->middleware('feature:group_buy');
            Route::middleware('feature:price_offers')->group(function () {
                Route::get('/offers', [PriceOfferController::class, 'vendorIndex']);
                Route::post('/offers/{offer}/respond', [PriceOfferController::class, 'vendorRespond'])->middleware('throttle:60,1,offers-vendor');
            });
            Route::post('/reviews/{review}/reply', [ReviewController::class, 'reply'])
                ->middleware(['feature:review_replies', 'throttle:30,1,review-reply']);

            // Bon de préparation (à imprimer et glisser dans le colis)
            Route::get('/orders/{order}/picking-slip', [VendorOrderController::class, 'pickingSlip'])->middleware(['feature:picking_slip', 'plan:picking_slip']);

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
            Route::post('/promo-codes', [PromoCodeController::class, 'store'])->middleware(['plan:promo_codes', 'throttle:20,1,promo-create']);
            Route::patch('/promo-codes/{promoCode}', [PromoCodeController::class, 'update'])->middleware('plan:promo_codes');
            Route::delete('/promo-codes/{promoCode}', [PromoCodeController::class, 'destroy']);

            // --- 3.4 bis Abonnement de la boutique (propriétaire seulement) ---
            Route::middleware('feature:subscriptions')->prefix('subscription')->group(function () {
                $sc = SubscriptionController::class;
                Route::get('/', [$sc, 'show']);
                Route::post('/plans/{plan}/trial', [$sc, 'trial'])->middleware('throttle:5,10,sub-trial');
                Route::post('/plans/{plan}/subscribe', [$sc, 'subscribe'])->middleware('throttle:10,10,sub-pay');
                Route::get('/periods/{subscription}', [$sc, 'status']);
                Route::patch('/auto-renew', [$sc, 'autoRenew']);
            });

            // --- 3.4 ter Vérification de la boutique (propriétaire seulement) ---
            Route::middleware('feature:vendor_kyb')->prefix('verification')->group(function () {
                $vc = VerificationController::class;
                Route::get('/', [$vc, 'show']);
                Route::post('/', [$vc, 'submit'])->middleware('throttle:10,60,kyb-submit');
                Route::post('/location', [$vc, 'confirmLocation'])->middleware('throttle:10,10,kyb-location');
            });

            // --- 3.5 Employés de la boutique (propriétaire seulement) ---
            Route::middleware('feature:vendor_staff')->group(function () {
                Route::get('/staff', [StaffController::class, 'index']);
                Route::get('/staff/activity', [StaffController::class, 'activity']);
                Route::post('/staff', [StaffController::class, 'store'])->middleware('throttle:20,1,staff-add');
                Route::patch('/staff/{staff}', [StaffController::class, 'update']);
                Route::delete('/staff/{staff}', [StaffController::class, 'destroy']);
            });
        });

    /*
    |======================================================================
    | 4. ESPACE CLIENT
    |======================================================================
    | rôle: client
    */
    Route::middleware('role:client')->group(function () {

        // --- 4.0 Négociation du prix ---
        Route::middleware('feature:price_offers')->group(function () {
            $o = PriceOfferController::class;
            Route::post('/products/{product}/offers', [$o, 'store'])->middleware(['phone', 'throttle:10,10,offers-new']);
            Route::get('/products/{product}/my-offer', [$o, 'forProduct']);
            Route::get('/me/offers', [$o, 'mine']);
            Route::post('/offers/{offer}/respond', [$o, 'clientRespond'])->middleware('throttle:30,1,offers-respond');
        });

        Route::get('/me/group-buys', [GroupBuyController::class, 'mine'])->middleware('feature:group_buy');

        // --- 4.0 ter Fidélité, abonnement livraison, listes d'envies ---
        Route::middleware('feature:loyalty')->group(function () {
            Route::get('/me/loyalty', [LoyaltyController::class, 'show']);
            Route::post('/me/loyalty/redeem', [LoyaltyController::class, 'redeem'])->middleware('throttle:10,10,loyalty-redeem');
        });
        Route::middleware('feature:delivery_pass')->group(function () {
            Route::get('/me/delivery-pass', [DeliveryPassController::class, 'show']);
            Route::post('/me/delivery-pass', [DeliveryPassController::class, 'store'])->middleware(['phone', 'throttle:10,10,pass-buy']);
            Route::get('/me/delivery-pass/{pass}', [DeliveryPassController::class, 'status']);
        });
        Route::middleware('feature:wishlists')->prefix('me/wishlists')->group(function () {
            $w = WishlistController::class;
            Route::get('/', [$w, 'mine']);
            Route::post('/', [$w, 'store'])->middleware('throttle:20,60,wishlist-new');
            Route::put('/{wishlist}', [$w, 'update']);
            Route::delete('/{wishlist}', [$w, 'destroy']);
            Route::post('/{wishlist}/items', [$w, 'addItem'])->middleware('throttle:120,10,wishlist-items');
            Route::patch('/{wishlist}/items/{item}', [$w, 'updateItem']);
            Route::delete('/{wishlist}/items/{item}', [$w, 'removeItem']);
        });

        // --- 4.1 Adresses ---
        Route::apiResource('addresses', AddressController::class);

        // --- 4.2 Commandes et paiement ---
        // 'phone' + 'terms' obligatoires pour créer un checkout
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/checkouts/options', [CheckoutController::class, 'options']);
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

        // Boutiques favorites : mêmes gestes que les favoris produits
        Route::get('/me/favorite-vendors', [FavoriteVendorController::class, 'index']);
        Route::get('/me/favorite-vendors/ids', [FavoriteVendorController::class, 'ids']);
        Route::put('/me/favorite-vendors/{vendor}', [FavoriteVendorController::class, 'store'])->whereNumber('vendor');
        Route::delete('/me/favorite-vendors/{vendorId}', [FavoriteVendorController::class, 'destroy'])->whereNumber('vendorId');

        Route::get('/me/stock-alerts/ids', [StockAlertController::class, 'ids']);
        Route::put('/products/{product}/stock-alert', [StockAlertController::class, 'store']);
        Route::delete('/products/{productId}/stock-alert', [StockAlertController::class, 'destroy'])->whereNumber('productId');

        Route::get('/orders/{order}/claim', [ClaimController::class, 'show']);
        Route::post('/orders/{order}/claims', [ClaimController::class, 'store'])
            ->middleware(['feature:claims', 'throttle:5,1,claims']);
    });

    /*
    |======================================================================
    | 5. ESPACE ADMIN
    |======================================================================
    | rôle: admin
    | Toutes les routes sont préfixées /admin.
    */
    Route::middleware(['role:admin', 'admin.2fa', 'audit:admin'])->prefix('admin')->group(function () {
        // Chaque bloc exige une permission (interrupteur « Rôles de l'équipe admin » ; le Super Admin a tout)

        // --- 5.1 Paramètres, documents légaux, IA ---
        Route::middleware('perm:settings.manage')->group(function () {
            Route::get('/settings', [SettingsController::class, 'show']);
            Route::get('/system/health', SystemHealthController::class);
            Route::put('/settings', [SettingsController::class, 'update']);
            Route::post('/legal', [LegalController::class, 'publish']);
            Route::get('/ai/status', [AiController::class, 'status']);
            Route::get('/subscription-plans', [App\Http\Controllers\Api\Admin\SubscriptionController::class, 'plans']);
            Route::put('/subscription-plans/{plan}', [App\Http\Controllers\Api\Admin\SubscriptionController::class, 'updatePlan']);
        });
        // Vérification des boutiques (KYB)
        Route::middleware('perm:users.view,users.manage')->group(function () {
            $kc = App\Http\Controllers\Api\Admin\VerificationController::class;
            Route::get('/verifications', [$kc, 'index']);
            Route::get('/verifications/{user}', [$kc, 'show']);
            // Lien signé de 10 minutes, ouvert dans un nouvel onglet
            Route::get('/kyb/files/{user}/{key}', [$kc, 'file'])->middleware('signed:relative')->name('admin.kyb.file');
        });
        Route::middleware('perm:users.manage')->group(function () {
            $kc = App\Http\Controllers\Api\Admin\VerificationController::class;
            Route::post('/verifications/{user}/approve', [$kc, 'approve']);
            Route::post('/verifications/{user}/reject', [$kc, 'reject']);
            Route::post('/verifications/{user}/location', [$kc, 'confirmLocation']);
        });
        // Bonus livreurs : état du jour et bouton « Pluie »
        Route::middleware('perm:settings.manage,orders.manage')->group(function () {
            Route::get('/surge', fn (SurgeService $s) => response()->json($s->status()));
            Route::post('/surge/rain', function (Request $r, SurgeService $s) {
                $data = $r->validate(['hours' => ['required', 'integer', 'min:0', 'max:24']]);
                $s->setRain($data['hours'] ?: null);

                return response()->json($s->status());
            });
        });
        Route::middleware('perm:finance.view,finance.manage')->get('/subscriptions', [App\Http\Controllers\Api\Admin\SubscriptionController::class, 'index']);
        Route::middleware('perm:finance.manage')->post('/subscriptions/grant', [App\Http\Controllers\Api\Admin\SubscriptionController::class, 'grant']);

        // --- 5.2 Utilisateurs ---
        Route::middleware('perm:users.view,users.manage')->group(function () {
            Route::get('/users', [AdminUserController::class, 'index']);
            Route::get('/users/{user}', [AdminUserController::class, 'show']);
            Route::get('/users/{user}/id-document', [UserController::class, 'idDocument']);
        });
        Route::patch('/users/{user}', [AdminUserController::class, 'update'])->middleware('perm:users.manage');

        // --- 5.3 Statistiques ---
        Route::get('/stats', [StatsController::class, 'admin'])->middleware('perm:stats.view');
        Route::get('/counts', [SidebarCountsController::class, 'admin']);   // pastilles du menu (selon les permissions)

        // --- 5.4 Commandes ---
        Route::middleware('perm:orders.view,orders.manage')->group(function () {
            Route::get('/orders', [AdminOrderController::class, 'index']);
            Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
        });
        Route::middleware('perm:orders.manage')->group(function () {
            Route::get('/alerts', [TeamAlertController::class, 'index']);
            Route::post('/alerts/{alert}/acknowledge', [TeamAlertController::class, 'acknowledge']);
            Route::post('/alerts/{alert}/resolve', [TeamAlertController::class, 'resolve']);
            Route::post('/orders/{order}/cancel', [AdminOrderController::class, 'cancel']);
            Route::post('/orders/{order}/unassign-driver', [AdminOrderController::class, 'unassignDriver']);
            Route::post('/orders/{order}/return-received', [AdminOrderController::class, 'returnReceived']);
            Route::post('/orders/{order}/declare-lost', [AdminOrderController::class, 'declareLost']);
        });

        // --- 5.5 Taux de change ---
        Route::get('/exchange-rates', [AdminExchangeRateController::class, 'index'])->middleware('perm:fx.manage,finance.view,settings.manage');
        Route::middleware('perm:fx.manage')->group(function () {
            Route::post('/exchange-rates', [AdminExchangeRateController::class, 'store']);
            Route::post('/exchange-rates/refresh', [AdminExchangeRateController::class, 'refresh']);
        });

        // --- 5.6 à 5.8 Finances, cautions, ajustements ---
        Route::middleware('perm:finance.view,finance.manage')->group(function () {
            Route::get('/finance', [FinanceController::class, 'summary']);
            Route::get('/payouts', [FinanceController::class, 'payouts']);
            Route::get('/payments/review', [FinanceController::class, 'paymentsToReview']);
            Route::get('/drivers/{user}/money', [FinanceController::class, 'driverMoney']);
            Route::get('/adjustments', [AdjustmentController::class, 'index']);
        });
        Route::middleware('perm:finance.manage')->group(function () {
            Route::post('/payouts/{payout}/retry', [FinanceController::class, 'retryPayout']);
            Route::post('/payments/{payment}/refund', [FinanceController::class, 'refundPayment']);
            Route::post('/drivers/{user}/cash-remittances', [FinanceController::class, 'remitCash']);
            Route::post('/drivers/{user}/deposit', [FinanceController::class, 'receiveDeposit']);
            Route::post('/drivers/{user}/deposit/deduct', [FinanceController::class, 'deductDeposit']);
            Route::post('/drivers/{user}/deposit/return', [FinanceController::class, 'returnDeposit']);
            Route::post('/adjustments', [AdjustmentController::class, 'wallet']);
            Route::post('/orders/{order}/refund-after-delivery', [AdjustmentController::class, 'refundDelivered']);
        });

        // --- 5.9 Modération des avis ---
        Route::middleware('perm:reviews.manage')->group(function () {
            Route::get('/ratings', [AdminReviewController::class, 'index']);
            Route::patch('/ratings/{rating}', [AdminReviewController::class, 'updateRating']);
            Route::patch('/product-reviews/{review}', [AdminReviewController::class, 'updateProductReview']);
        });

        // --- 5.10 Catalogue ---
        Route::middleware('perm:catalog.manage')->group(function () {
            Route::get('/categories', [AdminCategoryController::class, 'index']);
            Route::post('/categories', [AdminCategoryController::class, 'store']);
            Route::patch('/categories/{category}', [AdminCategoryController::class, 'update']);
            Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy']);
            Route::post('/categories/{category}/attributes', [CategoryAttributeController::class, 'store']);
            Route::patch('/category-attributes/{attribute}', [CategoryAttributeController::class, 'update']);
            Route::delete('/category-attributes/{attribute}', [CategoryAttributeController::class, 'destroy']);

            Route::get('/products', [AdminProductController::class, 'index']);
            Route::post('/products/{product}/block', [AdminProductController::class, 'block']);
            Route::post('/products/{product}/unblock', [AdminProductController::class, 'unblock']);
            Route::post('/products/{product}/ai-clear', [AdminProductController::class, 'clearAiFlag']);
            Route::delete('/products/{product}', [AdminProductController::class, 'destroy']);
        });

        // --- 5.11 Messages, réclamations, codes promo ---
        Route::middleware('perm:messages.manage')->group(function () {
            Route::get('/chat/reported', [ChatController::class, 'reported']);
            Route::post('/chat/conversations/{conversation}/resolve', [ChatController::class, 'resolve']);
            Route::get('contact-messages', [ContactMessageController::class, 'index']);
            Route::patch('contact-messages/{message}', [ContactMessageController::class, 'update']);
        });
        Route::middleware('perm:claims.manage')->group(function () {
            Route::get('claims', [ClaimController::class, 'adminIndex']);
            Route::post('claims/{claim}/resolve', [ClaimController::class, 'resolve']);
        });
        Route::middleware('perm:promo.manage')->group(function () {
            Route::get('/promo-codes', [PromoCodeController::class, 'index']);
            Route::post('/promo-codes', [PromoCodeController::class, 'store'])->middleware('throttle:20,1,promo-create');
            Route::patch('/promo-codes/{promoCode}', [PromoCodeController::class, 'update']);
            Route::delete('/promo-codes/{promoCode}', [PromoCodeController::class, 'destroy']);
        });

        // --- 5.12 Équipe admin et journal d'audit ---
        Route::get('/audit', [AuditController::class, 'index'])->middleware('perm:audit.view');
        Route::middleware('perm:team.manage')->group(function () {
            Route::get('/team', [TeamController::class, 'index']);
            Route::post('/team', [TeamController::class, 'store']);
            Route::patch('/team/{user}', [TeamController::class, 'update']);
            Route::delete('/team/{user}', [TeamController::class, 'destroy']);
        });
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
        Route::get('/work', [WorkSettingsController::class, 'show']);
        Route::get('/level', fn (Request $r, DriverLevelService $levels) => response()->json($levels->summary($r->user())))
            ->middleware('feature:driver_levels');
        Route::put('/work', [WorkSettingsController::class, 'update'])->middleware('feature:work_zones');
        Route::get('/stats', [StatsController::class, 'driver']);
        // Caution, espèces à reverser, niveau, notes : visible même avant la validation
        Route::get('/money', [MoneyController::class, 'show']);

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
            Route::post('/deliveries/{delivery}/fail', [DriverDeliveryController::class, 'fail'])->middleware('throttle:6,1,delivery-fail');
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

/*
|--------------------------------------------------------------------------
| ASSISTANT IA — ouvert à tous : visiteurs, clients, vendeurs, livreurs, admin
| (connexion facultative : le jeton, s'il est présent, donne accès à ses propres données)
|--------------------------------------------------------------------------
*/
Route::middleware(['feature:ai_assistant', 'throttle:20,1,ai-chat'])
    ->prefix('ai/assistant')
    ->group(function () {
        Route::get('/', [AssistantController::class, 'status']);
        Route::post('/chat', [AssistantController::class, 'chat']);
    });
