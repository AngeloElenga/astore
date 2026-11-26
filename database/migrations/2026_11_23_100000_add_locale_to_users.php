<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Langue des notifications, SMS et e-mails : fr, ln (lingala) ou sw (swahili)
            $table->string('locale', 5)->default('fr')->after('phone');
        });

        Schema::table('whatsapp_messages', function (Blueprint $table) {
            $table->string('language', 8)->default('fr')->after('template_name');
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_messages', fn (Blueprint $table) => $table->dropColumn('language'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('locale'));
    }
};
