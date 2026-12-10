<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Delivery;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorProfile;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;

class StatsService
{
    private const LOW_STOCK = 5;

    public function admin(?CarbonInterface $from, ?CarbonInterface $to, int $days = 14): array
    {
        // Utilisation du filtre ->settled() pour l'admin
        $all = fn () => Order::query()->settled();
        $orders = fn () => $this->scoped($all(), $from, $to);

        $usersByRole = User::query()->toBase()
            ->selectRaw('role, COUNT(*) as n')
            ->groupBy('role')
            ->pluck('n', 'role');

        return [
            'period' => $this->period($from, $to),
            'users' => [
                'clients' => (int) $usersByRole->get(UserRole::Client->value, 0),
                'vendors' => (int) $usersByRole->get(UserRole::Vendeur->value, 0),
                'drivers' => (int) $usersByRole->get(UserRole::Livreur->value, 0),
                'pendingValidation' => VendorProfile::where('is_validated', false)->count()
                                     + DriverProfile::where('is_validated', false)->count(),
            ],
            'orders' => $this->orderCounts($orders(), $all()),
            'activeDeliveries' => Delivery::active()->count(),
            'availableDrivers' => DriverProfile::where('is_validated', true)->where('is_available', true)->count(),
            'revenue' => $this->revenue($orders()), // Utilise la liste par défaut (admin)
            'daily' => $this->daily($days),
        ];
    }

    public function vendor(User $vendor, ?CarbonInterface $from, ?CarbonInterface $to): array
    {
        $all = fn () => Order::query()->where('vendor_id', $vendor->id)->settled();
        $orders = fn () => $this->scoped($all(), $from, $to);

        // --- Produits ---
        $products = Product::query()->where('vendor_id', $vendor->id)->toBase()
            ->selectRaw(
                'COUNT(*) as total, '
                .'COALESCE(SUM(is_active), 0) as active, '
                .'COALESCE(SUM(stock = 0), 0) as out_of_stock, '
                .'COALESCE(SUM(stock > 0 AND stock <= COALESCE(low_stock_alert, ?)), 0) as low_stock',
                [self::LOW_STOCK]
            )
            ->first();

        // --- Top produits : on agrège les lignes de commande ---
        // On part des commandes "settled" (livrées/payées) pour ne compter que le vrai chiffre d'affaires.
        $top = OrderItem::query()
            ->whereHas('order', function ($q) use ($vendor, $from, $to) {
                $q->where('vendor_id', $vendor->id)->settled();

                // Période appliquée directement, sans helper externe
                if ($from) {
                    $q->where('created_at', '>=', $from);
                }
                if ($to) {
                    $q->where('created_at', '<=', $to);
                }
            })
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->groupBy('order_items.product_id', 'products.name', 'products.currency')
            ->selectRaw('order_items.product_id as product_id')
            ->selectRaw('products.name as name')
            ->selectRaw('products.currency as currency')
            ->selectRaw('SUM(order_items.quantity) as total_sold')
            ->orderByDesc('total_sold')
            ->limit(5)
            ->get();

        return [
            'period' => $this->period($from, $to),
            'orders' => $this->orderCounts($orders(), $all()),
            'revenue' => $this->revenue($orders(), ['orders', 'sales', 'commissions', 'net']),
            'products' => [
                'total' => (int) ($products->total ?? 0),
                'active' => (int) ($products->active ?? 0),
                'outOfStock' => (int) ($products->out_of_stock ?? 0),
                'lowStock' => (int) ($products->low_stock ?? 0),
            ],

            // ⚠️ On garde les clés attendues par le front : product_id, name, currency, total_sold
            'topProducts' => $top->map(fn ($row) => [
                'productId' => (int) $row->product_id,
                'product_id' => (int) $row->product_id,   // ancien nom, gardé pour compatibilité
                'name' => $row->name,
                'currency' => $row->currency,
                'total_sold' => (string) $row->total_sold, // le front fait parseInt
            ])->values()->all(),
        ];
    }

