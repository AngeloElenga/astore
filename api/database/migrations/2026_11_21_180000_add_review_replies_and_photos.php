<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_reviews', function (Blueprint $table) {
            $table->json('photos')->nullable()->after('comment');                 // [{path, thumb}] : 3 au maximum
            $table->string('vendor_reply', 1000)->nullable()->after('photos');    // réponse publique de la boutique
            $table->timestamp('vendor_replied_at')->nullable()->after('vendor_reply');
        });
    }

    public function down(): void
    {
        Schema::table('product_reviews', function (Blueprint $table) {
            $table->dropColumn(['photos', 'vendor_reply', 'vendor_replied_at']);
        });
    }
};
