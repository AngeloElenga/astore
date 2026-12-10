<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('ai_checked_at')->nullable();
            $table->string('ai_flag', 30)->nullable()->index();   // catégorie du problème repéré par l'IA (null : rien)
            $table->string('ai_reason', 300)->nullable();
            $table->decimal('ai_confidence', 3, 2)->nullable();
            $table->text('search_keywords')->nullable();          // mots-clés proposés par l'IA, cherchables
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['ai_checked_at', 'ai_flag', 'ai_reason', 'ai_confidence', 'search_keywords']);
        });
    }
};
