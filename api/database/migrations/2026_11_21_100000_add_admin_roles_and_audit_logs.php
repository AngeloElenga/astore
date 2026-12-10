<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_super_admin')->default(false)->after('role');
            $table->json('admin_permissions')->nullable()->after('is_super_admin');   // ce qu'un sous-admin peut faire
            $table->string('admin_title', 60)->nullable()->after('admin_permissions'); // « Support client », « Finances »…
            $table->decimal('admin_refund_limit', 12, 2)->nullable()->after('admin_title'); // plafond en USD par opération (null : aucun)
        });

        // Journal d'audit : qui a fait quoi, quand, sur quoi
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('area', 20)->default('admin');     // admin | vendor
            $table->string('action', 160);                    // ex. POST admin/orders/{order}/cancel
            $table->string('label', 200);                     // en clair : « Commande annulée »
            $table->string('subject_type', 60)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('payload')->nullable();              // ce qui a été envoyé (sans mots de passe ni secrets)
            $table->json('changes')->nullable();              // avant / après quand c'est connu
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 200)->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
            $table->index(['subject_type', 'subject_id']);
            $table->index(['user_id', 'created_at']);
        });

        // Le premier admin existant devient Super Admin (le fondateur)
        $first = DB::table('users')->where('role', 'admin')->orderBy('id')->value('id');
        if ($first) {
            DB::table('users')->where('id', $first)->update(['is_super_admin' => true]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['is_super_admin', 'admin_permissions', 'admin_title', 'admin_refund_limit']));
    }
};
