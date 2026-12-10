<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Les caractéristiques possibles d'une catégorie (définies par l'admin)
        Schema::create('category_attributes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);                 // « Taille », « Kilométrage »
            $table->string('key', 60);                  // « taille », « kilometrage »
            $table->string('type', 10)->default('text'); // text, number, select
            $table->json('options')->nullable();        // valeurs possibles pour « select »
            $table->string('unit', 15)->nullable();     // « km », « Go », « kg »
            $table->boolean('is_required')->default(false);
            $table->boolean('is_variant')->default(false); // sert à créer des variantes (taille, couleur)
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->unique(['category_id', 'key']);
        });

        // Les valeurs des caractéristiques d'un produit : {"marque": "Toyota", "annee": 2018}
        Schema::table('products', function (Blueprint $table) {
            $table->json('specs')->nullable()->after('description');
        });

        // Variantes : une combinaison d'options (taille M + rouge), avec son stock et éventuellement son prix
        Schema::create('product_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->json('options');
            $table->string('sku', 60)->nullable();
            $table->decimal('price', 12, 2)->nullable();   // vide = prix du produit
            $table->unsignedInteger('stock')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->foreignId('variant_id')->nullable()->after('product_id')->constrained('product_variants')->nullOnDelete();
            $table->string('variant_label', 150)->nullable()->after('product_name');
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('variant_id');
            $table->dropColumn('variant_label');
        });
        Schema::dropIfExists('product_variants');
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn('specs'));
        Schema::dropIfExists('category_attributes');
    }
};
