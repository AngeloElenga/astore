<?php

namespace App\Services;

use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;

class DeliveryService
{
    private const MAX_ACTIVE_DELIVERIES = 3;

    public function __construct(
        private OrderWorkflow $workflow,
        private PlatformSettings $settings,
        private DistanceCalculator $distance,
        private SettlementService $settlement,
        private LedgerService $ledger,
        private Notifier $notifier,
        private RoutingService $routing,
    ) {}

    /** Commandes prêtes, sans livreur, dans le rayon du livreur (les plus proches d'abord). */
    public function availableOrders(User $driver): Collection
    {
        $profile = $driver->driverProfile;

        abort_if(
            $profile->current_latitude === null || $profile->current_longitude === null,
            409,
            'Activez votre position (passez en mode disponible) pour voir les commandes proches.'
        );

        $delivery = $this->settings->all()['delivery'];

        $driverRules = $this->settings->all()['driver'];
        $trusted     = $this->isTrusted($driver, $driverRules);

        return Order::query()
            ->where('status', OrderStatus::Prete->value)
            ->whereNull('driver_id')
            ->whereNotNull('pickup_latitude')
            ->with(['items', 'vendor.vendorProfile'])
            ->latest()
            ->limit(100)
            ->get()
            ->each(fn (Order $order) => $order->setAttribute('pickup_distance_km', round(
                $this->distance->km(
                    $profile->current_latitude, $profile->current_longitude,
                    $order->pickup_latitude, $order->pickup_longitude
                ) * $delivery['road_factor'],
                2
            )))
            ->filter(fn (Order $order) => $order->pickup_distance_km <= $delivery['driver_radius_km'])
            ->sortBy('pickup_distance_km')
            // Plutôt que de cacher une commande inaccessible, on dit pourquoi elle l'est
            ->each(fn (Order $order) => $order->setAttribute('locked_reason', $this->lockedReason($driver, $order, $trusted, $driverRules)))
            ->values();
    }

    /** Le livreur accepte une commande. */
    public function claim(User $driver, Order $order): Delivery
    {
        return DB::transaction(function () use ($driver, $order) {
            // Verrou : un seul livreur peut gagner la course
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            Gate::forUser($driver)->authorize('claim', $order);

            abort_unless(
                $driver->driverProfile->is_available,
                409,
                'Passez en mode disponible pour accepter une commande.'
            );

            if ($order->status !== OrderStatus::Prete || $order->driver_id !== null) {
                abort(409, "Cette commande n'est plus disponible.");
            }

            $active = Delivery::where('driver_id', $driver->id)->active()->count();

            abort_if(
                $active >= self::MAX_ACTIVE_DELIVERIES,
                409,
                'Vous avez déjà ' . self::MAX_ACTIVE_DELIVERIES . ' livraisons en cours.'
            );

            if ($order->payment_status === OrderPaymentStatus::CashDue) {
                $cap      = (int) round(((float) $this->settings->all()['cash']['driver_max_holding'][$order->currency->value]) * 100);
                $owed     = $this->ledger->balance(LedgerAccount::DriverCash, $driver->id, $order->currency);
                $incoming = (int) round(((float) $order->charge_amount - (float) $order->delivery_fee) * 100);

                abort_if(
                    $owed + $incoming > $cap,
                    409,
                    "Vous détenez déjà trop d'espèces non reversées. Reversez-les avant d'accepter cette commande."
                );
            }

            $driverRules = $this->settings->all()['driver'];

            if ($this->isHighValue($order, $driverRules) && ! $this->isTrusted($driver, $driverRules)) {
                abort(409, 'Cette commande de grande valeur est réservée aux livreurs confirmés.');
            }

            $order->update(['driver_id' => $driver->id]);

            $delivery = Delivery::create([
                'order_id'    => $order->id,
                'driver_id'   => $driver->id,
                'status'      => DeliveryStatus::Acceptee,
                'accepted_at' => now(),
            ]);

            $this->notifier->driverAssigned($order, $driver);
            \App\Support\Realtime::send(new \App\Events\OrderTaken($order->id));

            return $delivery;
        });
    }

