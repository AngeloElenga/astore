<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Unité de vente du produit (pièce, kg, caisse…). Les produits existants restent des pièces.
        Schema::table('products', function (Blueprint $table) {
            $table->string('unit', 12)->default('piece')->after('stock');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('unit');
        });
    }
};
