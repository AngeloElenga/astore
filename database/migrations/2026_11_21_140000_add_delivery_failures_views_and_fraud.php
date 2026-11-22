<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deliveries', function (Blueprint $table) {
            // Livraison échouée : pourquoi, quand, et retour du colis à la boutique
            $table->string('failure_reason', 30)->nullable();
            $table->string('failure_note', 300)->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->timestamp('returned_at')->nullable();
            // Contrôle de position à la remise
            $table->unsignedInteger('handover_distance_m')->nullable();
            $table->boolean('handover_flagged')->default(false);
        });

        Schema::table('users', function (Blueprint $table) {
            // Livraisons ratées par la faute du client (absent, refus) : au-delà d'un seuil, plus d'espèces
            $table->unsignedSmallInteger('failed_deliveries')->default(0);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->unsignedInteger('views_count')->default(0);   // vues de la fiche (une par personne toutes les 6 h)
        });
    }

    public function down(): void
    {
        Schema::table('deliveries', fn (Blueprint $t) => $t->dropColumn(['failure_reason', 'failure_note', 'failed_at', 'returned_at', 'handover_distance_m', 'handover_flagged']));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('failed_deliveries'));
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn('views_count'));
    }
};
