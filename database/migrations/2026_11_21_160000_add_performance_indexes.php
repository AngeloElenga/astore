<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Index pour les listes les plus consultées (admin, livreurs, rapprochement des paiements). */
return new class extends Migration
{
    private const INDEXES = [
        'orders'   => [['status', 'created_at'], ['driver_id', 'status']],
        'products' => [['vendor_id', 'is_active']],
        'payments' => [['status', 'created_at']],
        'payouts'  => [['status', 'updated_at'], ['user_id', 'created_at']],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $table => $sets) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            foreach ($sets as $columns) {
                $name = $table . '_' . implode('_', $columns) . '_perf';
                if (! Schema::hasIndex($table, $name)) {
                    Schema::table($table, fn (Blueprint $t) => $t->index($columns, $name));
                }
            }
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as $table => $sets) {
            foreach ($sets as $columns) {
                $name = $table . '_' . implode('_', $columns) . '_perf';
                if (Schema::hasTable($table) && Schema::hasIndex($table, $name)) {
                    Schema::table($table, fn (Blueprint $t) => $t->dropIndex($name));
                }
            }
        }
    }
};
