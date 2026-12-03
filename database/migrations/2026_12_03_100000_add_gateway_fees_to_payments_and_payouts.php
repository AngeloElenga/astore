<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Frais de passerelle pris en charge par AStore.
     *
     * Le client paie le prix affiché et le vendeur touche sa part entière :
     * les frais du fournisseur de paiement sortent de la poche d'AStore. Sans
     * ces colonnes, ils n'existent nulle part et le revenu de la plateforme
     * paraît plus élevé qu'il ne l'est.
     *
     * `fee_source` dit d'où vient le chiffre : `provider` quand le fournisseur
     * l'a renvoyé, `estimated` quand il a été calculé depuis les taux de
     * configuration. Un rapport qui mélange les deux sans le dire induit en
     * erreur, d'où cette colonne.
     */
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->decimal('fee_amount', 14, 2)->nullable()->after('amount');
            $table->string('fee_source', 12)->nullable()->after('fee_amount');
            $table->decimal('net_amount', 14, 2)->nullable()->after('fee_source');
        });

        Schema::table('payouts', function (Blueprint $table) {
            $table->decimal('fee_amount', 14, 2)->nullable()->after('amount');
            $table->string('fee_source', 12)->nullable()->after('fee_amount');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['fee_amount', 'fee_source', 'net_amount']);
        });

        Schema::table('payouts', function (Blueprint $table) {
            $table->dropColumn(['fee_amount', 'fee_source']);
        });
    }
};
