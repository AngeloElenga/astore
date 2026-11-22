<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Négociation du prix (marchandage) : le client propose, la boutique accepte, refuse ou contre-propose. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->boolean('negotiable')->default(false)->after('is_active');
            $table->decimal('auto_accept_price', 12, 2)->nullable()->after('negotiable');   // offre ≥ ce prix : acceptée tout de suite (jamais montré au client)
        });

        Schema::create('price_offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->foreignId('client_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('quantity');
            $table->string('currency', 3);
            $table->decimal('list_price', 12, 2);                  // prix affiché au moment de l'offre
            $table->decimal('client_price', 12, 2);                // dernière proposition du client (par article)
            $table->decimal('vendor_price', 12, 2)->nullable();    // dernière contre-proposition de la boutique
            $table->decimal('agreed_price', 12, 2)->nullable();    // prix final retenu
            $table->string('status', 12)->index();                 // pending | countered | accepted | refused | expired | cancelled
            $table->unsignedTinyInteger('rounds')->default(1);
            $table->string('client_note', 300)->nullable();
            $table->string('vendor_note', 300)->nullable();
            $table->timestamp('respond_by')->nullable();           // délai pour répondre
            $table->timestamp('valid_until')->nullable();          // prix accepté : à commander avant
            $table->timestamps();

            $table->index(['client_id', 'status']);
            $table->index(['vendor_id', 'status']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->foreignId('price_offer_id')->nullable()->after('variant_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('order_items', fn (Blueprint $t) => $t->dropConstrainedForeignId('price_offer_id'));
        Schema::dropIfExists('price_offers');
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn(['negotiable', 'auto_accept_price']));
    }
};