    /**
     * Graphiques de ventes du vendeur : commandes LIVRÉES, une devise à la fois (jamais additionnées).
     * $days : 7, 30, 90 ou 365 (par mois au-delà de 90 jours). Comparaison avec la période précédente.
     */
    public function vendorSales(User $vendor, int $days, Currency $currency): array
    {
        $end = now()->endOfDay();
        $start = today()->subDays($days - 1);
        $prevStart = $start->copy()->subDays($days);
        $monthly = $days > 90;

        $delivered = fn ($from, $to) => Order::query()->toBase()
            ->where('vendor_id', $vendor->id)
            ->where('status', OrderStatus::Livree->value)
            ->where('currency', $currency->value)
            ->whereBetween('created_at', [$from, $to]);

        // Une ligne par jour (le regroupement par mois se fait ici, pareil sur MySQL et SQLite)
        $daily = $delivered($start, $end)
            ->selectRaw('DATE(created_at) as day, COUNT(*) as orders, SUM(subtotal) as sales, SUM(commission_amount) as commissions')
            ->groupBy('day')->get()->keyBy('day');

        $series = [];
        $cursor = $start->copy();
        while ($cursor <= $end) {
            $key = $monthly ? $cursor->format('Y-m') : $cursor->toDateString();
            $row = $daily->get($cursor->toDateString());
            $series[$key] ??= ['date' => $key, 'orders' => 0, 'sales' => 0.0, 'net' => 0.0];
            if ($row) {
                $series[$key]['orders'] += (int) $row->orders;
                $series[$key]['sales'] += (float) $row->sales;
                $series[$key]['net'] += (float) $row->sales - (float) $row->commissions;
            }
            $cursor->addDay();
        }

        $totals = function ($from, $to) use ($delivered) {
            $row = $delivered($from, $to)->selectRaw('COUNT(*) as orders, SUM(subtotal) as sales, SUM(commission_amount) as commissions, COUNT(DISTINCT client_id) as clients')->first();
            $orders = (int) ($row->orders ?? 0);
            $sales = (float) ($row->sales ?? 0);

            return [
                'orders' => $orders,
                'sales' => round($sales, 2),
                'net' => round($sales - (float) ($row->commissions ?? 0), 2),
                'average' => $orders ? round($sales / $orders, 2) : 0,
                'clients' => (int) ($row->clients ?? 0),
            ];
        };

        $items = fn () => OrderItem::query()->toBase()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.vendor_id', $vendor->id)
            ->where('orders.status', OrderStatus::Livree->value)
            ->where('orders.currency', $currency->value)
            ->whereBetween('orders.created_at', [$start, $end]);

        $topProducts = $items()
            ->selectRaw('order_items.product_id, MAX(order_items.product_name) as name, SUM(order_items.quantity) as quantity, SUM(order_items.total) as sales')
            ->groupBy('order_items.product_id')->orderByDesc('sales')->limit(10)->get()
            ->map(fn ($r) => ['productId' => (int) $r->product_id, 'name' => $r->name, 'quantity' => (int) $r->quantity, 'sales' => round((float) $r->sales, 2)])->all();

        $categories = $items()
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->join('categories', 'categories.id', '=', 'products.category_id')
            ->selectRaw('categories.id as id, MAX(categories.name) as name, SUM(order_items.total) as sales')
            ->groupBy('categories.id')->orderByDesc('sales')->limit(8)->get()
            ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name, 'sales' => round((float) $r->sales, 2)])->all();

        // Jours de la semaine les plus actifs (toutes commandes reçues, sauf annulées)
        $weekdays = array_fill(0, 7, 0);
        Order::query()->toBase()->where('vendor_id', $vendor->id)->where('status', '!=', OrderStatus::Annulee->value)
            ->whereBetween('created_at', [$start, $end])
            ->selectRaw('DATE(created_at) as day, COUNT(*) as n')->groupBy('day')->get()
            ->each(function ($r) use (&$weekdays) {
                $weekdays[Carbon::parse($r->day)->dayOfWeekIso - 1] += (int) $r->n;
            });

        // Clients fidèles : déjà venus avant la période ou plusieurs fois pendant
        $clients = $delivered($start, $end)->selectRaw('client_id, COUNT(*) as n')->groupBy('client_id')->get();
        $returning = $clients->filter(fn ($c) => $c->n > 1 || Order::where('vendor_id', $vendor->id)
            ->where('client_id', $c->client_id)->where('status', OrderStatus::Livree->value)->where('created_at', '<', $start)->exists())->count();

        return [
            'days' => $days,
            'currency' => $currency->value,
            'granularity' => $monthly ? 'month' : 'day',
            'series' => array_values(array_map(fn ($p) => ['date' => $p['date'], 'orders' => $p['orders'], 'sales' => round($p['sales'], 2), 'net' => round($p['net'], 2)], $series)),
            'totals' => $totals($start, $end),
            'previous' => $totals($prevStart, $start->copy()->subSecond()),
            'topProducts' => $topProducts,
            'categories' => $categories,
            'weekdays' => $weekdays,   // lundi → dimanche
            'returningClients' => $returning,
            'currencies' => Order::where('vendor_id', $vendor->id)->where('status', OrderStatus::Livree->value)->distinct()->pluck('currency')->map(fn ($c) => $c instanceof Currency ? $c->value : $c)->values(),
        ];
    }

    public function driver(User $driver, ?CarbonInterface $from, ?CarbonInterface $to): array
    {
        $orders = fn () => $this->scoped(Order::query()->where('driver_id', $driver->id), $from, $to);
        $delivered = fn () => $orders()->where('status', OrderStatus::Livree->value);

        return [
            'period' => $this->period($from, $to),
            'isAvailable' => (bool) $driver->driverProfile?->is_available,
            'activeDeliveries' => Delivery::where('driver_id', $driver->id)->active()->count(),
            'completedToday' => Delivery::where('driver_id', $driver->id)
                ->where('status', DeliveryStatus::Confirmee->value)
                ->where('completed_at', '>=', today())
                ->count(),
            'completed' => $delivered()->count(),
            'deliveredDistanceKm' => round((float) $delivered()->sum('distance_km'), 1),
            'revenue' => $this->revenue($orders(), ['orders', 'deliveryFees,', 'driverNet']),
        ];
    }

    private function scoped(Builder $query, ?CarbonInterface $from, ?CarbonInterface $to): Builder
    {
        return $query
            ->when($from, fn (Builder $q) => $q->where('created_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('created_at', '<=', $to));
    }

    private function period(?CarbonInterface $from, ?CarbonInterface $to): array
    {
        return ['from' => $from?->toDateString(), 'to' => $to?->toDateString()];
    }

    private function orderCounts(Builder $periodQuery, Builder $allQuery): array
    {
        $byStatus = $periodQuery->toBase()
            ->selectRaw('status, COUNT(*) as n')
            ->groupBy('status')
            ->pluck('n', 'status');

        $count = fn (OrderStatus $s) => (int) $byStatus->get($s->value, 0);

        return [
            'total' => (int) $byStatus->sum(),
            'today' => $allQuery->where('created_at', '>=', today())->count(),
            'pending' => $count(OrderStatus::EnAttente),
            'inProgress' => array_sum(array_map($count, OrderStatus::inProgress())),
            'completed' => $count(OrderStatus::Livree),
            'cancelled' => $count(OrderStatus::Annulee),
            'byStatus' => collect(OrderStatus::cases())
                ->mapWithKeys(fn (OrderStatus $s) => [$s->value => $count($s)])
                ->all(),
        ];
    }

    /**
     * Revenus des commandes LIVRÉES, séparés par devise (jamais additionnés).
     * La liste par défaut (admin) inclut désormais 'commissions'.
     */
    private function revenue(Builder $orders, array $keys = ['orders', 'sales', 'commissions', 'serviceFees', 'deliveryCommissions', 'deliveryFees', 'total']): array
    {
        $rows = $orders->toBase()
            ->where('status', OrderStatus::Livree->value)
            ->selectRaw(
                'currency, COUNT(*) as orders, SUM(subtotal) as sales, SUM(service_fee) as service_fees, '
                .'SUM(delivery_commission_amount) as delivery_commissions, SUM(delivery_fee) as delivery_fees, '
                .'SUM(total) as total, SUM(commission_amount) as commissions'
            )
            ->groupBy('currency')
            ->get()
            ->keyBy('currency');

        return collect(Currency::cases())->mapWithKeys(function (Currency $currency) use ($rows, $keys) {
            $row = $rows->get($currency->value);

            $sales = (float) ($row->sales ?? 0);
            $commissions = (float) ($row->commissions ?? 0);

            return [$currency->value => Arr::only([
                'orders' => (int) ($row->orders ?? 0),
                'sales' => $sales,
                'commissions' => $commissions,
                'net' => (float) ($sales - $commissions), // Calcul net vendeur
                'serviceFees' => (float) ($row->service_fees ?? 0),
                'deliveryFees' => (float) ($row->delivery_fees ?? 0),
                'total' => (float) ($row->total ?? 0),
                'deliveryCommissions' => (float) ($row->delivery_commissions ?? 0),
                'driverNet' => (float) (($row->delivery_fees ?? 0) - ($row->delivery_commissions ?? 0)),
            ], $keys)];
        })->all();
    }

    /**
     * Une ligne par jour : commandes passées, livrées, annulées, et par devise le volume payé par les clients
     * et les revenus AStore (commissions + frais de service + part livraison) des commandes livrées ce jour-là.
     */
    private function daily(int $days = 14): array
    {
        $start = today()->subDays($days - 1);

        $placed = Order::query()->toBase()
            ->where('created_at', '>=', $start)
            ->selectRaw('DATE(created_at) as day, COUNT(*) as orders, '
                ."SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as delivered, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as cancelled",
                [OrderStatus::Livree->value, OrderStatus::Annulee->value])
            ->groupBy('day')
            ->get()->keyBy('day');

        $money = Order::query()->toBase()
            ->where('created_at', '>=', $start)
            ->where('status', OrderStatus::Livree->value)
            ->selectRaw('DATE(created_at) as day, currency, SUM(total) as volume, '
                .'SUM(COALESCE(commission_amount, 0) + COALESCE(service_fee, 0) + COALESCE(delivery_commission_amount, 0)) as revenue')
            ->groupBy('day', 'currency')
            ->get()->groupBy('day');

        return collect(range(0, $days - 1))->map(function (int $i) use ($start, $placed, $money) {
            $date = $start->copy()->addDays($i)->toDateString();
            $row = $placed->get($date);
            $cash = collect($money->get($date, []))->keyBy('currency');

            return [
                'date' => $date,
                'orders' => (int) ($row->orders ?? 0),
                'delivered' => (int) ($row->delivered ?? 0),
                'cancelled' => (int) ($row->cancelled ?? 0),
                'volume' => collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => round((float) ($cash->get($c->value)->volume ?? 0), 2)])->all(),
                'revenue' => collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => round((float) ($cash->get($c->value)->revenue ?? 0), 2)])->all(),
            ];
        })->all();
    }

    /** Les 5 produits les plus vendus (commandes livrées). */
    private function topProducts(User $vendor, ?CarbonInterface $from, ?CarbonInterface $to): array
    {
        return OrderItem::query()->toBase()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.vendor_id', $vendor->id)
            ->where('orders.status', OrderStatus::Livree->value)
            ->when($from, fn ($q) => $q->where('orders.created_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('orders.created_at', '<=', $to))
            ->selectRaw('order_items.product_id, MAX(order_items.product_name) as name, orders.currency, SUM(order_items.quantity) as total_sold')
            ->groupBy('order_items.product_id', 'orders.currency')
            ->orderByDesc('total_sold')
            ->limit(5)
            ->get()
            // Noms attendus par le tableau de bord (productId : clé unique de chaque ligne)
            ->map(fn ($row) => [
                'productId' => (int) $row->product_id,
                'name' => $row->name,
                'currency' => $row->currency,
                'quantity' => (int) $row->total_sold,
                'total_sold' => (string) $row->total_sold,
            ])
            ->all();
    }

    public function client(User $client): array
    {
        $orders = fn () => Order::query()->where('client_id', $client->id)->settled();

        // Dépenses réelles : commandes livrées, dans la devise payée, remboursements déduits
        $spent = $orders()->toBase()
            ->where('status', OrderStatus::Livree->value)
            ->selectRaw('COALESCE(payment_currency, currency) as paid_in, SUM(COALESCE(charge_amount, total) - refunded_amount) as amount')
            ->groupBy('paid_in')
            ->pluck('amount', 'paid_in');

        return [
            'ordersCount' => $orders()->count(),
            'inProgress' => $orders()->whereNotIn('status', [OrderStatus::Livree->value, OrderStatus::Annulee->value])->count(),
            'favoritesCount' => $client->favorites()->purchasable()->count(),
            'spent' => collect(Currency::cases())
                ->mapWithKeys(fn (Currency $c) => [$c->value => round((float) $spent->get($c->value, 0), 2)])
                ->all(),
        ];
    }
}
