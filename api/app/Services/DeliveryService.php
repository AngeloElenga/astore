<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\DeliveryStatus;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Events\OrderReadyForDrivers;
use App\Events\OrderTaken;
use App\Events\OrderUpdated;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\User;
use App\Support\Cities;
use App\Support\Realtime;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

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
        $trusted = $this->isTrusted($driver, $driverRules);
        $multiCity = Cities::multi($this->settings->all());
        $groups = [];
        // Niveaux : les meilleurs livreurs voient les nouvelles courses en premier
        $delay = app(DriverLevelService::class)->prioritySeconds($driver->id);
        $surge = app(SurgeService::class);

        return Order::query()
            ->where('status', OrderStatus::Prete->value)
            ->where('fulfillment', FulfillmentService::DRIVER)   // retrait ou livraison par la boutique : pas de livreur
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
            // Zones choisies par le livreur (départ ou arrivée dans une de ses communes)
            ->filter(fn (Order $order) => ! $this->zonesOn() || $profile->worksFor($order->pickup_commune, $order->delivery_commune))
            // Plusieurs villes ouvertes : seulement les courses de sa ville
            ->filter(fn (Order $order) => ! $multiCity || Cities::of($order->pickup_city) === $profile->workCity())
            ->sortBy('pickup_distance_km')
            // Livraison groupée : une seule ligne pour tout le groupe, proposée quand toutes les boutiques sont prêtes
            ->filter(function (Order $order) use (&$groups) {
                if (! $order->delivery_group) {
                    return true;
                }
                if (isset($groups[$order->delivery_group])) {
                    return false;
                }
                $batch = $order->readyForPickupGroup();
                if ($batch === null) {
                    return false;
                }
                $groups[$order->delivery_group] = true;
                $batch->load('vendor.vendorProfile:id,user_id,business_name,street,district,city');
                $order->setRelation('groupOrders', $batch);

                return true;
            })
            ->filter(fn (Order $order) => $delay === 0 || $order->ready_at === null || $order->ready_at->lte(now()->subSeconds($delay)))
            // Plutôt que de cacher une commande inaccessible, on dit pourquoi elle l'est
            ->each(fn (Order $order) => $order->setAttribute('locked_reason', $this->lockedReason($driver, $order, $trusted, $driverRules)))
            // Bonus heures de pointe / pluie, affiché avant d'accepter
            ->each(fn (Order $order) => $surge->enabled() && $order->setAttribute('bonus_quote', $surge->quote($order)))
            ->values();
    }

    private function zonesOn(): bool
    {
        return (bool) ($this->settings->all()['features']['work_zones'] ?? true);
    }

    /** Le livreur accepte une commande (en livraison groupée : toutes les commandes prêtes du groupe). */
    public function claim(User $driver, Order $order): Delivery
    {
        return DB::transaction(function () use ($driver, $order) {
            // Verrou : un seul livreur peut gagner la course (toujours dans le même ordre, pour éviter les blocages)
            $ids = $order->delivery_group
                ? Order::where('delivery_group', $order->delivery_group)->orderBy('id')->pluck('id')->all()
                : [$order->id];
            $locked = Order::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $order = $locked->get($order->id) ?? abort(404);

            Gate::forUser($driver)->authorize('claim', $order);

            abort_if(
                Cities::multi($this->settings->all()) && Cities::of($order->pickup_city) !== $driver->driverProfile->workCity(),
                409,
                'Cette course est dans une autre ville ('.Cities::of($order->pickup_city).').'
            );

            abort_unless(
                $driver->driverProfile->is_available,
                409,
                'Passez en mode disponible pour accepter une commande.'
            );

            if ($order->status !== OrderStatus::Prete || $order->driver_id !== null || $order->fulfillment !== FulfillmentService::DRIVER) {
                abort(409, "Cette commande n'est plus disponible.");
            }
            abort_unless(app(FulfillmentService::class)->canCarry($driver->driverProfile, (string) $order->size_class), 409,
                'Ce colis est trop volumineux pour votre véhicule.');

            $batch = $order->readyForPickupGroup();
            abort_if($batch === null, 409, 'Cette livraison groupée attend encore une boutique : réessayez dans quelques minutes.');
            $batch = $batch->map(fn (Order $o) => $locked->get($o->id))->filter()->values();

            // Une course groupée compte comme une seule sortie
            $active = Delivery::where('driver_id', $driver->id)->active()->count();
            $max = max(self::MAX_ACTIVE_DELIVERIES, $batch->count());

            abort_if(
                $active + $batch->count() > $max,
                409,
                $batch->count() > 1
                    ? 'Terminez vos livraisons en cours avant de prendre cette course groupée.'
                    : 'Vous avez déjà '.self::MAX_ACTIVE_DELIVERIES.' livraisons en cours.'
            );

            $cashOrders = $batch->filter(fn (Order $o) => $o->payment_status === OrderPaymentStatus::CashDue);
            foreach ($cashOrders->groupBy(fn (Order $o) => $o->currency->value) as $currency => $orders) {
                $currency = Currency::from($currency);
                $cap = (int) round(((float) $this->settings->all()['cash']['driver_max_holding'][$currency->value]) * 100);
                $owed = $this->ledger->balance(LedgerAccount::DriverCash, $driver->id, $currency);
                $incoming = (int) $orders->sum(fn (Order $o) => (int) round(((float) $o->charge_amount - (float) $o->delivery_fee) * 100));

                abort_if(
                    $owed + $incoming > $cap,
                    409,
                    "Vous détenez déjà trop d'espèces non reversées. Reversez-les avant d'accepter cette commande."
                );
            }

            $driverRules = $this->settings->all()['driver'];

            if ($batch->contains(fn (Order $o) => $this->isHighValue($o, $driverRules)) && ! $this->isTrusted($driver, $driverRules)) {
                abort(409, 'Cette commande de grande valeur est réservée aux livreurs confirmés.');
            }

            // Bonus fixé maintenant (une seule fois par course, même groupée)
            app(SurgeService::class)->applyOnClaim($order);

            $deliveries = [];
            foreach ($batch as $o) {
                $o->update(['driver_id' => $driver->id]);

                $deliveries[$o->id] = Delivery::create([
                    'order_id' => $o->id,
                    'driver_id' => $driver->id,
                    'status' => DeliveryStatus::Acceptee,
                    'accepted_at' => now(),
                ]);
            }

            if ($batch->count() > 1) {
                $this->notifier->groupAssigned($batch, $driver);
            } else {
                $this->notifier->driverAssigned($order, $driver);
            }
            foreach ($batch as $o) {
                Realtime::send(new OrderTaken($o->id));
            }

            return $deliveries[$order->id];
        });
    }

    /**
     * Livraison groupée qui attend une boutique trop lente : passé le délai, les commandes déjà prêtes
     * partent ensemble (la boutique en retard aura son propre livreur).
     */
    public function releaseWaitingGroups(): int
    {
        $wait = (int) ($this->settings->all()['delivery']['group_wait_minutes'] ?? 45);
        $done = 0;

        Order::query()
            ->whereNotNull('delivery_group')
            ->whereNull('group_released_at')
            ->whereNull('driver_id')
            ->where('status', OrderStatus::Prete->value)
            ->whereHas('statusHistory', fn ($q) => $q->where('status', OrderStatus::Prete->value)->where('created_at', '<=', now()->subMinutes($wait)))
            ->get()
            ->unique('delivery_group')
            ->each(function (Order $order) use (&$done) {
                Order::where('delivery_group', $order->delivery_group)->update(['group_released_at' => now()]);
                $order->refresh();
                if ($order->readyForPickupGroup() !== null) {
                    $this->notifier->groupReleased($order);
                    Realtime::send(new OrderReadyForDrivers($order));
                    $done++;
                }
            });

        return $done;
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
                'traffic_level' => $route->level,
                'eta_source' => $route->source,
            ]);

            $delivery->update([
                'status' => DeliveryStatus::EnCours,
                'started_at' => now(),
                'eta_updated_at' => now(),
                'last_eta_latitude' => $order->pickup_latitude,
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
            $meters = null;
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
                'status' => DeliveryStatus::Confirmee,
                'completed_at' => now(),
                'handover_distance_m' => $meters,
                'handover_flagged' => $flagged,
            ]);

            // Niveau du livreur : recalculé une fois la livraison comptée comme réussie
            try {
                app(DriverLevelService::class)->refresh($driver);
            } catch (\Throwable $e) {
                report($e);
            }

            if ($flagged) {
                foreach (User::adminsWho('orders.manage') as $admin) {
                    $this->notifier->notify($admin, 'delivery.flagged', "Remise à vérifier : {$order->order_number}",
                        "{$driver->name} a terminé la livraison ".($meters === null ? 'sans position' : "à {$meters} m de l'adresse").' (photo de remise fournie).',
                        ['orderId' => $order->id]);
                }
            }

            return $delivery;
        });
    }

    /** Le livreur se désiste avant d'avoir récupéré le colis : la commande retourne dans la liste. */
    public function release(Delivery $delivery, bool $byAdmin = false): void
    {
        // Livraison groupée : le livreur rend toute la course (les colis pas encore récupérés)
        $order = $delivery->order;
        if ($order?->delivery_group) {
            $siblings = Delivery::where('driver_id', $delivery->driver_id)
                ->where('id', '!=', $delivery->id)
                ->where('status', DeliveryStatus::Acceptee->value)
                ->whereHas('order', fn ($q) => $q->where('delivery_group', $order->delivery_group))
                ->get();
            foreach ($siblings as $sibling) {
                $this->releaseOne($sibling, $byAdmin);
            }
        }

        $this->releaseOne($delivery, $byAdmin);
    }

    private function releaseOne(Delivery $delivery, bool $byAdmin): void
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
                Realtime::send(new OrderUpdated($order));
                Realtime::send(new OrderReadyForDrivers($order));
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
        // Colis volumineux : seulement avec un véhicule adapté
        $fulfillment = app(FulfillmentService::class);
        if (! $fulfillment->canCarry($driver->driverProfile, (string) $order->size_class)) {
            return 'Colis '.mb_strtolower(FulfillmentService::SIZES[$order->size_class] ?? 'volumineux').' : réservé aux livreurs en '.$fulfillment->vehiclesLabel((string) $order->size_class).'.';
        }

        if (! $trusted && $this->isHighValue($order, $rules)) {
            $done = $this->confirmedCount($driver);

            return "Grosse commande : réservée aux livreurs confirmés ({$done}/{$rules['trusted_after']} livraisons réussies).";
        }

        if ($order->payment_status === OrderPaymentStatus::CashDue) {
            $cap = (int) round(((float) $this->settings->all()['cash']['driver_max_holding'][$order->currency->value]) * 100);
            $owed = $this->ledger->balance(LedgerAccount::DriverCash, $driver->id, $order->currency);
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
                    'traffic_level' => $route->level,
                    'eta_source' => $route->source,
                ]);

                $delivery->update([
                    'eta_updated_at' => now(),
                    'last_eta_latitude' => $lat,
                    'last_eta_longitude' => $lng,
                ]);

                if ($route->level === 'red') {
                    $this->notifier->trafficDelay($order, $route->minutes);
                }
            });
    }
}
