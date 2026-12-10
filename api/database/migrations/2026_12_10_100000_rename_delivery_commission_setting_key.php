<?php

use App\Models\Setting;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Suit le renommage de `delivery_commision_percent` en
     * `delivery_commission_percent` (la faute d'orthographe est corrigée).
     *
     * Renommer la clé dans config/astore.php ne suffit pas : PlatformSettings
     * fusionne la configuration avec les réglages enregistrés en base
     * (array_replace_recursive). Une valeur modifiée depuis l'administration
     * resterait donc sous l'ancienne clé, que plus personne ne lit, et la
     * commission reviendrait en silence au défaut de la configuration.
     *
     * Sans plantage, sans message : exactement le genre de panne qu'on met
     * des mois à voir.
     */
    private const OLD = 'delivery_commision_percent';

    private const NEW = 'delivery_commission_percent';

    public function up(): void
    {
        $this->move(self::OLD, self::NEW);
    }

    public function down(): void
    {
        $this->move(self::NEW, self::OLD);
    }

    private function move(string $from, string $to): void
    {
        $setting = Setting::where('key', 'fees')->first();

        if (! $setting) {
            return;
        }

        $fees = (array) $setting->value;

        if (! array_key_exists($from, $fees)) {
            return;
        }

        $fees[$to] = $fees[$from];
        unset($fees[$from]);

        $setting->update(['value' => $fees]);
    }
};
