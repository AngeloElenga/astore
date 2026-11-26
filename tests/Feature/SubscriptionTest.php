<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\SubscriptionPlan;
use App\Models\VendorSubscription;
use App\Services\LedgerService;
use App\Services\PaymentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class SubscriptionTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function enable(): void
    {
        config(['astore.features.subscriptions' => true]);
    }

    private function credit(int $vendorId, float $usd): void
    {
        app(LedgerService::class)->add(LedgerAccount::Vendor, $vendorId, Currency::Usd, (int) round($usd * 100), 'test_credit');
    }

    private function plan(string $code): SubscriptionPlan
    {
        return SubscriptionPlan::where('code', $code)->firstOrFail();
    }

    public function test_sans_abonnements_la_commission_generale_s_applique_et_rien_n_est_limite(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 100);
        [$client, $address] = $this->makeClient();

        $id = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $this->assertEquals(5.0, (float) Order::where('checkout_id', $id)->value('commission_amount'));

        $this->signIn($vendor)->getJson('/api/vendor/subscription')->assertNotFound();
    }

    public function test_commission_de_la_formule_et_essai_gratuit(): void
    {
        $this->enable();
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 100);
        [$client, $address] = $this->makeClient();

        // Formule Gratuit : 8 %
        $id = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $this->assertEquals(8.0, (float) Order::where('checkout_id', $id)->value('commission_amount'));

        // Essai Pro : 4 %, une seule fois
        $this->signIn($vendor)->postJson("/api/vendor/subscription/plans/{$this->plan('pro')->id}/trial")->assertOk()
            ->assertJsonPath('plan.code', 'pro')->assertJsonPath('current.status', 'trial')->assertJsonPath('trialAvailable', false);
        $this->postJson("/api/vendor/subscription/plans/{$this->plan('premium')->id}/trial")->assertStatus(422);

        $id = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $this->assertEquals(4.0, (float) Order::where('checkout_id', $id)->value('commission_amount'));

        // Fin de l'essai : retour au Gratuit
        $this->travel(15)->days();
        $this->artisan('subscriptions:renew')->assertSuccessful();
        $this->signIn($vendor)->getJson('/api/vendor/subscription')->assertOk()->assertJsonPath('plan.code', 'free')->assertJsonPath('current', null);
    }

    public function test_paiement_par_le_portefeuille_et_renouvellement_automatique(): void
    {
        $this->enable();
        $vendor = $this->makeVendor();
        $pro = $this->plan('pro');
        $body = ['period' => 'monthly', 'currency' => 'USD', 'method' => 'wallet'];

        $this->signIn($vendor)->postJson("/api/vendor/subscription/plans/{$pro->id}/subscribe", $body)->assertStatus(422);

        $this->credit($vendor->id, 30);
        $this->postJson("/api/vendor/subscription/plans/{$pro->id}/subscribe", $body)->assertCreated()
            ->assertJsonPath('plan.code', 'pro')->assertJsonPath('current.status', 'active');
        $ledger = app(LedgerService::class);
        $this->assertSame(1800, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
        $this->assertSame(1200, $ledger->balance(LedgerAccount::Platform, null, Currency::Usd));

        // Échéance : renouvelé avec le portefeuille
        $this->travel(31)->days();
        $this->artisan('subscriptions:renew')->assertSuccessful();
        $this->assertSame(600, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
        $this->signIn($vendor)->getJson('/api/vendor/subscription')->assertOk()->assertJsonPath('plan.code', 'pro');

        // Renouvellement arrêté : retour au Gratuit à la fin
        $this->patchJson('/api/vendor/subscription/auto-renew', ['auto_renew' => false])->assertOk();
        $this->travel(31)->days();
        $this->artisan('subscriptions:renew')->assertSuccessful();
        $this->signIn($vendor)->getJson('/api/vendor/subscription')->assertOk()->assertJsonPath('plan.code', 'free');
        $this->assertSame(600, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
    }

    public function test_paiement_mobile_money(): void
    {
        $this->enable();
        $vendor = $this->makeVendor();
        $plan = $this->plan('starter');

        $subId = $this->signIn($vendor)->postJson("/api/vendor/subscription/plans/{$plan->id}/subscribe", [
            'period' => 'weekly', 'currency' => 'USD', 'method' => 'mobile_money', 'operator' => 'orange_money', 'phone' => '+243 81 234 5678',
        ])->assertCreated()->assertJsonPath('subscription.status', 'pending')->json('subscription.id');

        $payment = Payment::where('vendor_subscription_id', $subId)->firstOrFail();
        $this->assertNull($payment->checkout_id);
        app(PaymentService::class)->applyResult($payment->id, 'succeeded', (string) $payment->amount, 'USD');

        $this->assertSame(VendorSubscription::ACTIVE, VendorSubscription::find($subId)->status);
        $this->getJson('/api/vendor/subscription')->assertOk()->assertJsonPath('plan.code', 'starter');
        $this->assertSame(200, app(LedgerService::class)->balance(LedgerAccount::Platform, null, Currency::Usd));
    }

    public function test_limites_de_la_formule_produits_masques_puis_remis_en_vente(): void
    {
        $this->enable();
        $free = $this->plan('free');
        $free->update(['limits' => array_merge($free->limits, ['max_products' => 2])]);
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);
        $this->makeProduct($vendor);
        $category = Category::firstOrFail();

        // Limite atteinte
        $this->signIn($vendor)->postJson('/api/vendor/products', [
            'category_id' => $category->id, 'name' => 'Trois', 'description' => 'Desc', 'price' => 10, 'currency' => 'USD', 'stock' => 5,
        ])->assertForbidden()->assertJsonPath('code', 'plan_required');

        // Fonction non incluse dans le Gratuit
        $this->postJson('/api/vendor/promo-codes', [])->assertForbidden()->assertJsonPath('code', 'plan_required');

        // Essai Pro : on ajoute un 3e produit, puis l'essai finit
        $this->postJson("/api/vendor/subscription/plans/{$this->plan('pro')->id}/trial")->assertOk();
        $this->postJson('/api/vendor/products', [
            'category_id' => $category->id, 'name' => 'Trois', 'description' => 'Desc', 'price' => 10, 'currency' => 'USD', 'stock' => 5,
        ])->assertCreated();
        $this->travel(15)->days();
        $this->artisan('subscriptions:renew')->assertSuccessful();

        $this->assertSame(2, $vendor->products()->where('is_active', true)->count());
        $hidden = $vendor->products()->whereNotNull('plan_hidden_at')->firstOrFail();
        $this->assertSame('Trois', $hidden->name);

        // L'équipe offre une formule : le produit revient
        $this->signIn($this->makeAdmin())->postJson('/api/admin/subscriptions/grant', [
            'vendor_id' => $vendor->id, 'plan_id' => $this->plan('premium')->id, 'days' => 30, 'note' => 'Partenaire',
        ])->assertCreated();
        $this->assertNull($hidden->fresh()->plan_hidden_at);
        $this->assertTrue($hidden->fresh()->is_active);
    }

    public function test_l_admin_modifie_une_formule(): void
    {
        $this->enable();
        $plan = $this->plan('starter');
        $this->signIn($this->makeAdmin())->putJson("/api/admin/subscription-plans/{$plan->id}", [
            'name' => 'Starter', 'tagline' => null, 'is_active' => true, 'commission_percent' => 5.5, 'trial_days' => 10,
            'max_products' => 150, 'max_staff' => 2,
            'prices' => ['monthly' => ['USD' => 7, 'CDF' => 20000], 'weekly' => ['USD' => null, 'CDF' => null]],
            'features' => ['promo_codes' => true, 'sales_charts' => true],
        ])->assertOk()->assertJsonPath('commissionPercent', 5.5)->assertJsonPath('maxProducts', 150);

        $plan->refresh();
        $this->assertNull($plan->price('weekly', 'USD'));
        $this->assertSame(7.0, $plan->price('monthly', 'USD'));
        $this->assertFalse($plan->allows('group_buy'));

        $this->getJson('/api/subscription-plans')->assertOk()->assertJsonCount(4, 'data');
    }
}
