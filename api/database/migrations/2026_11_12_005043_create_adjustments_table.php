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
        Schema::create('adjustments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();    // le client remboursé, ou le portefeuille corrigé
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 10);            // refund | wallet
            $table->string('currency', 3);
            $table->decimal('amount', 14, 2);      // wallet : positif = crédit, négatif = débit
            $table->json('split')->nullable();     // remboursement : part du vendeur, du livreur et de la plateforme
            $table->string('reason', 300);
            $table->timestamp('created_at')->useCurrent();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('adjustments');
    }
};
