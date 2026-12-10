<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Boutiques mises en favori par un client.
     *
     * Même forme que la table `favorites` des produits : une ligne par
     * couple, la date pour afficher les plus récentes d'abord, et la clé
     * primaire sur les deux colonnes pour qu'on ne puisse pas mettre deux
     * fois la même boutique en favori.
     */
    public function up(): void
    {
        Schema::create('favorite_vendors', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->primary(['user_id', 'vendor_id']);
            // Pour compter rapidement les clients qui suivent une boutique.
            $table->index('vendor_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('favorite_vendors');
    }
};
