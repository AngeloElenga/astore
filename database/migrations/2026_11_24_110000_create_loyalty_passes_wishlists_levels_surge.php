<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ─── Programme de fidélité ────────────────────────────────
        Schema::create('loyalty_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->integer('points');                                   // + gagnés, − utilisés ou repris
            $table->string('kind', 20);                                  // earned | redeemed | reversed | adjustment
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('promo_code_id')->nullable()->constrained('promo_codes')->nullOnDelete();
            $table->string('note', 200)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
            $table->unique(['order_id', 'kind']);                        // une seule fois par commande
        });

        // ─── Abonnement livraison des clients ─────────────────────
        Schema::create('delivery_passes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('period', 10);                                // weekly | monthly | quarterly
            $table->string('status', 10)->index();                       // pending | active | expired | failed
            $table->string('currency', 3);
            $table->decimal('amount', 12, 2);
            $table->unsignedTinyInteger('discount_percent');             // copie des règles au moment de l'achat
            $table->json('max_discount');                                // remise maximale par course, par devise
            $table->unsignedSmallInteger('max_deliveries');
            $table->unsignedSmallInteger('deliveries_used')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable()->index();
            $table->timestamp('reminded_at')->nullable();
            $table->timestamps();
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('delivery_pass_id')->nullable()->after('vendor_subscription_id')->constrained('delivery_passes')->nullOnDelete();
        });

        // ─── Listes d'envies (cadeaux) ────────────────────────────
        Schema::create('wishlists', function (Blueprint $table) {
            $table->id();
            $table->string('code', 12)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 120);
            $table->string('occasion', 20)->default('other');           // wedding | birthday | birth | other
            $table->date('event_date')->nullable();
            $table->text('message')->nullable();
            $table->string('delivery_mode', 10)->default('owner');      // owner : chez l'organisateur ; buyer : chez celui qui offre
            $table->foreignId('address_id')->nullable()->constrained('addresses')->nullOnDelete();
            $table->boolean('is_open')->default(true);
            $table->timestamps();
        });

        Schema::create('wishlist_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('wishlist_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->unsignedSmallInteger('quantity')->default(1);
            $table->string('note', 200)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->foreignId('wishlist_item_id')->nullable()->constrained('wishlist_items')->nullOnDelete();
        });

        Schema::table('orders', function (Blueprint $table) {
            // Abonnement livraison : remise sur les frais de livraison (payée par AStore, le livreur garde sa part)
            $table->foreignId('delivery_pass_id')->nullable()->constrained('delivery_passes')->nullOnDelete();
            $table->decimal('pass_discount_amount', 12, 2)->default(0);
            // Cadeau d'une liste d'envies livré chez l'organisateur
            $table->foreignId('gift_for_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('recipient_name', 120)->nullable();
            $table->string('recipient_phone', 20)->nullable();
            // Niveaux des livreurs : moment où la commande est prête (priorité aux meilleurs livreurs)
            $table->timestamp('ready_at')->nullable()->index();
            // Bonus heures de pointe / pluie, payé par AStore au livreur
            $table->decimal('driver_bonus', 12, 2)->default(0);
            $table->string('driver_bonus_reason', 80)->nullable();
        });

        // ─── Niveaux des livreurs ─────────────────────────────────
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->string('level', 20)->default('debutant');
            $table->timestamp('level_updated_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('driver_profiles', fn (Blueprint $t) => $t->dropColumn(['level', 'level_updated_at']));
        Schema::table('orders', function (Blueprint $t) {
            $t->dropConstrainedForeignId('delivery_pass_id');
            $t->dropConstrainedForeignId('gift_for_user_id');
            $t->dropIndex(['ready_at']);
            $t->dropColumn(['pass_discount_amount', 'recipient_name', 'recipient_phone', 'ready_at', 'driver_bonus', 'driver_bonus_reason']);
        });
        Schema::table('order_items', fn (Blueprint $t) => $t->dropConstrainedForeignId('wishlist_item_id'));
        Schema::dropIfExists('wishlist_items');
        Schema::dropIfExists('wishlists');
        Schema::table('payments', fn (Blueprint $t) => $t->dropConstrainedForeignId('delivery_pass_id'));
        Schema::dropIfExists('delivery_passes');
        Schema::dropIfExists('loyalty_entries');
    }
};
