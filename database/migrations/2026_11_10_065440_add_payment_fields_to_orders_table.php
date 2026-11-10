<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_status')->default('unpaid')->after('status')->index();
            $table->string('payment_currency', 3)->nullable()->after('currency');
            $table->decimal('fx_rate', 14, 4)->nullable()->after('payment_currency');
            $table->decimal('commission_amount', 12, 2)->default(0)->after('service_fee');
            $table->decimal('charge_amount', 14, 2)->nullable()->after('total');
        });

        // Tes commandes de test existantes sont considérées comme payées
        DB::table('orders')->update(['payment_status' => 'paid']);
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['payment_status', 'payment_currency', 'fx_rate', 'commission_amount', 'charge_amount']);
        });
    }
};
