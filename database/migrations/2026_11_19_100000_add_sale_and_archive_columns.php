<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Promotion sur un produit : prix promo et période
        Schema::table('products', function (Blueprint $table) {
            $table->decimal('sale_price', 12, 2)->nullable()->after('price');
            $table->timestamp('sale_starts_at')->nullable()->after('sale_price');
            $table->timestamp('sale_ends_at')->nullable()->after('sale_starts_at');
        });

        // Code promo supprimé : archivé s'il a déjà servi (trace comptable)
        Schema::table('promo_codes', function (Blueprint $table) {
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn(['sale_price', 'sale_starts_at', 'sale_ends_at']));
        Schema::table('promo_codes', fn (Blueprint $t) => $t->dropSoftDeletes());
    }
};
