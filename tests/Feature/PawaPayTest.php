<?php

namespace Tests\Feature;

use App\Enums\CheckoutStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Models\Checkout;
use App\Models\Payment;
use App\Models\Payout;
use App\Services\PayoutService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PawaPayTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'payment.gateway'               => 'pawapay',
            'payment.pawapay.token'         => 'test-token',
            'payment.pawapay.sandbox'       => true,
            'payment.pawapay.callback_ips'  => [],
        ]);
    }

    private function startCheckout(): array
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $id = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]], ['operator' => 'mpesa'])
            ->assertSuccessful()->json('id');

        return [$id, Payment::where('checkout_id', $id)->firstOrFail()];
    }

    public function test_un_paiement_part_chez_pawapay_et_le_rappel_est_verifie_avant_d_etre_cru(): void
    {
        $status = 'PROCESSING';
        Http::fake(function (Request $request) use (&$status) {
            if ($request->method() === 'POST' && str_ends_with($request->url(), '/v2/deposits')) {
                return Http::response(['depositId' => $request['depositId'], 'status' => 'ACCEPTED', 'created' => now()->toIso8601String()]);
            }
            if ($request->method() === 'GET' && str_contains($request->url(), '/v2/deposits/')) {
                $payment = Payment::firstOrFail();
                return Http::response(['status' => 'FOUND', 'data' => [
                    'depositId' => $payment->id, 'status' => $status,
                    'amount' => number_format((float) $payment->amount, 2, '.', ''), 'currency' => $payment->currency->value,
                ]]);
            }
            return Http::response([], 404);
        });

        [$checkoutId, $payment] = $this->startCheckout();

        // La demande envoyée : bon opérateur, numéro sans « + », montant en chaîne, clé dans l'en-tête
        Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/v2/deposits')
            && $r->hasHeader('Authorization', 'Bearer test-token')
            && $r['payer']['accountDetails']['provider'] === 'VODACOM_MPESA_COD'
            && $r['payer']['accountDetails']['phoneNumber'] === '243812345678'
            && is_string($r['amount']) && $r['depositId'] === $payment->id);
        $this->assertSame(PaymentStatus::Pending, $payment->fresh()->status);

        // Faux rappel « COMPLETED » alors que pawaPay dit « en cours » : rien n'est validé
        $this->postJson('/api/webhooks/pawapay/deposits', ['depositId' => $payment->id, 'status' => 'COMPLETED'])->assertOk();
        $this->assertSame(CheckoutStatus::PendingPayment, Checkout::find($checkoutId)->status);

        // pawaPay confirme : le panier est payé
        $status = 'COMPLETED';
        $this->postJson('/api/webhooks/pawapay/deposits', ['depositId' => $payment->id, 'status' => 'COMPLETED'])->assertOk();
        $this->assertSame(CheckoutStatus::Paid, Checkout::find($checkoutId)->status);
        $this->assertSame(PaymentStatus::Succeeded, $payment->fresh()->status);

        // Rappel en double : sans effet
        $this->postJson('/api/webhooks/pawapay/deposits', ['depositId' => $payment->id])->assertOk();
        $this->assertSame(PaymentStatus::Succeeded, $payment->fresh()->status);
    }

    public function test_un_refus_de_l_operateur_echoue_tout_de_suite_et_une_coupure_reste_en_attente(): void
    {
        Http::fake(['*/v2/deposits' => Http::response(['status' => 'REJECTED', 'failureReason' => ['failureCode' => 'INVALID_PHONE_NUMBER', 'failureMessage' => 'x']])]);
        [, $payment] = $this->startCheckout();
        $this->assertSame(PaymentStatus::Failed, $payment->fresh()->status);
        $this->assertSame('invalid_phone_number', $payment->fresh()->failure_reason);
    }

    public function test_le_rapprochement_rattrape_un_rappel_perdu(): void
    {
        Http::fake(function (Request $request) {
            if ($request->method() === 'POST') {
                return Http::response([], 503);   // réponse incertaine : on ne conclut pas
            }
            $payment = Payment::firstOrFail();
            return Http::response(['status' => 'FOUND', 'data' => [
                'depositId' => $payment->id, 'status' => 'COMPLETED',
                'amount' => (string) $payment->amount, 'currency' => $payment->currency->value,
            ]]);
        });

        [$checkoutId, $payment] = $this->startCheckout();
        $this->assertSame(PaymentStatus::Pending, $payment->fresh()->status);

        $this->travel(3)->minutes();
        $this->artisan('payments:reconcile')->assertSuccessful();

        $this->assertSame(CheckoutStatus::Paid, Checkout::find($checkoutId)->status);
    }

    public function test_un_envoi_d_argent_est_finalise_par_le_rappel_verifie(): void
    {
        [$client] = $this->makeClient();
        $payout = Payout::create([
            'user_id' => $client->id, 'type' => 'refund', 'operator' => 'airtel_money', 'phone' => '243991234567',
            'currency' => 'CDF', 'amount' => 25000, 'status' => PayoutStatus::Pending,
        ]);

        $final = 'PROCESSING';
        Http::fake(function (Request $request) use (&$final, $payout) {
            if ($request->method() === 'POST') {
                return Http::response(['payoutId' => $request['payoutId'], 'status' => 'ACCEPTED']);
            }
            return Http::response(['status' => 'FOUND', 'data' => ['payoutId' => $payout->id, 'status' => $final, 'amount' => '25000', 'currency' => 'CDF']]);
        });

        app(PayoutService::class)->processPending();
        Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/v2/payouts')
            && $r['recipient']['accountDetails']['provider'] === 'AIRTEL_COD' && $r['amount'] === '25000');
        $this->assertSame(PayoutStatus::Processing, $payout->fresh()->status);

        $final = 'COMPLETED';
        $this->postJson('/api/webhooks/pawapay/payouts', ['payoutId' => $payout->id])->assertOk();
        $this->assertSame(PayoutStatus::Succeeded, $payout->fresh()->status);
    }

    public function test_un_operateur_non_pris_en_charge_est_refuse_et_les_rappels_d_ailleurs_bloques(): void
    {
        Http::fake();
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]], ['operator' => 'afrimoney'])
            ->assertStatus(422)->assertJsonValidationErrors('operator');

        config(['payment.pawapay.callback_ips' => ['18.192.208.15']]);
        $this->postJson('/api/webhooks/pawapay/deposits', ['depositId' => 'x'])->assertForbidden();
    }

    public function test_la_sante_du_systeme_et_le_controle_avant_production(): void
    {
        $this->signIn($this->makeAdmin())->getJson('/api/admin/system/health')
            ->assertOk()->assertJsonStructure(['checks' => [['group', 'key', 'label', 'status', 'detail']], 'summary' => ['ok', 'warn', 'fail']]);

        $this->artisan('astore:preflight')->assertExitCode(1);   // en test : sauvegarde absente, planificateur arrêté…
    }
}
