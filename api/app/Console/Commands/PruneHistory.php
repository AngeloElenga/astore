<?php

namespace App\Console\Commands;

use App\Models\Delivery;
use App\Models\UserEvent;
use App\Services\PlatformSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PruneHistory extends Command
{
    protected $signature = 'astore:prune';

    protected $description = "Efface l'historique de navigation et les photos de preuve trop anciens";

    public function handle(PlatformSettings $settings): int
    {
        $rules = $settings->all()['history'];

        $events = UserEvent::where('created_at', '<', now()->subDays((int) $rules['retention_days']))->delete();

        $photos = 0;

        Delivery::whereNotNull('proof_photo_path')
            ->where('proof_uploaded_at', '<', now()->subDays((int) $rules['proof_photo_days']))
            ->each(function (Delivery $delivery) use (&$photos) {
                Storage::disk('local')->delete($delivery->proof_photo_path);
                $delivery->update(['proof_photo_path' => null]);
                $photos++;
            });

        $this->info("{$events} événement(s) et {$photos} photo(s) effacés.");

        return self::SUCCESS;
    }
}
