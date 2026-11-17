<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    // add_promo_codes_to_orders_and_checkouts
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('promo_code_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('discount_amount', 12, 2)->default(0);      // dans la devise de la commande
            $table->string('discount_funded_by', 10)->nullable();        // vendor ou platform
        });

        Schema::table('checkouts', function (Blueprint $table) {
            $table->foreignId('promo_code_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('discount_amount', 12, 2)->default(0);      // dans la devise de paiement
        });
    }

    public function down(): void
    {
        Schema::table('orders', fn (Blueprint $t) => $t->dropConstrainedForeignId('promo_code_id') || $t->dropColumn(['discount_amount', 'discount_funded_by']));
        Schema::table('checkouts', fn (Blueprint $t) => $t->dropConstrainedForeignId('promo_code_id') || $t->dropColumn('discount_amount'));
    }
};
