<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ProductController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Vendor\ProductController as VendorProductController;
use App\Http\Controllers\Api\Vendor\ProductImageController;
use App\Http\Controllers\Api\AddressController;
use App\Http\Controllers\Api\Admin\AdjustmentController;
use App\Http\Controllers\Api\Admin\SettingsController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\Vendor\OrderController as VendorOrderController;
use App\Http\Controllers\Api\Vendor\ProfileController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\Driver\ProfileController as DriverProfileController;
use App\Http\Controllers\Api\Driver\AvailabilityController;
use App\Http\Controllers\Api\Driver\DeliveryController as DriverDeliveryController;
use App\Http\Controllers\Api\Driver\OrderController as DriverOrderController;
use App\Http\Controllers\Api\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\Admin\ExchangeRateController as AdminExchangeRateController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\Dev\PaymentSimulatorController;
use App\Http\Controllers\Api\ExchangeRateController;
use App\Http\Controllers\Api\Webhooks\PaymentWebhookController;
use App\Http\Controllers\Api\Admin\FinanceController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\Webhooks\WhatsAppWebhookController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Http\Controllers\Api\PhoneVerificationController;


// Routes d'authentification
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/auth/social', [SocialAuthController::class, 'login'])->middleware('throttle:5,1');

// Routes publiques des produits et catégories
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{product}', [ProductController::class, 'show']);

// Publiques (hors groupe auth)
Route::get('/exchange-rate', [ExchangeRateController::class, 'current']);
Route::post('/webhooks/payments', [PaymentWebhookController::class, 'handle'])->middleware('throttle:120,1');

