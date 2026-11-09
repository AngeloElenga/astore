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
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;

class StatsService
{
    private const LOW_STOCK = 5;

    public function admin(?CarbonInterface $from, ?CarbonInterface $to): array
    {
        $all    = fn () => Order::query();
        $orders = fn () => $this->scoped($all(), $from, $to);

        $usersByRole = User::query()->toBase()
            ->selectRaw('role, COUNT(*) as n')
            ->groupBy('role')
            ->pluck('n', 'role');

        return [
            'period' => $this->period($from, $to),
            'users'  => [
                'clients'           => (int) $usersByRole->get(UserRole::Client->value, 0),
                'vendors'           => (int) $usersByRole->get(UserRole::Vendeur->value, 0),
                'drivers'           => (int) $usersByRole->get(UserRole::Livreur->value, 0),
                'pendingValidation' => VendorProfile::where('is_validated', false)->count()
                                     + DriverProfile::where('is_validated', false)->count(),
            ],
            'orders'           => $this->orderCounts($orders(), $all()),
            'activeDeliveries' => Delivery::active()->count(),
            'availableDrivers' => DriverProfile::where('is_validated', true)->where('is_available', true)->count(),
            'revenue'          => $this->revenue($orders()),
            'daily'            => $this->daily(),
        ];
    }

    public function vendor(User $vendor, ?CarbonInterface $from, ?CarbonInterface $to): array
    {
        $all    = fn () => Order::query()->where('vendor_id', $vendor->id);
        $orders = fn () => $this->scoped($all(), $from, $to);

        $products = Product::query()->where('vendor_id', $vendor->id)->toBase()
            ->selectRaw(
                'COUNT(*) as total, SUM(is_active) as active, SUM(stock = 0) as out_of_stock, '
                . 'SUM(stock > 0 AND stock <= ?) as low_stock',
                [self::LOW_STOCK]
            )
            ->first();

        return [
            'period'      => $this->period($from, $to),
            'orders'      => $this->orderCounts($orders(), $all()),
            'revenue'     => $this->revenue($orders(), ['orders', 'sales']),
            'products'    => [
                'total'      => (int) ($products->total ?? 0),
                'active'     => (int) ($products->active ?? 0),
                'outOfStock' => (int) ($products->out_of_stock ?? 0),
                'lowStock'   => (int) ($products->low_stock ?? 0),
            ],
            'topProducts' => $this->topProducts($vendor, $from, $to),
        ];
    }

    public function driver(User $driver, ?CarbonInterface $from, ?CarbonInterface $to): array
    {
        $orders    = fn () => $this->scoped(Order::query()->where('driver_id', $driver->id), $from, $to);
        $delivered = fn () => $orders()->where('status', OrderStatus::Livree->value);

        return [
            'period'           => $this->period($from, $to),
            'isAvailable'      => (bool) $driver->driverProfile?->is_available,
            'activeDeliveries' => Delivery::where('driver_id', $driver->id)->active()->count(),
            'completedToday'   => Delivery::where('driver_id', $driver->id)
                ->where('status', DeliveryStatus::Confirmee->value)
                ->where('completed_at', '>=', today())
                ->count(),
            'completed'           => $delivered()->count(),
            'deliveredDistanceKm' => round((float) $delivered()->sum('distance_km'), 1),
            // Frais de livraison des commandes livrées (la règle de paiement du livreur viendra avec le paiement)
            'revenue' => $this->revenue($orders(), ['orders', 'deliveryFees']),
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

    /** $periodQuery : commandes de la période. $allQuery : toutes les commandes (pour « aujourd'hui »). */
    private function orderCounts(Builder $periodQuery, Builder $allQuery): array
    {
        $byStatus = $periodQuery->toBase()
            ->selectRaw('status, COUNT(*) as n')
            ->groupBy('status')
            ->pluck('n', 'status');

        $count = fn (OrderStatus $s) => (int) $byStatus->get($s->value, 0);

        return [
            'total'      => (int) $byStatus->sum(),
            'today'      => $allQuery->where('created_at', '>=', today())->count(),
            'pending'    => $count(OrderStatus::EnAttente),
            'inProgress' => array_sum(array_map($count, OrderStatus::inProgress())),
            'completed'  => $count(OrderStatus::Livree),
            'cancelled'  => $count(OrderStatus::Annulee),
            'byStatus'   => collect(OrderStatus::cases())
                ->mapWithKeys(fn (OrderStatus $s) => [$s->value => $count($s)])
                ->all(),
        ];
    }

    /** Revenus des commandes LIVRÉES, séparés par devise (jamais additionnés). */
    private function revenue(Builder $orders, array $keys = ['orders', 'sales', 'serviceFees', 'deliveryFees', 'total']): array
    {
        $rows = $orders->toBase()
            ->where('status', OrderStatus::Livree->value)
            ->selectRaw(
                'currency, COUNT(*) as orders, SUM(subtotal) as sales, SUM(service_fee) as service_fees, '
                . 'SUM(delivery_fee) as delivery_fees, SUM(total) as total'
            )
            ->groupBy('currency')
            ->get()
            ->keyBy('currency');

        return collect(Currency::cases())->mapWithKeys(function (Currency $currency) use ($rows, $keys) {
            $row = $rows->get($currency->value);

            return [$currency->value => Arr::only([
                'orders'       => (int) ($row->orders ?? 0),
                'sales'        => (float) ($row->sales ?? 0),
                'serviceFees'  => (float) ($row->service_fees ?? 0),
                'deliveryFees' => (float) ($row->delivery_fees ?? 0),
                'total'        => (float) ($row->total ?? 0),
            ], $keys)];
        })->all();
    }

    /** Nombre de commandes créées par jour, sur les 14 derniers jours. */
    private function daily(int $days = 14): array
    {
        $start = today()->subDays($days - 1);

        $rows = Order::query()->toBase()
            ->where('created_at', '>=', $start)
            ->selectRaw('DATE(created_at) as day, COUNT(*) as orders')
            ->groupBy('day')
            ->pluck('orders', 'day');

        return collect(range(0, $days - 1))->map(function (int $i) use ($start, $rows) {
            $date = $start->copy()->addDays($i)->toDateString();

            return ['date' => $date, 'orders' => (int) $rows->get($date, 0)];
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
            ->selectRaw(
                'order_items.product_id, MAX(order_items.product_name) as name, orders.currency, '
                . 'SUM(order_items.quantity) as quantity, SUM(order_items.total) as revenue'
            )
            ->groupBy('order_items.product_id', 'orders.currency')
            ->orderByDesc('quantity')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'productId' => (int) $row->product_id,
                'name'      => $row->name,
                'currency'  => $row->currency,
                'quantity'  => (int) $row->quantity,
                'revenue'   => (float) $row->revenue,
            ])
            ->all();
    }
}