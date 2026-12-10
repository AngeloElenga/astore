<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('promo_codes', function (Blueprint $table) {
            // La boutique (ou AStore) accepte que le code soit affiché à tous dans la fenêtre « Bons plans »
            $table->boolean('advertised')->default(false)->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('promo_codes', fn (Blueprint $t) => $t->dropColumn('advertised'));
    }
};
