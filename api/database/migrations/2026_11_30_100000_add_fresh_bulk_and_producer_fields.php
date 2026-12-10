<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            // Produits frais : date de récolte, mois de saison sous la forme « ,3,4,5, » (vide = toute l'année)
            $table->date('harvested_at')->nullable()->after('unit');
            $table->string('season_months', 40)->nullable()->after('harvested_at');
            // Vente en gros : quantité minimale par commande, prix de gros à partir d'une quantité
            $table->unsignedInteger('min_order_qty')->nullable()->after('season_months');
            $table->decimal('bulk_price', 12, 2)->nullable()->after('min_order_qty');
            $table->unsignedInteger('bulk_min_qty')->nullable()->after('bulk_price');
        });

        Schema::table('vendor_profiles', function (Blueprint $table) {
            // Producteur qui vend sa propre production, et le lieu où il produit
            $table->boolean('is_producer')->default(false);
            $table->string('production_place', 120)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['harvested_at', 'season_months', 'min_order_qty', 'bulk_price', 'bulk_min_qty']);
        });

        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->dropColumn(['is_producer', 'production_place']);
        });
    }
};
