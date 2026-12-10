<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Couverture nationale : la ville du livreur et la ville de départ de chaque commande
 * (les boutiques et les adresses ont déjà une colonne « city »).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->string('city', 60)->nullable()->after('zones');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->string('pickup_city', 60)->nullable()->after('pickup_commune');
            $table->index('pickup_city');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['pickup_city']);
            $table->dropColumn('pickup_city');
        });

        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->dropColumn('city');
        });
    }
};
