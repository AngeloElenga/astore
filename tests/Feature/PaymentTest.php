<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Checkout;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Payment;
use App\Services\LedgerService;
use App\Services\PaymentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PaymentTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function placeOrder(int $stock = 10): array
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35, Currency::Usd, $stock);
        [$client, $address] = $this->makeClient();

        $response = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();

        return [$response, $vendor, $product, $client];
    }

    public function test_un_paiement_reussi_bloque_l_argent_et_rend_la_commande_visible(): void
    {
        [$response, $vendor] = $this->placeOrder();
        $checkoutId = $response->json('id');

        $this->payCheckout($checkoutId);

        $this->assertSame('paid', Checkout::find($checkoutId)->status->value);
        $this->assertSame(OrderPaymentStatus::Paid, Order::first()->payment_status);

        $charge = (int) round((float) Order::first()->charge_amount * 100);
        $this->assertSame($charge, app(LedgerService::class)->balance(LedgerAccount::Escrow, null, Currency::Usd));

        $this->signIn($vendor)->getJson('/api/vendor/orders')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_la_meme_confirmation_deux_fois_ne_double_rien(): void
    {
        [$response] = $this->placeOrder();

        $this->payCheckout($response->json('id'));
        $this->payCheckout($response->json('id'));

        $this->assertSame(1, LedgerEntry::where('account', 'escrow')->count());
    }

    public function test_un_montant_incorrect_part_en_examen(): void
    {
        [$response] = $this->placeOrder();
        $payment = Payment::firstOrFail();

        app(PaymentService::class)->applyResult($payment->id, 'succeeded', '1.00', 'USD');

        $this->assertSame('review', $payment->fresh()->status->value);
        $this->assertSame('amount_mismatch', $payment->fresh()->failure_reason);
        $this->assertSame(OrderPaymentStatus::Unpaid, Order::first()->payment_status);
    }

    public function test_l_expiration_annule_remet_le_stock_et_un_paiement_tardif_part_en_examen(): void
    {
        [$response, , $product] = $this->placeOrder(10);
        $id = $response->json('id');

        Checkout::whereKey($id)->update(['expires_at' => now()->subMinute()]);

        $this->assertSame(1, app(PaymentService::class)->expirePending());
        $this->assertSame(10, $product->fresh()->stock);
        $this->assertSame(OrderStatus::Annulee, Order::first()->status);
        $this->assertSame('expired', Checkout::find($id)->status->value);

        $payment = Payment::firstOrFail();
        app(PaymentService::class)->applyResult($payment->id, 'succeeded', (string) $payment->amount, 'USD');

        $this->assertSame('review', $payment->fresh()->status->value);
        $this->assertSame(OrderStatus::Annulee, Order::first()->status);
    }

    public function test_un_numero_refuse_fait_echouer_le_paiement_puis_on_peut_relancer(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $response = $this->checkout(
            $client, $address, [['product_id' => $product->id, 'quantity' => 1]], ['phone' => '243810000000']
        )->assertCreated();

        $this->assertSame('failed', $response->json('payment.status'));
        $this->assertSame('pending_payment', $response->json('status'));

        $retry = $this->postJson("/api/checkouts/{$response->json('id')}/payments", [
            'operator' => 'mpesa', 'phone' => '243821234567',
        ])->assertOk();

        $this->assertSame('pending', $retry->json('payment.status'));
    }

    public function test_le_webhook_exige_une_bonne_signature(): void
    {
        config(['payment.webhook_secret' => 'test-secret']);
        $this->placeOrder();
        $payment = Payment::firstOrFail();

        $body   = json_encode(['reference' => $payment->id, 'status' => 'succeeded', 'amount' => (float) $payment->amount, 'currency' => 'USD']);
        $server = ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'];

        $this->call('POST', '/api/webhooks/payments', [], [], [], $server + ['HTTP_X_SIGNATURE' => 'faux'], $body)
            ->assertForbidden();

        $good = hash_hmac('sha256', $body, 'test-secret');

        $this->call('POST', '/api/webhooks/payments', [], [], [], $server + ['HTTP_X_SIGNATURE' => $good], $body)
            ->assertOk();

        $this->assertSame('succeeded', $payment->fresh()->status->value);
    }

    public function test_le_client_voit_la_liste_de_ses_commandes(): void
    {
        [$response, , , $client] = $this->placeOrder();
        $this->payCheckout($response->json('id'));

        $this->signIn($client)->getJson('/api/orders')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.vendor.name', 'Boutique Test');
    }
}