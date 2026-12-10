<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vendor_profiles', function (Blueprint $table) {
            // unverified | simplified (« Vendeur Approuvé ») | official (« Vendeur Vérifié »)
            $table->string('verification_tier', 12)->default('unverified')->index();
            // Dossier officiel : pending | approved | rejected (null : jamais envoyé)
            $table->string('verification_status', 10)->nullable()->index();
            $table->string('legal_name', 150)->nullable();
            // Numéros chiffrés dans la base ; l'empreinte (HMAC) sert à refuser les doublons
            $table->text('rccm_number')->nullable();
            $table->string('rccm_hash', 64)->nullable()->unique();
            $table->text('tax_id')->nullable();
            $table->string('tax_id_hash', 64)->nullable()->unique();
            $table->string('id_type', 30)->nullable();
            $table->text('id_number')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->json('documents_data')->nullable();        // fichiers : chemin, type, taille, date d'envoi, validité
            $table->timestamp('verification_submitted_at')->nullable();
            $table->timestamp('verification_reviewed_at')->nullable();
            $table->foreignId('verification_reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            // Palier simplifié : position de l'échoppe confirmée sur place (par le vendeur au GPS, ou par l'équipe)
            $table->timestamp('location_confirmed_at')->nullable();
            $table->string('location_confirmed_by', 10)->nullable();   // gps | admin
            $table->timestamp('documents_expiry_notified_at')->nullable();
        });

        // Boutiques déjà validées : « Vendeur Approuvé »
        DB::table('vendor_profiles')->where('is_validated', true)->update(['verification_tier' => 'simplified']);
    }

    public function down(): void
    {
        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('verification_reviewed_by');
            $table->dropUnique(['rccm_hash']);
            $table->dropUnique(['tax_id_hash']);
            $table->dropIndex(['verification_tier']);
            $table->dropIndex(['verification_status']);
            $table->dropColumn([
                'verification_tier', 'verification_status', 'legal_name', 'rccm_number', 'rccm_hash', 'tax_id', 'tax_id_hash',
                'id_type', 'id_number', 'rejection_reason', 'documents_data', 'verification_submitted_at', 'verification_reviewed_at',
                'location_confirmed_at', 'location_confirmed_by', 'documents_expiry_notified_at',
            ]);
        });
    }
};