// Pour les Webhooks WhatsApp
Route::get('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'handle'])->middleware('throttle:120,1');

// Simulateur : n'existe qu'en local
if (app()->environment('local', 'testing')) {
    Route::post('/dev/payments/{payment}/simulate', [PaymentSimulatorController::class, 'simulate']);
}

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/me/social', [SocialAuthController::class, 'link'])->middleware('throttle:10,1');

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
    Route::patch('/me/notifications', [NotificationController::class, 'settings']);

    // Groupe auth:sanctum, sans restriction de rôle :
    Route::post('/me/phone/verification', [PhoneVerificationController::class, 'send']);
    Route::post('/me/phone/verify', [PhoneVerificationController::class, 'verify'])->middleware('throttle:10,1');
    Route::patch('/me/phone', [PhoneVerificationController::class, 'update']);

    Route::middleware(['auth:sanctum', 'role:vendeur'])
        ->prefix('vendor')
        ->scopeBindings()
        ->group(function () {
        // Pour les produits
        Route::get('/products', [VendorProductController::class, 'index']);
        Route::post('/products', [VendorProductController::class, 'store']);
        Route::get('/products/{product}', [VendorProductController::class, 'show']);
        Route::put('/products/{product}', [VendorProductController::class, 'update']);
        Route::delete('/products/{product}', [VendorProductController::class, 'destroy']);
        Route::post('/products/{product}/images', [ProductImageController::class, 'store']);
        Route::delete('/products/{product}/images/{image}', [ProductImageController::class, 'destroy']);
        // Pour les commandes
        Route::get('/orders', [VendorOrderController::class, 'index']);
        Route::get('/orders/{order}', [VendorOrderController::class, 'show']);
        Route::post('/orders/{order}/accept', [VendorOrderController::class, 'accept']);
        Route::post('/orders/{order}/prepare', [VendorOrderController::class, 'prepare']);
        Route::post('/orders/{order}/ready', [VendorOrderController::class, 'ready']);
        Route::post('/orders/{order}/cancel', [VendorOrderController::class, 'cancel']);
        // Profile du vendeur
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);
        // Statistiques du vendeur
        Route::get('/stats', [StatsController::class, 'vendor']);

        // Wallet & Payouts dans un sous-groupe ->middleware('validated') :
        Route::middleware('validated', 'phone')->group(function () {
            Route::get('/wallet', [WalletController::class, 'show']);
            Route::get('/payouts', [WalletController::class, 'payouts']);
            Route::post('/payouts', [WalletController::class, 'requestPayout']);
        });
    });
    
    // Client
    Route::middleware('role:client')->group(function () {
        Route::apiResource('addresses', AddressController::class);

        Route::get('/orders', [OrderController::class, 'index']);
        Route::post('/checkouts', [CheckoutController::class, 'store'])->middleware('phone');
        Route::get('/checkouts/{checkout}', [CheckoutController::class, 'show']);
        Route::post('/checkouts/{checkout}/payments', [CheckoutController::class, 'pay']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);
    });

    // Nouveau groupe admin :
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/settings', [SettingsController::class, 'show']);
        Route::put('/settings', [SettingsController::class, 'update']);

        Route::get('/users', [AdminUserController::class, 'index']);
        Route::get('/users/{user}', [AdminUserController::class, 'show']);
        Route::patch('/users/{user}', [AdminUserController::class, 'update']);
        Route::get('/stats', [StatsController::class, 'admin']);
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
        Route::post('/orders/{order}/cancel', [AdminOrderController::class, 'cancel']);
        Route::post('/orders/{order}/unassign-driver', [AdminOrderController::class, 'unassignDriver']);
        Route::get('/exchange-rates', [AdminExchangeRateController::class, 'index']);
        Route::post('/exchange-rates', [AdminExchangeRateController::class, 'store']);

        Route::get('/finance', [FinanceController::class, 'summary']);
        Route::get('/payouts', [FinanceController::class, 'payouts']);
        Route::post('/payouts/{payout}/retry', [FinanceController::class, 'retryPayout']);
        Route::get('/payments/review', [FinanceController::class, 'paymentsToReview']);
        Route::post('/payments/{payment}/refund', [FinanceController::class, 'refundPayment']);
        Route::post('/drivers/{user}/cash-remittances', [FinanceController::class, 'remitCash']);

        Route::post('/drivers/{user}/deposit', [FinanceController::class, 'receiveDeposit']);
        Route::post('/drivers/{user}/deposit/deduct', [FinanceController::class, 'deductDeposit']);
        Route::post('/drivers/{user}/deposit/return', [FinanceController::class, 'returnDeposit']);

        Route::get('/adjustments', [AdjustmentController::class, 'index']);
        Route::post('/adjustments', [AdjustmentController::class, 'wallet']);
        Route::post('/orders/{order}/refund-after-delivery', [AdjustmentController::class, 'refundDelivered']);
    });

    
    Route::middleware('role:livreur')->prefix('driver')->group(function () {
        Route::get('/profile', [DriverProfileController::class, 'show']);
        Route::put('/profile', [DriverProfileController::class, 'update']);

        Route::get('/stats', [StatsController::class, 'driver']);

        // Tout ce qui suit exige un livreur VALIDÉ par l'admin
        Route::middleware('validated', 'phone')->group(function () {
            Route::patch('/availability', [AvailabilityController::class, 'update']);
            Route::post('/location', [AvailabilityController::class, 'updateLocation'])
                ->middleware('throttle:30,1');

            Route::get('/orders/available', [DriverOrderController::class, 'available']);
            Route::post('/orders/{order}/claim', [DriverOrderController::class, 'claim']);

            Route::get('/deliveries', [DriverDeliveryController::class, 'index']);
            Route::get('/deliveries/{delivery}', [DriverDeliveryController::class, 'show']);
            Route::post('/deliveries/{delivery}/pickup', [DriverDeliveryController::class, 'pickup'])->middleware('throttle:6,1');
            Route::post('/deliveries/{delivery}/arrived', [DriverDeliveryController::class, 'arrived']);
            Route::post('/deliveries/{delivery}/confirm', [DriverDeliveryController::class, 'confirm'])
                ->middleware('throttle:6,1');
            Route::post('/deliveries/{delivery}/release', [DriverDeliveryController::class, 'release']);
        });

        // Groupe livreur validé (les mêmes trois lignes) :
        Route::get('/wallet', [WalletController::class, 'show']);
        Route::get('/payouts', [WalletController::class, 'payouts']);
        Route::post('/payouts', [WalletController::class, 'requestPayout'])->middleware('throttle:10,1');
    });
});