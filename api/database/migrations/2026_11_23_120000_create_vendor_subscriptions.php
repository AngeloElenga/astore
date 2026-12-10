<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Formules proposées aux boutiques (modifiables par l'admin)
        Schema::create('subscription_plans', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();             // free, starter, pro, premium
            $table->string('name', 40);
            $table->string('tagline', 160)->nullable();
            $table->unsignedTinyInteger('position')->default(0);
            $table->boolean('is_active')->default(true);
            $table->decimal('commission_percent', 5, 2);       // commission sur chaque vente livrée
            $table->json('prices')->nullable();                // {"monthly":{"USD":12,"CDF":34000}, "weekly":…, "yearly":…}
            $table->unsignedSmallInteger('trial_days')->default(0);
            $table->json('limits');                            // produits, employés, fonctionnalités incluses
            $table->timestamps();
        });

        // Une ligne par période (essai, payée, en attente de paiement) : c'est aussi l'historique
        Schema::create('vendor_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained('subscription_plans')->restrictOnDelete();
            $table->string('period', 10)->nullable();          // weekly | monthly | yearly (null : essai)
            $table->string('status', 12)->index();             // pending | trial | active | expired | replaced | failed
            $table->string('currency', 3)->nullable();
            $table->decimal('amount', 12, 2)->default(0);      // payé pour cette période
            $table->decimal('credit', 12, 2)->default(0);      // reste de l'ancienne formule déduit (changement en cours de période)
            $table->string('method', 15)->nullable();          // wallet | mobile_money | admin | trial
            $table->boolean('auto_renew')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable()->index();
            $table->timestamp('reminded_at')->nullable();
            $table->foreignId('granted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note', 200)->nullable();
            $table->timestamps();
            $table->index(['vendor_id', 'status']);
        });

        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->timestamp('trial_used_at')->nullable();    // un seul essai gratuit par boutique
        });

        // Produit masqué parce que la formule ne permet plus autant de produits (remis en vente au changement de formule)
        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('plan_hidden_at')->nullable();
        });

        // Paiement mobile money d'un abonnement (même circuit que les paniers)
        Schema::table('payments', function (Blueprint $table) {
            $table->uuid('checkout_id')->nullable()->change();
            $table->foreignId('vendor_subscription_id')->nullable()->after('checkout_id')->constrained('vendor_subscriptions')->nullOnDelete();
        });

        $now = now();
        $all = ['promo_codes', 'price_offers', 'group_buy', 'ai_assistant', 'product_import', 'sales_charts', 'picking_slip', 'featured'];
        $only = fn (array $on) => array_merge(array_fill_keys($all, false), array_fill_keys($on, true));
        $plans = [
            ['free', 'Gratuit', 'Pour démarrer : vous ne payez qu’une commission sur vos ventes.', 1, 8, null, 0,
                ['max_products' => 20, 'max_staff' => 0] + $only(['picking_slip'])],
            ['starter', 'Starter', 'Pour les petites boutiques qui veulent grandir.', 2, 6,
                ['weekly' => ['USD' => 2, 'CDF' => 5500], 'monthly' => ['USD' => 6, 'CDF' => 17000], 'yearly' => ['USD' => 60, 'CDF' => 170000]], 7,
                ['max_products' => 100, 'max_staff' => 1] + $only(['picking_slip', 'promo_codes', 'sales_charts'])],
            ['pro', 'Pro', 'Tous les outils pour vendre plus : négociation, achat groupé, import, IA.', 3, 4,
                ['weekly' => ['USD' => 4, 'CDF' => 11000], 'monthly' => ['USD' => 12, 'CDF' => 34000], 'yearly' => ['USD' => 120, 'CDF' => 340000]], 14,
                ['max_products' => 500, 'max_staff' => 3] + $only(['picking_slip', 'promo_codes', 'sales_charts', 'price_offers', 'group_buy', 'product_import', 'ai_assistant'])],
            ['premium', 'Premium', 'Sans limite, la commission la plus basse et votre boutique mise en avant.', 4, 2.5,
                ['weekly' => ['USD' => 8, 'CDF' => 22000], 'monthly' => ['USD' => 25, 'CDF' => 70000], 'yearly' => ['USD' => 250, 'CDF' => 700000]], 14,
                ['max_products' => null, 'max_staff' => 10] + $only($all)],
        ];
        foreach ($plans as [$code, $name, $tagline, $position, $commission, $prices, $trial, $limits]) {
            DB::table('subscription_plans')->insert([
                'code' => $code, 'name' => $name, 'tagline' => $tagline, 'position' => $position, 'is_active' => true,
                'commission_percent' => $commission, 'prices' => $prices ? json_encode($prices) : null, 'trial_days' => $trial,
                'limits' => json_encode($limits), 'created_at' => $now, 'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendor_subscription_id');
        });
        Schema::table('products', fn (Blueprint $table) => $table->dropColumn('plan_hidden_at'));
        Schema::table('vendor_profiles', fn (Blueprint $table) => $table->dropColumn('trial_used_at'));
        Schema::dropIfExists('vendor_subscriptions');
        Schema::dropIfExists('subscription_plans');
    }
};
