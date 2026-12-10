<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Parrainage + achat sans compte :
 *  - chaque client a un code à partager ; le filleul reçoit un bon de bienvenue, le parrain un bon après la 1re livraison du filleul
 *  - un compte « express » (créé au moment de commander, par code WhatsApp/SMS) n'a ni e-mail ni mot de passe au départ
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->change();
            $table->string('password')->nullable()->change();
            $table->boolean('passwordless')->default(false)->after('password');   // compte express : mot de passe à créer
            $table->string('referral_code', 12)->nullable()->unique()->after('passwordless');
            $table->foreignId('referred_by')->nullable()->after('referral_code')->constrained('users')->nullOnDelete();
        });

        Schema::table('promo_codes', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('vendor_id')->constrained()->cascadeOnDelete();   // bon personnel
            $table->json('amounts')->nullable()->after('value');        // {"USD": 2, "CDF": 5000} : s'adapte à la devise du panier
            $table->json('min_amounts')->nullable()->after('min_subtotal');
        });

        Schema::create('referral_rewards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('referrer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('referee_id')->unique()->constrained('users')->cascadeOnDelete();   // un seul parrain par filleul
            $table->string('status', 12)->default('pending')->index();   // pending | granted | refused
            $table->string('refusal_reason', 60)->nullable();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('welcome_code_id')->nullable()->constrained('promo_codes')->nullOnDelete();
            $table->foreignId('reward_code_id')->nullable()->constrained('promo_codes')->nullOnDelete();
            $table->timestamp('granted_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referral_rewards');
        Schema::table('promo_codes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('user_id');
            $table->dropColumn(['amounts', 'min_amounts']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('referred_by');
            $table->dropColumn(['passwordless', 'referral_code']);
        });
    }
};
