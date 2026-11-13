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
            $table->string('traffic_level', 6)->nullable();          // green | yellow | red
            $table->string('eta_source', 10)->nullable();            // estimate | google
            $table->timestamp('traffic_alert_sent_at')->nullable();
        });

        Schema::table('deliveries', function (Blueprint $table) {
            $table->timestamp('eta_updated_at')->nullable();
            $table->decimal('last_eta_latitude', 10, 7)->nullable();
            $table->decimal('last_eta_longitude', 10, 7)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn(['traffic_level', 'eta_source', 'traffic_alert_sent_at']));
        Schema::table('deliveries', fn (Blueprint $table) => $table->dropColumn(['eta_updated_at', 'last_eta_latitude', 'last_eta_longitude']));
    }
};
