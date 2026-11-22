<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\PromoCode;
use App\Models\ReferralReward;
use App\Models\User;
use App\Services\PlatformSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ReferralExpressTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function express(string $phone, string $name, ?string $referral = null)
    {
        $wa = $this->fakeWhatsApp();
        $this->postJson('/api/auth/express/request', ['phone' => $phone])->assertOk();

        return $this->postJson('/api/auth/express/confirm', [
            'phone' => $phone, 'code' => $wa->lastOtp(), 'name' => $name, 'accept_terms' => true, 'referral_code' => $referral,
        ]);
    }

    public function test_commander_sans_compte(): void
    {
        $this->express('0812223344', 'Marie Kabila')->assertCreated()->assertJsonPath('created', true)
            ->assertJsonPath('user.phoneVerified', true)->assertJsonPath('user.hasPassword', false);

        $user = User::where('phone', '243812223344')->firstOrFail();
        $this->assertTrue($user->passwordless);

        // Il peut commander tout de suite (numéro vérifié + conditions acceptées)
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        $address = $user->addresses()->create(['label' => 'Maison', 'street' => 'Av. 1', 'city' => 'Kinshasa', 'latitude' => -4.33, 'longitude' => 15.31, 'is_default' => true]);
        $this->checkout($user, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();

        // Puis créer un mot de passe sans « mot de passe actuel »
        $this->signIn($user)->patchJson('/api/me/password', ['password' => 'NouveauMdp2026', 'password_confirmation' => 'NouveauMdp2026'])->assertOk();
        $this->assertFalse($user->fresh()->passwordless);

        // Deuxième passage avec le même numéro : même compte
        $this->travel(2)->minutes();   // un code par minute et par numéro
        $this->express('+243 81 222 3344', 'Marie')->assertOk()->assertJsonPath('created', false);
        $this->assertSame(1, User::where('phone', '243812223344')->count());

        // Un numéro de vendeur ne passe pas par ici
        $vendorPhone = $vendor->phone;
        $this->postJson('/api/auth/express/request', ['phone' => $vendorPhone])->assertStatus(422);
    }

    public function test_parrainage_bon_de_bienvenue_puis_bon_du_parrain_apres_livraison(): void
    {
        app(PlatformSettings::class)->update(['features' => ['referral' => true]]);
        [$parrain] = $this->makeClient();
        $code = $this->signIn($parrain)->getJson('/api/me/referral')->assertOk()->json('code');

        $this->express('0991112233', 'Joël Mbuyi', $code)->assertCreated();
        $filleul = User::where('phone', '243991112233')->firstOrFail();
        $this->assertSame($parrain->id, $filleul->referred_by);

        $bienvenue = $this->signIn($filleul)->getJson('/api/me/vouchers')->assertOk()->json('data.0.code');
        $this->assertStringStartsWith('BIENV-', $bienvenue);

        // Le parrain ne voit pas le bon de son filleul
        $this->signIn($parrain)->getJson('/api/me/vouchers')->assertJsonCount(0, 'data');

        // Le filleul commande avec son bon, la commande est livrée
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 30);
        $address = $filleul->addresses()->create(['label' => 'Maison', 'street' => 'Av. 2', 'city' => 'Kinshasa', 'latitude' => -4.40, 'longitude' => 15.28, 'is_default' => true]);
        $checkoutId = $this->checkout($filleul, $address, [['product_id' => $product->id, 'quantity' => 1]], ['promo_code' => $bienvenue])
            ->assertCreated()->json('id');
        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();
        $this->assertEquals(2.0, (float) $order->discount_amount);

        $this->payCheckout($checkoutId);
        $this->readyByVendor($vendor, $order);
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order->fresh()), $order->fresh());

        $reward = ReferralReward::firstOrFail();
        $this->assertSame('granted', $reward->status);
        $merci = PromoCode::findOrFail($reward->reward_code_id);
        $this->assertSame($parrain->id, $merci->user_id);
        $this->assertStringStartsWith('MERCI-', $merci->code);
        $this->signIn($parrain)->getJson('/api/me/referral')->assertJsonPath('stats.granted', 1)->assertJsonCount(1, 'vouchers');
    }

    public function test_pas_d_auto_parrainage_ni_meme_numero(): void
    {
        app(PlatformSettings::class)->update(['features' => ['referral' => true]]);
        [$parrain] = $this->makeClient();
        $code = $this->signIn($parrain)->getJson('/api/me/referral')->json('code');

        // Le parrain lui-même repasse par l'achat express avec son propre code : rien
        $this->express($parrain->phone, 'Moi', $code)->assertOk();
        $this->assertSame(0, ReferralReward::count());
    }
}
