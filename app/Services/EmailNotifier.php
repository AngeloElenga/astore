<?php

namespace App\Services;

use App\Mail\NoticeMail;
use App\Mail\OrderReceiptMail;
use App\Mail\VendorSalesReportMail;
use App\Models\LegalDocument;
use App\Models\Order;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class EmailNotifier
{
    /** Reçu de commande, avec le PDF en pièce jointe. */
    public function receipt(Order $order): void
    {
        $order->loadMissing(['items', 'client', 'vendor.vendorProfile', 'checkout']);

        $this->send($order->client, fn () => new OrderReceiptMail($order));
    }

    /** Copie des documents acceptés (conditions, confidentialité), avec version et date. */
    public function legalRecord(User $user): void
    {
        $documents = LegalDocument::query()
            ->join('legal_acceptances', 'legal_acceptances.legal_document_id', '=', 'legal_documents.id')
            ->where('legal_acceptances.user_id', $user->id)
            ->orderBy('legal_documents.type')
            ->get(['legal_documents.type', 'legal_documents.version', 'legal_acceptances.created_at as accepted_at']);

        if ($documents->isEmpty()) {
            return;
        }

        $labels = ['terms' => "Conditions d'utilisation", 'privacy' => 'Politique de confidentialité'];

        $lines = $documents->map(fn ($d) => ($labels[$d->type] ?? $d->type)
            ." : version {$d->version}, acceptée le ".Carbon::parse($d->accepted_at)->format('d/m/Y à H:i'))->all();

        $this->send($user, fn () => new NoticeMail(
            'Vos acceptations sur AStore',
            'Confirmation de vos acceptations',
            array_merge(['Voici les documents que vous avez acceptés sur AStore :'], $lines, ['Conservez ce message pour vos dossiers.']),
        ));
    }

    public function passwordChanged(User $user): void
    {
        $this->send($user, fn () => new NoticeMail(
            'Votre mot de passe AStore a été modifié',
            'Mot de passe modifié',
            [
                'Le mot de passe de votre compte AStore vient d\'être modifié, le '.now()->format('d/m/Y à H:i').'.',
                "Si ce n'est pas vous, réinitialisez-le tout de suite depuis « Mot de passe oublié » et contactez le support.",
            ],
        ));
    }

    public function salesReport(User $vendor, array $stats, CarbonInterface $from, CarbonInterface $to): void
    {
        $this->send($vendor, fn () => new VendorSalesReportMail($vendor, $stats, $from->format('d/m/Y'), $to->format('d/m/Y')));
    }

    /** Uniquement vers une adresse vérifiée, après validation de l'enregistrement, sans jamais bloquer l'action. */
    private function send(?User $user, \Closure $build): void
    {
        if (! $user || $user->email_verified_at === null || $user->anonymized_at !== null) {
            return;
        }

        DB::afterCommit(function () use ($user, $build) {
            try {
                $mail = $build();
                if (property_exists($mail, 'lang')) {
                    $mail->lang = $user->messageLocale();   // dans la langue du destinataire
                }
                Mail::to($user->email)->send($mail);
            } catch (\Throwable $e) {
                report($e);
            }
        });
    }
}
