<?php

use App\Models\Address;
use App\Support\Communes;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Communes : sur les adresses et les commandes (départ et arrivée).
 * Boutiques : communes où elles livrent (vide = toute la ville).
 * Livreurs : communes où ils travaillent et créneaux horaires (vide = partout, tout le temps).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addresses', fn (Blueprint $t) => $t->string('commune', 40)->nullable()->after('district'));
        Schema::table('orders', function (Blueprint $t) {
            $t->string('delivery_commune', 40)->nullable()->after('delivery_district')->index();
            $t->string('pickup_commune', 40)->nullable()->after('delivery_commune')->index();
        });
        Schema::table('vendor_profiles', function (Blueprint $t) {
            $t->string('commune', 40)->nullable()->after('district');
            $t->json('delivery_communes')->nullable()->after('commune');
        });
        Schema::table('driver_profiles', function (Blueprint $t) {
            $t->json('zones')->nullable()->after('license_plate');       // ["Limete", "Matete"]
            $t->json('schedule')->nullable()->after('zones');            // {"1": [["08:00","13:00"]], "6": [...]} (1 = lundi)
        });

        // Communes devinées pour les adresses et boutiques existantes
        foreach (Address::query()->cursor() as $a) {
            $c = Communes::guess($a->district, $a->street);
            if ($c) {
                DB::table('addresses')->where('id', $a->id)->update(['commune' => $c]);
            }
        }
        foreach (DB::table('vendor_profiles')->get(['id', 'district', 'street']) as $v) {
            $c = Communes::guess($v->district, $v->street);
            if ($c) {
                DB::table('vendor_profiles')->where('id', $v->id)->update(['commune' => $c]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('driver_profiles', fn (Blueprint $t) => $t->dropColumn(['zones', 'schedule']));
        Schema::table('vendor_profiles', fn (Blueprint $t) => $t->dropColumn(['commune', 'delivery_communes']));
        Schema::table('orders', fn (Blueprint $t) => $t->dropColumn(['delivery_commune', 'pickup_commune']));
        Schema::table('addresses', fn (Blueprint $t) => $t->dropColumn('commune'));
    }
};
