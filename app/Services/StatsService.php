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
        // Utilisation du filtre ->settled() pour l'admin
        $all    = fn () => Order::query()->settled();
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
            'revenue'          => $this->revenue($orders()), // Utilise la liste par défaut (admin)
            'daily'            => $this->daily(),
        ];
    }

    public function vendor(User $vendor, ?CarbonInterface $from, ?CarbonInterface $to): array
    {
        // Utilisation du filtre ->settled() pour le vendeur
        $all    = fn () => Order::query()->where('vendor_id', $vendor->id)->settled();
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
            // Liste des clés spécifiques demandées pour le vendeur
            'revenue'     => $this->revenue($orders(), ['orders', 'sales', 'commissions', 'net']),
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
            'revenue'             => $this->revenue($orders(), ['orders', 'deliveryFees,', 'driverNet']),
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
                . 'SUM(delivery_commission_amount) as delivery_commissions, SUM(delivery_fee) as delivery_fees, '
                . 'SUM(total) as total, SUM(commission_amount) as commissions'
            )
            ->groupBy('currency')
            ->get()
            ->keyBy('currency');

        return collect(Currency::cases())->mapWithKeys(function (Currency $currency) use ($rows, $keys) {
            $row = $rows->get($currency->value);

            $sales       = (float) ($row->sales ?? 0);
            $commissions = (float) ($row->commissions ?? 0);

            return [$currency->value => Arr::only([
                'orders'       => (int) ($row->orders ?? 0),
                'sales'        => $sales,
                'commissions'  => $commissions,
                'net'          => (float) ($sales - $commissions), // Calcul net vendeur
                'serviceFees'  => (float) ($row->service_fees ?? 0),
                'deliveryFees' => (float) ($row->delivery_fees ?? 0),
                'total'        => (float) ($row->total ?? 0),
                'deliveryCommissions' => (float) ($row->delivery_commissions ?? 0),
                'driverNet'           => (float) (($row->delivery_fees ?? 0) - ($row->delivery_commissions ?? 0)),
            ], $keys)];
        })->all();
    }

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
            ->selectRaw('order_items.product_id, MAX(order_items.product_name) as name, orders.currency, SUM(order_items.quantity) as total_sold')
            ->groupBy('order_items.product_id', 'orders.currency')
            ->orderByDesc('total_sold')
            ->limit(5)
            ->get()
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
            'ordersCount'    => $orders()->count(),
            'inProgress'     => $orders()->whereNotIn('status', [OrderStatus::Livree->value, OrderStatus::Annulee->value])->count(),
            'favoritesCount' => $client->favorites()->purchasable()->count(),
            'spent'          => collect(Currency::cases())
                ->mapWithKeys(fn (Currency $c) => [$c->value => round((float) $spent->get($c->value, 0), 2)])
                ->all(),
        ];
    }
}
