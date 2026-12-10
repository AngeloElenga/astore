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
        Schema::create('checkouts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('client_id')->constrained('users')->restrictOnDelete();
            $table->string('payment_method');
            $table->string('payment_currency', 3);
            $table->decimal('exchange_rate', 14, 4)->nullable();      // taux verrouillé
            $table->decimal('fx_margin_percent', 5, 2)->default(0);
            $table->decimal('subtotal', 14, 2);                       // tous les montants sont
            $table->decimal('delivery_fee', 14, 2);                   // dans la devise de paiement
            $table->decimal('client_fee', 14, 2);
            $table->decimal('total', 14, 2);
            $table->string('status')->default('pending_payment')->index();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('checkouts');
    }
};
