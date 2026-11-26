<?php

namespace App\Services;

use App\Models\LegalAcceptance;
use App\Models\LegalDocument;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class LegalService
{
    public const TYPES = ['terms', 'privacy'];

    public function __construct(private EmailNotifier $emails) {}

    /** Dernière version publiée de chaque document. */
    public function current(): Collection
    {
        return LegalDocument::query()
            ->whereIn('id', LegalDocument::query()->selectRaw('MAX(id)')->groupBy('type'))
            ->get()
            ->keyBy('type');
    }

    /** Les documents dont l'utilisateur n'a pas accepté la dernière version. */
    public function pending(User $user): array
    {
        $current = $this->current();

        if ($current->isEmpty()) {
            return [];
        }

        $accepted = LegalAcceptance::where('user_id', $user->id)
            ->whereIn('legal_document_id', $current->pluck('id'))
            ->pluck('legal_document_id')
            ->all();

        return $current->reject(fn (LegalDocument $d) => in_array($d->id, $accepted))->keys()->values()->all();
    }

    public function acceptAll(User $user, ?string $ip): void
    {
        $new = false;

        foreach ($this->current() as $document) {
            $acceptance = LegalAcceptance::firstOrCreate(
                ['user_id' => $user->id, 'legal_document_id' => $document->id],
                ['ip' => $ip],
            );
            $new = $new || $acceptance->wasRecentlyCreated;
        }

        if ($new) {
            $this->emails->legalRecord($user);
        }
    }

    public function publish(User $admin, string $type, string $content): LegalDocument
    {
        return DB::transaction(function () use ($admin, $type, $content) {
            $version = (int) LegalDocument::where('type', $type)->lockForUpdate()->max('version') + 1;

            return LegalDocument::create([
                'type' => $type, 'version' => $version, 'content' => $content, 'published_by' => $admin->id,
            ]);
        });
    }
}
