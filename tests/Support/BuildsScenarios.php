<?php

namespace Tests\Support;

use App\Enums\Currency;
use App\Enums\UserRole;
use App\Models\Address;
use App\Models\Category;
use App\Models\ExchangeRate;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\User;
use App\Services\PaymentService;
use App\Whatsapp\WhatsAppGateway;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use App\Sms\SmsGateway;

trait BuildsScenarios
{
    private int $userCounter = 0;

    protected function makeUser(UserRole $role, string $name = 'Test', bool $optIn = false, bool $verified = true): User
    {
        $this->userCounter++;

        $user = new User([
            'name'     => $name,
            'email'    => "user{$this->userCounter}@test.local",
            'phone'    => '243812345678',
            'password' => 'Password123',
        ]);
        $user->role               = $role;
        $user->is_active          = true;
        $user->phone_verified_at  = $verified ? now() : null;
        $user->whatsapp_opt_in_at = $optIn ? now() : null;
        $user->email_verified_at = $verified ? now() : null;
        $user->save();

        return $user;
    }

    /** Admin prêt à travailler : double vérification activée, Super Admin par défaut. */
    protected function makeAdmin(bool $optIn = false, bool $super = true, array $permissions = []): User
    {
        $admin = $this->makeUser(UserRole::Admin, 'Admin', $optIn);
        $admin->forceFill([
            'two_factor_secret'       => 'TEST',
            'two_factor_confirmed_at' => now(),
            'is_super_admin'          => $super,
            'admin_permissions'       => $permissions,
        ])->save();

        return $admin;
    }

    /** @return array{0: User, 1: Address} */
    protected function makeClient(bool $optIn = false, bool $verified = true): array
    {
        $client  = $this->makeUser(UserRole::Client, 'Client', $optIn, $verified);
        $address = $client->addresses()->create([
            'label' => 'Domicile', 'street' => 'Avenue Test 1', 'city' => 'Kinshasa',
            'latitude' => -4.3667, 'longitude' => 15.35, 'is_default' => true,
        ]);

        return [$client, $address];
    }

    protected function makeVendor(bool $validated = true, bool $optIn = false): User
    {
        $vendor  = $this->makeUser(UserRole::Vendeur, 'Vendeur', $optIn);
        $profile = $vendor->vendorProfile()->create([
            'business_name' => 'Boutique Test', 'street' => 'Avenue Test', 'city' => 'Kinshasa',
            'latitude' => -4.3217, 'longitude' => 15.3069,
        ]);
        $profile->forceFill(['is_validated' => $validated])->save();

        return $vendor;
    }

    protected function makeDriver(bool $validated = true, bool $optIn = false): User
    {
        $driver  = $this->makeUser(UserRole::Livreur, 'Livreur', $optIn);
        $profile = $driver->driverProfile()->create(['vehicle_type' => 'moto']);
        $profile->forceFill([
            'is_validated' => $validated, 'is_available' => true,
            'current_latitude' => -4.32, 'current_longitude' => 15.31,
        ])->save();

        return $driver;
    }

    protected function makeProduct(User $vendor, float $price = 35, Currency $currency = Currency::Usd, int $stock = 10): Product
    {
        $category = Category::firstOrCreate(['slug' => 'general'], ['name' => 'Général']);

        return $vendor->products()->create([
            'category_id' => $category->id, 'name' => 'Produit ' . uniqid(), 'description' => 'Description',
            'price' => $price, 'currency' => $currency, 'stock' => $stock, 'is_active' => true,
        ]);
    }

    protected function setRate(float $rate = 2800): void
    {
        ExchangeRate::create(['rate' => $rate]);
    }

    protected function signIn(User $user): static
    {
        Sanctum::actingAs($user);

        return $this;
    }

    protected function fakeWhatsApp(): RecordingWhatsAppGateway
    {
        $gateway = new RecordingWhatsAppGateway();
        $this->app->instance(WhatsAppGateway::class, $gateway);

        return $gateway;
    }

    protected function wrongCode(string $real): string
    {
        return $real === '1111' ? '2222' : '1111';
    }

    /** Valide un panier. */
    protected function checkout(User $client, Address $address, array $items, array $overrides = []): TestResponse
    {
        Sanctum::actingAs($client);

        return $this->postJson('/api/checkouts', array_merge([
            'address_id'       => $address->id,
            'items'            => $items,
            'payment_method'   => 'mobile_money',
            'payment_currency' => 'USD',
            'operator'         => 'orange_money',
            'phone'            => '+243 81 234 5678',
        ], $overrides));
    }

    /** Simule la confirmation du paiement par l'opérateur. */
    protected function payCheckout(string $checkoutId): void
    {
        $payment = Payment::where('checkout_id', $checkoutId)->latest('id')->firstOrFail();

        app(PaymentService::class)->applyResult($payment->id, 'succeeded', (string) $payment->amount, $payment->currency->value);
    }

    protected function readyByVendor(User $vendor, Order $order): void
    {
        Sanctum::actingAs($vendor);

        foreach (['accept', 'prepare', 'ready'] as $step) {
            $this->postJson("/api/vendor/orders/{$order->id}/{$step}")->assertOk();
        }
    }

    /** Panier payé (ou en espèces), accepté et préparé : la commande est prête pour un livreur. */
    protected function readyOrder(
        array $overrides = [],
        float $price = 35,
        int $quantity = 1,
        bool $clientOptIn = false,
        bool $vendorOptIn = false,
    ): array {
        $vendor  = $this->makeVendor(optIn: $vendorOptIn);
        $product = $this->makeProduct($vendor, $price);
        [$client, $address] = $this->makeClient(optIn: $clientOptIn);

        $checkoutId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => $quantity]], $overrides)
            ->assertCreated()
            ->json('id');

        if (($overrides['payment_method'] ?? 'mobile_money') === 'mobile_money') {
            $this->payCheckout($checkoutId);
        }

        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();
        $this->readyByVendor($vendor, $order);

        return [$order->fresh(), $vendor, $client, $product];
    }

    protected function claimAndPickup(User $driver, Order $order): int
    {
        Sanctum::actingAs($driver);

        $deliveryId = $this->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated()->json('id');

        $this->postJson("/api/driver/deliveries/{$deliveryId}/pickup", ['code' => $order->pickup_code])->assertOk();

        return $deliveryId;
    }

    protected function confirmDelivery(int $deliveryId, Order $order): void
    {
        $this->postJson("/api/driver/deliveries/{$deliveryId}/confirm", ['code' => $order->delivery_code])->assertOk();
    }

    protected function fakeSms(): RecordingSmsGateway
    {
        $gateway = new RecordingSmsGateway();
        $this->app->instance(SmsGateway::class, $gateway);

        return $gateway;
    }
}