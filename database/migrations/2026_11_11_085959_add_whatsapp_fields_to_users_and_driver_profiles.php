<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('whatsapp_opt_in_at')->nullable();   // date du consentement
        });

        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->timestamp('cash_warning_sent_at')->nullable(); // évite de répéter l'avertissement
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('whatsapp_opt_in_at'));
        Schema::table('driver_profiles', fn (Blueprint $table) => $table->dropColumn('cash_warning_sent_at'));
    }
};
