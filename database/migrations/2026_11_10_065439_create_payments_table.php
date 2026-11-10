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
        Schema::create('payments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('checkout_id')->constrained('checkouts')->cascadeOnDelete();
            $table->string('provider', 30);
            $table->string('operator', 30);
            $table->string('phone', 20);
            $table->string('currency', 3);
            $table->decimal('amount', 14, 2);
            $table->string('status')->default('pending')->index();
            $table->string('provider_reference')->nullable();
            $table->string('failure_reason')->nullable();
            $table->json('provider_payload')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
