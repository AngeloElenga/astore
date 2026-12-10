<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Devise d'affichage choisie par le client (null : prix dans la devise de chaque boutique)
        Schema::table('users', function (Blueprint $table) {
            $table->string('display_currency', 3)->nullable()->after('role');
        });

        // D'où vient le taux : saisi par l'admin ou récupéré automatiquement
        Schema::table('exchange_rates', function (Blueprint $table) {
            $table->string('source', 20)->default('manual')->after('rate');
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('display_currency'));
        Schema::table('exchange_rates', fn (Blueprint $table) => $table->dropColumn('source'));
    }
};
