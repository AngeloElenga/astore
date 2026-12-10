<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->string('slogan', 120)->nullable()->after('business_description');
            $table->string('logo_path')->nullable();
            $table->json('banners')->nullable();          // chemins des images qui défilent
            $table->json('opening_hours')->nullable();    // {"1": {"open": "08:00", "close": "18:00"}, "7": null}
            $table->string('whatsapp', 20)->nullable();
            $table->json('socials')->nullable();          // {"facebook": "...", "instagram": "...", "tiktok": "..."}
            $table->boolean('is_temporarily_closed')->default(false);
            $table->string('closed_message', 200)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->dropColumn(['slogan', 'logo_path', 'banners', 'opening_hours', 'whatsapp', 'socials', 'is_temporarily_closed', 'closed_message']);
        });
    }
};
