<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Alertes à l'équipe : SOS d'un livreur, urgence sur une commande, menace, litige… */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('team_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 10);
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 12);                         // sos | accident | theft | threat | dispute | other
            $table->string('message', 500)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamp('position_at')->nullable();
            $table->string('status', 12)->default('open')->index();   // open | acknowledged | resolved
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('acknowledged_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->string('resolution_note', 500)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('team_alerts');
    }
};
