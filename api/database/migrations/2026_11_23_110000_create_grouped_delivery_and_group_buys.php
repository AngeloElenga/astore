<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Achat groupé : le prix de gros est débloqué quand assez de clients rejoignent le groupe
        Schema::create('group_buys', function (Blueprint $table) {
            $table->id();
            $table->string('code', 12)->unique();                       // lien à partager : /groupe/{code}
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('leader_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('unit_price', 12, 2);
            $table->string('currency', 3);
            $table->unsignedTinyInteger('target');                      // nombre de participants qui ont payé
            $table->string('status', 12)->default('open')->index();     // open | completed | expired | cancelled
            $table->timestamp('expires_at')->index();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::table('products', function (Blueprint $table) {
            $table->decimal('group_price', 12, 2)->nullable()->after('auto_accept_price');
            $table->unsignedTinyInteger('group_size')->nullable()->after('group_price');
            $table->unsignedSmallInteger('group_hours')->nullable()->after('group_size');
        });

        Schema::table('orders', function (Blueprint $table) {
            // Livraison groupée : les commandes d'un même panier partent avec un seul livreur
            $table->uuid('delivery_group')->nullable()->index()->after('checkout_id');
            $table->timestamp('group_released_at')->nullable()->after('delivery_group');
            // Achat groupé : la commande attend que le groupe soit complet avant d'aller chez le vendeur
            $table->foreignId('group_buy_id')->nullable()->after('group_released_at')->constrained('group_buys')->nullOnDelete();
            $table->boolean('group_hold')->default(false)->index()->after('group_buy_id');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('group_buy_id');
            $table->dropColumn(['delivery_group', 'group_released_at', 'group_hold']);
        });
        Schema::table('products', fn (Blueprint $table) => $table->dropColumn(['group_price', 'group_size', 'group_hours']));
        Schema::dropIfExists('group_buys');
    }
};
