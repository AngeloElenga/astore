<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Objets lourds et modes de remise :
 * - taille des produits (standard, volumineux, très volumineux) : supplément et véhicule adapté du livreur ;
 * - retrait en boutique et livraison par la boutique elle-même ;
 * - réservation avec acompte (véhicules…) : remise en main propre, le reste est payé à la boutique.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('size_class', 12)->default('standard')->after('stock');
            $table->unsignedTinyInteger('deposit_percent')->nullable()->after('size_class');   // null : vente normale
        });

        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->boolean('offers_pickup')->default(false);
            $table->string('pickup_instructions', 300)->nullable();
            $table->boolean('offers_own_delivery')->default(false);
            $table->json('own_delivery_fee')->nullable();   // {"USD": 3, "CDF": 8000}
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->string('fulfillment', 10)->default('driver')->after('status');   // driver | pickup | vendor
            $table->string('size_class', 12)->default('standard')->after('fulfillment');
            $table->boolean('is_deposit')->default(false)->after('size_class');
            $table->decimal('balance_due', 12, 2)->nullable()->after('is_deposit');   // reste à payer à la boutique (acompte)
            $table->timestamp('handed_over_at')->nullable();
            $table->index(['fulfillment', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['fulfillment', 'status']);
            $table->dropColumn(['fulfillment', 'size_class', 'is_deposit', 'balance_due', 'handed_over_at']);
        });
        Schema::table('vendor_profiles', fn (Blueprint $t) => $t->dropColumn(['offers_pickup', 'pickup_instructions', 'offers_own_delivery', 'own_delivery_fee']));
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn(['size_class', 'deposit_percent']));
    }
};