    /** Le livreur a récupéré le colis chez le vendeur. */
    public function pickup(User $driver, Delivery $delivery, string $code): Delivery
    {
        return DB::transaction(function () use ($driver, $delivery, $code) {
            $delivery = $this->lockDelivery($delivery, [DeliveryStatus::Acceptee]);

            // Chaîne de responsabilité : le vendeur ne remet le colis qu'en donnant ce code au livreur
            if (! hash_equals((string) $delivery->order->pickup_code, $code)) {
                throw ValidationException::withMessages([
                    'code' => ['Code de remise incorrect : demandez-le au vendeur.'],
                ]);
            }

            $order = $this->workflow->transition($delivery->order, OrderStatus::EnLivraison, $driver, 'startDelivery');

            $route = $this->routing->estimate(
                $order->pickup_latitude, $order->pickup_longitude,
                $order->delivery_latitude, $order->delivery_longitude,
            );

            $order->update([
                'estimated_delivery_at' => now()->addMinutes($route->minutes),
                'traffic_level'         => $route->level,
                'eta_source'            => $route->source,
            ]);

            $delivery->update([
                'status'             => DeliveryStatus::EnCours,
                'started_at'         => now(),
                'eta_updated_at'     => now(),
                'last_eta_latitude'  => $order->pickup_latitude,
                'last_eta_longitude' => $order->pickup_longitude,
            ]);

            // Le client est prévenu une fois l'heure d'arrivée connue
            $this->notifier->driverOnTheWay($order, $driver);

            if ($route->level === 'red') {
                $this->notifier->trafficDelay($order, $route->minutes);
            }

            return $delivery;
        });
    }

    /** Le livreur est arrivé chez le client. */
    public function arrived(Delivery $delivery): Delivery
    {
        return DB::transaction(function () use ($delivery) {
            $delivery = $this->lockDelivery($delivery, [DeliveryStatus::EnCours]);

            $delivery->update(['status' => DeliveryStatus::Arrivee, 'arrived_at' => now()]);

            $this->notifier->driverArrived($delivery->order);

            return $delivery;
        });
    }

    /** Le livreur confirme la remise, avec le code donné par le client. */
    public function confirm(User $driver, Delivery $delivery, string $code, ?float $lat = null, ?float $lng = null): Delivery
    {
        return DB::transaction(function () use ($driver, $delivery, $code, $lat, $lng) {
            $delivery = $this->lockDelivery($delivery, [DeliveryStatus::EnCours, DeliveryStatus::Arrivee]);

            if ($this->settings->all()['delivery']['proof_photo_required'] && ! $delivery->proof_photo_path) {
                throw ValidationException::withMessages(['photo' => ['Prenez une photo de la remise avant de confirmer.']]);
            }
            $order = $delivery->order;

            // Anti-fraude : le livreur doit être chez le client. Trop loin (ou sans position) : photo obligatoire, et l'équipe est prévenue
            $flagged = false;
            $meters  = null;
            if (($this->settings->all()['features']['handover_geofence'] ?? false) && $order->delivery_latitude !== null) {
                $radius = (int) $this->settings->all()['delivery']['handover_radius_m'];
                if ($lat !== null && $lng !== null) {
                    $meters = (int) round($this->distance->km($lat, $lng, $order->delivery_latitude, $order->delivery_longitude) * 1000);
                }
                if ($meters === null || $meters > $radius) {
                    if (! $delivery->proof_photo_path) {
                        throw ValidationException::withMessages(['code' => [$meters === null
                            ? 'Activez votre position, ou prenez une photo de la remise, pour terminer.'
                            : "Vous êtes à {$meters} m de l'adresse du client : rapprochez-vous, ou prenez une photo de la remise."]]);
                    }
                    $flagged = true;
                }
            }

            if (! hash_equals((string) $order->delivery_code, $code)) {
                throw ValidationException::withMessages([
                    'code' => ['Code de livraison incorrect.'],
                ]);
            }

            $this->workflow->transition($order, OrderStatus::Livree, $driver, 'completeDelivery');
            $this->settlement->settle($order);   // répartit l'argent entre vendeur, livreur et plateforme

            $delivery->update([
                'status'              => DeliveryStatus::Confirmee,
                'completed_at'        => now(),
                'handover_distance_m' => $meters,
                'handover_flagged'    => $flagged,
            ]);

            if ($flagged) {
                foreach (User::adminsWho('orders.manage') as $admin) {
                    $this->notifier->notify($admin, 'delivery.flagged', "Remise à vérifier : {$order->order_number}",
                        "{$driver->name} a terminé la livraison " . ($meters === null ? 'sans position' : "à {$meters} m de l'adresse") . ' (photo de remise fournie).',
                        ['orderId' => $order->id]);
                }
            }

            return $delivery;
        });
    }

