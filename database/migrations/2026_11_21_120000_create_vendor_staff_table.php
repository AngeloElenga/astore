<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Employés d'une boutique : chacun a son propre compte, le vendeur choisit son rôle
        Schema::create('vendor_staff', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();   // le propriétaire de la boutique
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete(); // une seule boutique par employé
            $table->string('role', 20);                                                 // manager | preparer | catalog
            $table->boolean('is_active')->default(true);
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['vendor_id', 'is_active']);
        });

        // Le journal d'audit sait aussi pour quelle boutique l'action a été faite
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->foreignId('vendor_id')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
            $table->index(['vendor_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendor_id');
        });
        Schema::dropIfExists('vendor_staff');
    }
};
