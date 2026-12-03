<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\LedgerEntry;
use App\Models\Payment;
use App\Services\GatewayFeeService;
use App\Services\LedgerService;
use App\Services\PlatformRevenue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

/**
 * Les frais du fournisseur de paiement sont à la charge d'AStore : le client
 * paie le prix affiché, le vendeur touche sa part entière. Ces frais doivent
 * donc exister au registre, sinon le revenu de la plateforme paraît plus
 * élevé qu'il ne l'est.
 */
class GatewayFeeTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function useRates(float $collection, float $operator = 0): void
    {
        config([
            'payment.gateway' => 'fake',
            'payment.fees.fake' => [
                'collection_percent' => $collection,
                'payout_percent' => 1.0,
                'operator_percent' => ['orange_money' => $operator],
            ],
        ]);
    }

    /**
     * Le frais attendu, calculé en centimes entiers comme le fait le code.
     *
     * Le comparer à un produit de flottants échoue sur un demi-centime :
     * 111,50 × 3 % vaut 3,345, que le binaire arrondit tantôt à 3,34,
     * tantôt à 3,35. L'argent se calcule en entiers, pas en flottants.
     */
    private function expectedFee(Payment $payment, float $percent): float
    {
        $cents = (int) round(((float) $payment->amount) * 100);

        return (int) round($cents * $percent / 100) / 100;
    }

    /**
     * Un prix qu'un livreur tout neuf a le droit de prendre.
     *
     * Au-delà de `driver.high_value` (100 $), la course est réservée aux
     * livreurs confirmés — dix livraisons réussies — et la prise en charge
     * répond 409. Ne pas remonter ce prix sans rendre le livreur confirmé.
     */
    private function priceADriverCanCarry(): float
    {
        return 40;
    }

    public function test_un_encaissement_enregistre_le_frais_pris_en_charge(): void
    {
        $this->useRates(1.0);

        $this->readyOrder(price: 100);
        $payment = Payment::latest('id')->firstOrFail();

        $expected = $this->expectedFee($payment, 1.0);

        $this->assertEquals($expected, (float) $payment->fee_amount);
        $this->assertSame(GatewayFeeService::ESTIMATED, $payment->fee_source);
        $this->assertEquals(
            round(((float) $payment->amount) - $expected, 2),
            (float) $payment->net_amount,
        );
    }

    public function test_le_frais_est_debite_du_compte_de_la_plateforme(): void
    {
        $this->useRates(1.0);

        $this->readyOrder(price: 100);
        $payment = Payment::latest('id')->firstOrFail();

        $entry = LedgerEntry::where('account', LedgerAccount::Platform->value)
            ->where('kind', 'payment_fee')
            ->latest('id')
            ->first();

        $this->assertNotNull($entry, 'Le frais de passerelle doit laisser une ligne au registre.');
        $this->assertTrue((float) $entry->amount < 0, 'Le frais est une sortie, donc négatif.');
        $this->assertEquals(-(float) $payment->fee_amount, (float) $entry->amount);
    }

    public function test_le_frais_de_loperateur_sajoute_a_celui_du_fournisseur(): void
    {
        $this->useRates(1.0, 2.0);

        $this->readyOrder(price: 100);
        $payment = Payment::latest('id')->firstOrFail();

        // 1 % pour le fournisseur + 2 % pour l'opérateur
        $this->assertEquals(
            $this->expectedFee($payment, 3.0),
            (float) $payment->fee_amount,
        );
    }

    public function test_sans_frais_configures_rien_nest_debite(): void
    {
        $this->useRates(0);

        $this->readyOrder(price: 100);

        $this->assertEquals(0, (float) Payment::latest('id')->firstOrFail()->fee_amount);
        $this->assertSame(
            0,
            LedgerEntry::where('kind', 'payment_fee')->count(),
            'Un frais nul ne doit pas encombrer le registre.',
        );
    }

    public function test_la_somme_des_postes_egale_le_solde_de_la_plateforme(): void
    {
        // La garantie la plus importante du rapport : rien ne se perd en route.
        $this->useRates(1.0, 1.5);

        [$order] = $this->readyOrder(price: $this->priceADriverCanCarry());
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        $revenue = app(PlatformRevenue::class)->breakdown(Currency::Usd);
        $balance = app(LedgerService::class)->total(LedgerAccount::Platform, Currency::Usd) / 100;

        $sum = $revenue['gross'] + $revenue['gatewayFees']
            + $revenue['commercialCosts'] + $revenue['losses'] + $revenue['other'];

        $this->assertEqualsWithDelta($balance, $revenue['net'], 0.01);
        $this->assertEqualsWithDelta($balance, $sum, 0.01);
    }

    public function test_le_revenu_net_est_inferieur_au_brut_quand_astore_absorbe_des_frais(): void
    {
        $this->useRates(1.0, 1.5);

        // Les commissions n'entrent au registre qu'au règlement, donc à la
        // livraison : il faut aller jusqu'au bout du parcours.
        [$order] = $this->readyOrder(price: $this->priceADriverCanCarry());
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        $revenue = app(PlatformRevenue::class)->breakdown(Currency::Usd);

        $this->assertTrue($revenue['gross'] > 0, 'Les commissions doivent apparaître en brut.');
        $this->assertTrue($revenue['gatewayFees'] < 0, 'Les frais absorbés sont une sortie.');
        $this->assertTrue($revenue['net'] < $revenue['gross'], 'Le net doit être inférieur au brut.');
        $this->assertNotNull($revenue['gatewayFeeRatio']);
    }

    public function test_le_rapport_signale_que_les_frais_sont_estimes(): void
    {
        $this->useRates(1.0);

        $this->readyOrder(price: 100);

        $revenue = app(PlatformRevenue::class)->breakdown(Currency::Usd);

        $this->assertTrue(
            $revenue['feesAreEstimated'],
            "Tant que le fournisseur ne renvoie pas ses frais, le rapport doit le dire.",
        );
    }

    public function test_un_type_decriture_inconnu_reste_compte(): void
    {
        $this->useRates(0);

        app(LedgerService::class)->add(
            LedgerAccount::Platform, null, Currency::Usd, -500, 'un_poste_inconnu'
        );

        $revenue = app(PlatformRevenue::class)->breakdown(Currency::Usd);

        $this->assertEquals(-5, $revenue['other']);
        $this->assertEquals(-5, $revenue['net']);
    }

    public function test_ladmin_voit_la_decomposition_du_revenu(): void
    {
        $this->useRates(1.0);
        $this->readyOrder(price: 100);

        $this->signIn($this->makeAdmin())
            ->getJson('/api/admin/finance')
            ->assertOk()
            ->assertJsonStructure([
                'revenue' => [
                    'USD' => ['gross', 'gatewayFees', 'commercialCosts', 'losses', 'net', 'feesAreEstimated', 'byKind'],
                ],
            ]);
    }
}