    /** Le livreur se désiste avant d'avoir récupéré le colis : la commande retourne dans la liste. */
    public function release(Delivery $delivery, bool $byAdmin = false): void
    {
        DB::transaction(function () use ($delivery, $byAdmin) {
            $delivery = $this->lockDelivery($delivery, [DeliveryStatus::Acceptee]);

            Order::whereKey($delivery->order_id)->update(['driver_id' => null]);

            $driver = $delivery->driver;
            $delivery->delete();

            $order = Order::find($delivery->order_id);
            if ($order && $driver) {
                $this->notifier->driverReleased($order, $driver, $byAdmin);
            }

            // La commande réapparaît chez les livreurs, et le suivi du client se met à jour
            if ($order) {
                \App\Support\Realtime::send(new \App\Events\OrderUpdated($order));
                \App\Support\Realtime::send(new \App\Events\OrderReadyForDrivers($order));
            }
        });
    }

    /** Verrouille la livraison et vérifie qu'elle est bien dans un des statuts attendus. */
    private function lockDelivery(Delivery $delivery, array $expected): Delivery
    {
        $locked = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();

        if (! in_array($locked->status, $expected, true)) {
            abort(409, "Action impossible : la livraison est « {$locked->status->value} ».");
        }

        return $locked;
    }

    /** Pourquoi ce livreur ne peut pas prendre cette commande (null : il peut). */
    private function lockedReason(User $driver, Order $order, bool $trusted, array $rules): ?string
    {
        if (! $trusted && $this->isHighValue($order, $rules)) {
            $done = $this->confirmedCount($driver);
            return "Grosse commande : réservée aux livreurs confirmés ({$done}/{$rules['trusted_after']} livraisons réussies).";
        }

        if ($order->payment_status === OrderPaymentStatus::CashDue) {
            $cap      = (int) round(((float) $this->settings->all()['cash']['driver_max_holding'][$order->currency->value]) * 100);
            $owed     = $this->ledger->balance(LedgerAccount::DriverCash, $driver->id, $order->currency);
            $incoming = (int) round(((float) $order->charge_amount - (float) $order->delivery_fee) * 100);

            if ($owed + $incoming > $cap) {
                return "Paiement en espèces : vous dépasseriez votre plafond d'espèces. Reversez d'abord ce que vous détenez.";
            }
        }

        return null;
    }

    public function confirmedCount(User $driver): int
    {
        return Delivery::where('driver_id', $driver->id)->where('status', DeliveryStatus::Confirmee->value)->count();
    }

    private function isTrusted(User $driver, array $rules): bool
    {
        return Delivery::where('driver_id', $driver->id)
            ->where('status', DeliveryStatus::Confirmee->value)
            ->count() >= (int) $rules['trusted_after'];
    }

    private function isHighValue(Order $order, array $rules): bool
    {
        $currency = $order->payment_currency ?? $order->currency;

        return (float) ($order->charge_amount ?? $order->total) >= (float) $rules['high_value'][$currency->value];
    }

    /** Recalcule l'heure d'arrivée pendant le trajet, sans appeler le service trop souvent. */
    public function refreshEtas(User $driver, float $lat, float $lng): void
    {
        $rules = $this->settings->all()['routing'];

        Delivery::with('order')
            ->where('driver_id', $driver->id)
            ->where('status', DeliveryStatus::EnCours->value)
            ->get()
            ->each(function (Delivery $delivery) use ($lat, $lng, $rules) {
                $stale = $delivery->eta_updated_at === null
                || $delivery->eta_updated_at->lte(now()->subMinutes((int) $rules['recompute_minutes']));

                $moved = $delivery->last_eta_latitude === null
                || $this->distance->km($delivery->last_eta_latitude, $delivery->last_eta_longitude, $lat, $lng) * 1000
                    >= (int) $rules['recompute_min_meters'];

                if (! $stale || ! $moved) {
                    return;
                }

                $order = $delivery->order;
                $route = $this->routing->estimate($lat, $lng, $order->delivery_latitude, $order->delivery_longitude);

                $order->update([
                    'estimated_delivery_at' => now()->addMinutes($route->minutes),
                    'traffic_level'         => $route->level,
                    'eta_source'            => $route->source,
                ]);

                $delivery->update([
                    'eta_updated_at'     => now(),
                    'last_eta_latitude'  => $lat,
                    'last_eta_longitude' => $lng,
                ]);

                if ($route->level === 'red') {
                    $this->notifier->trafficDelay($order, $route->minutes);
                }
            });
    }
}