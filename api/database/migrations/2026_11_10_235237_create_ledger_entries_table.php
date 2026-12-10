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
        Schema::create('ledger_entries', function (Blueprint $table) {
            $table->id();
            $table->string('account', 20);
            $table->foreignId('user_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('currency', 3);
            $table->decimal('amount', 14, 2);          // positif = crédit, négatif = débit
            $table->string('kind', 30);
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->uuid('payout_id')->nullable();
            $table->timestamp('available_at')->nullable();   // vide = en attente
            $table->string('note')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['account', 'user_id', 'currency']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ledger_entries');
    }
};
