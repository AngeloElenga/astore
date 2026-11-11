<?php

namespace App\Console\Commands;

use App\Services\WhatsAppService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('whatsapp:send')]
#[Description('Command description')]
class SendWhatsAppMessages extends Command
{
    /**
     * Execute the console command.
     */
    protected $signature = 'whatsapp:send';

    protected $description = 'Envoie ou relance les messages WhatsApp en attente';

    public function handle(WhatsAppService $whatsapp): int
    {
        $this->info($whatsapp->processPending() . ' message(s) traité(s).');

        return self::SUCCESS;
    }
}
