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
        Schema::table('orders', function (Blueprint $table) {
            $table->string('pickup_code', 4)->nullable();
        });

        Schema::table('driver_profiles', function (Blueprint $table) {
            // Identité et Garant (Vos champs)
            $table->string('id_document_type', 30)->nullable();
            $table->string('id_document_number', 50)->nullable();
            $table->string('id_document_photo')->nullable(); // Photo de la carte d'électeur/passeport
            $table->string('guarantor_name', 100)->nullable();
            $table->string('guarantor_phone', 20)->nullable();

            // Logistique & Paiement
            $table->string('mobile_money_number', 20)->nullable();
            $table->string('mobile_money_provider', 20)->nullable(); // mpesa, orange, airtel, afrimoney
        });
    }

    public function down(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('pickup_code'));
        Schema::table('driver_profiles', fn (Blueprint $table) => $table->dropColumn([
            'id_document_type', 'id_document_number', 'id_document_photo', 'guarantor_name', 'guarantor_phone',
            'mobile_money_number', 'mobile_money_provider',
        ]));
    }
};
