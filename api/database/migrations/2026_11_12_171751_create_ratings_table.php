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
        Schema::create('ratings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('rater_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('ratee_id')->constrained('users')->cascadeOnDelete();
            $table->string('ratee_role', 10);            // client | vendeur | livreur
            $table->unsignedTinyInteger('score');        // 1 à 5
            $table->string('comment', 500)->nullable();
            $table->boolean('is_hidden')->default(false);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['order_id', 'rater_id', 'ratee_id']);
            $table->index(['ratee_id', 'is_hidden']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ratings');
    }
};
