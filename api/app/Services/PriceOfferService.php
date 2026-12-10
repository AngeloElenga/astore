<?php

namespace App\Services;

use App\Models\PriceOffer;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PriceOfferService
{
    public function __construct(
        private PlatformSettings $settings,
        private Notifier $notifier,
    ) {}

    private function rules(): array
    {
        return $this->settings->all()['offers'];
    }

    private function fail(string $message): ValidationException
    {
        return ValidationException::withMessages(['price' => [$message]]);
    }

    public function create(
        User $client,
        Product $product,
        ?int $variantId,
        int $quantity,
        float $price,
        ?string $note,
    ): PriceOffer {
        $rules = $this->rules();

        // 1. Vérifications produit
        abort_unless(
            $product->negotiable
                && $product->is_active
                && ! $product->blocked_at
                && app(SubscriptionService::class)->allows((int) $product->vendor_id, 'price_offers'),
            422,
            'Le prix de ce produit n’est pas négociable.'
        );
        abort_if((int) $product->vendor_id === (int) $client->id, 422, 'C’est votre produit.');

        // 2. Variante
        $variant = null;
        if ($variantId) {
            $variant = ProductVariant::where('product_id', $product->id)
                ->where('is_active', true)
                ->findOrFail($variantId);
        }
        abort_if(
            ! $variant && $product->variants()->where('is_active', true)->exists(),
            422,
            'Choisissez d’abord une option (taille, couleur…).'
        );

        // 3. Prix et stock
        $list = (float) ($variant ? $variant->currentPrice() : $product->currentPrice());
        $stock = $variant ? $variant->stock : $product->stock;
        abort_if($quantity > $stock, 422, "Stock insuffisant (disponible : {$stock}).");

        if ($price >= $list) {
            throw $this->fail('Votre offre est égale ou supérieure au prix affiché : ajoutez simplement le produit au panier.');
        }

        $minPrice = $list * ((int) $rules['min_percent']) / 100;
        if ($price < $minPrice) {
            throw $this->fail(
                'Offre trop basse : proposez au moins '.$this->format($minPrice, $product->currency->value).' par article.'
            );
        }

        // 4. Une seule négociation ouverte par produit / variante
        $existing = PriceOffer::where('client_id', $client->id)
            ->where('product_id', $product->id)
            ->where('variant_id', $variant?->id)
            ->whereIn('status', PriceOffer::OPEN)
            ->exists();

        if ($existing) {
            throw $this->fail('Vous avez déjà une négociation en cours pour ce produit : voyez « Mes offres ».');
        }

        // 5. Limite globale d'offres ouvertes
        $openCount = PriceOffer::where('client_id', $client->id)
            ->whereIn('status', PriceOffer::OPEN)
            ->count();

        abort_if(
            $openCount >= (int) $rules['max_open'],
            422,
            'Vous avez trop de négociations en cours. Attendez les réponses des boutiques.'
        );

        // 6. Création
        $offer = PriceOffer::create([
            'product_id' => $product->id,
            'variant_id' => $variant?->id,
            'client_id' => $client->id,
            'vendor_id' => $product->vendor_id,
            'quantity' => $quantity,
            'currency' => $product->currency,
            'list_price' => $list,
            'client_price' => $price,
            'status' => 'pending',
            'client_note' => $note ? Str::limit($note, 300, '') : null,
            'respond_by' => now()->addHours((int) $rules['respond_hours']),
        ]);

        // 7. Auto-acceptation si le prix plancher est atteint
        if ($product->auto_accept_price !== null && $price >= (float) $product->auto_accept_price) {
            return $this->agree($offer, $price, auto: true);
        }

        // 8. Notification (best-effort : on ne bloque pas la création si elle échoue)
        try {
            $this->notifier->notify(
                $offer->vendor,
                'offer.new',
                'Nouvelle offre de prix',
                Str::before((string) $client->name, ' ')
                    ." propose {$this->format($price, $offer->currency->value)} au lieu de {$this->format($list, $offer->currency->value)}"
                    .' pour « '.Str::limit($product->name, 40)." » (× {$quantity}).",
                ['offerId' => $offer->id],
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return $offer;
    }

    public function vendorRespond(PriceOffer $offer, string $action, ?float $price, ?string $note): PriceOffer
    {
        return DB::transaction(function () use ($offer, $action, $price, $note) {
            $offer = PriceOffer::whereKey($offer->id)->lockForUpdate()->firstOrFail();
            abort_unless($offer->status === 'pending', 409, 'Ce n’est pas à la boutique de répondre (ou la négociation est terminée).');
            $this->assertNotLate($offer);

            if ($note) {
                $offer->vendor_note = Str::limit($note, 300, '');
            }

            return match ($action) {
                'accept' => $this->agree($offer, (float) $offer->client_price),
                'refuse' => $this->close($offer, 'refused', $offer->client, 'La boutique a refusé votre offre', 'Vous pouvez acheter au prix affiché ou faire une autre offre plus tard.'),
                'counter' => $this->counter($offer, $price),
                default => abort(422, 'Action invalide.'),
            };
        });
    }

    public function clientRespond(PriceOffer $offer, string $action, ?float $price): PriceOffer
    {
        return DB::transaction(function () use ($offer, $action, $price) {
            $offer = PriceOffer::whereKey($offer->id)->lockForUpdate()->firstOrFail();
            abort_unless($offer->status === 'countered', 409, 'Ce n’est pas à vous de répondre (ou la négociation est terminée).');
            $this->assertNotLate($offer);

            if ($action === 'accept') {
                return $this->agree($offer, (float) $offer->vendor_price);
            }
            if ($action === 'refuse') {
                return $this->close($offer, 'refused', $offer->vendor, 'Offre refusée par le client', 'Le client n’a pas accepté votre contre-proposition.');
            }

            $rules = $this->rules();
            abort_if(
                $offer->rounds >= (int) $rules['max_rounds'],
                422,
                'Nombre maximum d’allers-retours atteint : acceptez ou refusez le dernier prix.'
            );

            if ($price === null || $price <= (float) $offer->client_price || $price >= (float) $offer->vendor_price) {
                throw $this->fail('Proposez un prix entre votre dernière offre et celui de la boutique.');
            }

            $offer->update([
                'client_price' => $price,
                'status' => 'pending',
                'rounds' => $offer->rounds + 1,
                'respond_by' => now()->addHours((int) $rules['respond_hours']),
            ]);

            $this->notifier->notify(
                $offer->vendor,
                'offer.new',
                'Nouvelle proposition du client',
                "Il propose maintenant {$this->format($price, $offer->currency->value)} pour « ".Str::limit((string) $offer->product?->name, 40).' ».',
                ['offerId' => $offer->id],
            );

            return $offer;
        });
    }

    public function cancel(PriceOffer $offer): PriceOffer
    {
        abort_unless(
            in_array($offer->status, array_merge(PriceOffer::OPEN, ['accepted']), true) && ! $offer->isUsed(),
            409,
            'Cette négociation est déjà terminée.'
        );
        $offer->update(['status' => 'cancelled']);

        return $offer;
    }

    public function expire(): int
    {
        $n = 0;

        // 1. Propositions sans réponse
        $expired = PriceOffer::whereIn('status', PriceOffer::OPEN)
            ->where('respond_by', '<', now())
            ->get();

        foreach ($expired as $offer) {
            $wasStatus = $offer->status;
            $offer->update(['status' => 'expired']);
            $n++;

            // Notifier l'autre partie
            $notify = $wasStatus === 'pending' ? $offer->client : $offer->vendor;
            if ($notify) {
                try {
                    $this->notifier->notify(
                        $notify,
                        'offer.expired',
                        'Négociation expirée',
                        'La négociation pour « '.Str::limit((string) $offer->product?->name, 40).' » a expiré faute de réponse.',
                        ['offerId' => $offer->id],
                    );
                } catch (\Throwable $e) {
                    report($e);
                }
            }
        }

        // 2. Prix acceptés non utilisés dans le délai
        $lapsed = PriceOffer::where('status', 'accepted')
            ->where('valid_until', '<', now())
            ->get();

        foreach ($lapsed as $offer) {
            if (! $offer->isUsed()) {
                $offer->update(['status' => 'expired']);
                $n++;
            }
        }

        return $n;
    }

    private function counter(PriceOffer $offer, ?float $price): PriceOffer
    {
        $rules = $this->rules();
        abort_if(
            $offer->rounds >= (int) $rules['max_rounds'],
            422,
            'Nombre maximum d’allers-retours atteint : acceptez ou refusez.'
        );

        if ($price === null || $price <= (float) $offer->client_price || $price >= (float) $offer->list_price) {
            throw $this->fail('Votre prix doit être entre l’offre du client et le prix affiché.');
        }

        $offer->fill([
            'vendor_price' => $price,
            'status' => 'countered',
            'rounds' => $offer->rounds + 1,
            'respond_by' => now()->addHours((int) $rules['respond_hours']),
        ])->save();

        $this->notifier->notify(
            $offer->client,
            'offer.countered',
            'La boutique vous fait une contre-proposition',
            "{$this->format($price, $offer->currency->value)} par article pour « ".Str::limit((string) $offer->product?->name, 40).' ». Acceptez, refusez ou proposez un autre prix.',
            ['offerId' => $offer->id],
        );

        return $offer;
    }

    private function agree(PriceOffer $offer, float $price, bool $auto = false): PriceOffer
    {
        $hours = (int) $this->rules()['valid_hours'];
        $offer->fill([
            'agreed_price' => $price,
            'status' => 'accepted',
            'valid_until' => now()->addHours($hours),
        ])->save();

        $text = "Prix convenu : {$this->format($price, $offer->currency->value)} par article (× {$offer->quantity})"
            .' pour « '.Str::limit((string) $offer->product?->name, 40)." ». Commandez avant {$hours} h pour en profiter.";

        $this->notifier->notify($offer->client, 'offer.accepted', $auto ? 'Offre acceptée tout de suite 🎉' : 'Prix accepté 🎉', $text, ['offerId' => $offer->id]);
        $this->notifier->notify($offer->vendor, 'offer.accepted', 'Prix convenu avec un client', $text, ['offerId' => $offer->id]);

        return $offer;
    }

    private function close(PriceOffer $offer, string $status, ?User $notify, string $title, string $body): PriceOffer
    {
        $offer->fill(['status' => $status])->save();
        if ($notify) {
            $this->notifier->notify($notify, 'offer.'.$status, $title, $body, ['offerId' => $offer->id]);
        }

        return $offer;
    }

    private function assertNotLate(PriceOffer $offer): void
    {
        if ($offer->respond_by && $offer->respond_by->isPast()) {
            $offer->update(['status' => 'expired']);
            abort(409, 'Le délai de réponse est dépassé : la négociation est close.');
        }
    }

    public function format(float $amount, string $currency): string
    {
        return $currency === 'CDF'
            ? number_format($amount, 0, ',', ' ').' FC'
            : number_format($amount, 2, ',', ' ').' $';
    }

    public function toApi(PriceOffer $o, User $viewer): array
    {
        $product = $o->product;

        return [
            'id' => $o->id,
            'status' => $o->status === 'accepted' && $o->isUsed() ? 'used' : $o->status,
            'product' => $product ? [
                'id' => $product->id,
                'name' => $product->name,
                'image' => $product->images()->first()?->thumb_url,
                'stock' => $o->variant ? $o->variant->stock : $product->stock,
            ] : null,
            'variant' => $o->variant ? ['id' => $o->variant->id, 'label' => $o->variant->label()] : null,
            'vendor' => ['id' => $o->vendor_id, 'name' => $o->vendor?->vendorProfile?->business_name ?? 'Boutique'],
            'client' => (int) $viewer->id === (int) $o->vendor_id
                ? ['name' => Str::before((string) $o->client?->name, ' ')]
                : null,
            'quantity' => $o->quantity,
            'currency' => $o->currency->value,
            'listPrice' => (float) $o->list_price,
            'clientPrice' => (float) $o->client_price,
            'vendorPrice' => $o->vendor_price !== null ? (float) $o->vendor_price : null,
            'agreedPrice' => $o->agreed_price !== null ? (float) $o->agreed_price : null,
            'rounds' => $o->rounds,
            'maxRounds' => (int) $this->rules()['max_rounds'],
            'clientNote' => $o->client_note,
            'vendorNote' => $o->vendor_note,
            'respondBy' => $o->respond_by?->toIso8601String(),
            'validUntil' => $o->valid_until?->toIso8601String(),
            'createdAt' => $o->created_at->toIso8601String(),
        ];
    }
}
