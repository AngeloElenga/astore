<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('delivery_commission_amount', 12, 2)->default(0);   // part de la plateforme sur la livraison
            $table->decimal('refunded_amount', 14, 2)->default(0);              // déjà remboursé au client
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['delivery_commission_amount', 'refunded_amount']);
        });
    }
};
