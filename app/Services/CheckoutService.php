<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Models\Address;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    public function __construct(
        private PlatformSettings $settings,
        private DistanceCalculator $distance,
    ) {}

    /**
     * Transforme un panier en commandes (une par vendeur + devise).
     *
     * @param  array<int, array{product_id:int, quantity:int}>  $items
     * @return Collection<int, Order>
     */
    public function place(User $client, Address $address, array $items, ?string $notes = null): Collection
    {
        if ($address->latitude === null || $address->longitude === null) {
            throw ValidationException::withMessages([
                'address_id' => ['Cette adresse n\'a pas de position GPS. Placez-la sur la carte pour calculer la livraison.'],
            ]);
        }

        $settings = $this->settings->all();

        return DB::transaction(function () use ($client, $address, $items, $notes, $settings) {
            $quantities = collect($items)->pluck('quantity', 'product_id');

            $products = Product::query()
                ->purchasable()
                ->with('vendor.vendorProfile')
                ->whereIn('id', $quantities->keys()->all())
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $this->assertAvailable($quantities, $products);

            // [vendor_id => distance routière estimée en km]
            $distances = $this->distancesByVendor($products, $address, $settings['delivery']);

            $checkoutId = (string) Str::uuid();

            return $products
                ->groupBy(fn (Product $p) => $p->vendor_id . '|' . $p->currency->value)
                ->map(fn (Collection $group) => $this->createOrder(
                    $client, $address, $group, $quantities, $distances, $settings, $checkoutId, $notes
                ))
                ->values();
        });
    }

    private function assertAvailable(Collection $quantities, Collection $products): void
    {
        $errors = [];

        foreach ($quantities as $productId => $quantity) {
            $product = $products->get($productId);

            if (! $product) {
                $errors[] = "Le produit n°{$productId} n'est plus disponible.";
            } elseif ($product->stock < $quantity) {
                $errors[] = "Stock insuffisant pour « {$product->name} » (disponible : {$product->stock}).";
            }
        }

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }
    }

    /** Calcule la distance boutique → adresse pour chaque vendeur concerné. */
    private function distancesByVendor(Collection $products, Address $address, array $delivery): array
    {
        $errors = [];
        $distances = [];

        foreach ($products->pluck('vendor')->unique('id') as $vendor) {
            $profile = $vendor->vendorProfile;

            if (! $profile) {
                $errors[] = "La boutique « {$vendor->name} » n'a pas encore renseigné sa localisation.";
                continue;
            }

            $km = round(
                $this->distance->km($profile->latitude, $profile->longitude, $address->latitude, $address->longitude)
                    * $delivery['road_factor'],
                2
            );

            if ($km > $delivery['max_distance_km']) {
                $errors[] = "La boutique « {$profile->business_name} » est trop éloignée de cette adresse ({$km} km, maximum {$delivery['max_distance_km']} km).";
                continue;
            }

            $distances[$vendor->id] = $km;
        }

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }

        return $distances;
    }

    private function createOrder(
        User $client,
        Address $address,
        Collection $group,
        Collection $quantities,
        array $distances,
        array $settings,
        string $checkoutId,
        ?string $notes
    ): Order {
        $first    = $group->first();
        $currency = $first->currency;
        $km       = $distances[$first->vendor_id];
        $profile  = $first->vendor->vendorProfile;

        // Tous les calculs se font en centimes (entiers) pour éviter les erreurs d'arrondi
        $subtotal = $group->sum(fn (Product $p) => $this->cents($p->price) * $quantities[$p->id]);
        $delivery = $this->deliveryFeeCents($currency, $km, $settings['delivery']);
        $service  = (int) round($subtotal * $settings['service_fee_percent'] / 100);

        $order = Order::create([
            'order_number'         => $this->generateOrderNumber(),
            'checkout_id'          => $checkoutId,
            'client_id'            => $client->id,
            'vendor_id'            => $first->vendor_id,
            'status'               => OrderStatus::EnAttente,
            'currency'             => $currency,
            'subtotal'             => $this->money($subtotal),
            'delivery_fee'         => $this->money($delivery),
            'service_fee'          => $this->money($service),
            'total'                => $this->money($subtotal + $delivery + $service),
            'delivery_street'      => $address->street,
            'delivery_district'    => $address->district,
            'delivery_city'        => $address->city,
            'delivery_postal_code' => $address->postal_code,
            'delivery_country'     => $address->country,
            'delivery_latitude'    => $address->latitude,
            'delivery_longitude'   => $address->longitude,
            'distance_km'          => $km,
            'pickup_latitude'      => $profile->latitude,
            'pickup_longitude'     => $profile->longitude,
            'notes'                => $notes,
            'delivery_code' => str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT),
        ]);

        $order->statusHistory()->create([
            'status'  => OrderStatus::EnAttente,
            'user_id' => $client->id,
        ]);

        foreach ($group as $product) {
            $quantity = $quantities[$product->id];

            $order->items()->create([
                'product_id'   => $product->id,
                'product_name' => $product->name,
                'unit_price'   => $product->price,
                'quantity'     => $quantity,
                'total'        => $this->money($this->cents($product->price) * $quantity),
            ]);

            $product->decrement('stock', $quantity);
        }

        return $order->load(['items', 'vendor:id,name']);
    }

    /** Frais de livraison = base + (prix au km × distance), dans la devise de la commande. */
    private function deliveryFeeCents(Currency $currency, float $km, array $delivery): int
    {
        $fee = $delivery['base_fee'][$currency->value]
             + $delivery['per_km_fee'][$currency->value] * $km;

        $cents = $this->cents($fee);

        // Le franc congolais n'a pas de centimes utiles : arrondi à 100 FC
        return $currency === Currency::Cdf
            ? (int) (round($cents / 10000) * 10000)
            : $cents;
    }

    private function generateOrderNumber(): string
    {
        do {
            $number = 'CMD-' . now()->format('ymd') . '-' . strtoupper(Str::random(5));
        } while (Order::where('order_number', $number)->exists());

        return $number;
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    private function money(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}