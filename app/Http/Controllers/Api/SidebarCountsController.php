<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Enums\PayoutStatus;
use App\Http\Controllers\Controller;
use App\Models\Claim;
use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\Payout;
use App\Models\PriceOffer;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\TeamAlert;
use App\Models\User;
use App\Models\VendorProfile;
use App\Models\VendorStaff;
use App\Services\PlatformSettings;
use Illuminate\Http\Request;

/**
 * Pastilles du menu latéral : le nombre de choses qui attendent une action, page par page.
 * Un compteur n'est calculé que si la personne a accès à la page (permissions de l'équipe admin,
 * rôle de l'employé de boutique) : on ne révèle rien de plus que ce que la page montrerait.
 */
class SidebarCountsController extends Controller
{
    public function __construct(private PlatformSettings $settings) {}

    public function vendor(Request $request)
    {
        $vendor = $request->user();
        /** @var VendorStaff|null $staff employé travaillant au nom de la boutique */
        $staff = $request->attributes->get('staff');
        $can = fn (string $area) => ! $staff || $staff->can($area);
        $features = $this->settings->all()['features'] ?? [];

        $counts = [];

        if ($can('orders')) {
            // À accepter ou à préparer (jamais une commande non payée)
            $counts['orders'] = Order::query()->where('vendor_id', $vendor->id)->settled()
                ->whereIn('status', [OrderStatus::EnAttente->value, OrderStatus::Acceptee->value, OrderStatus::EnPreparation->value])
                ->count();
            if (! empty($features['price_offers'])) {
                $counts['offers'] = PriceOffer::query()->where('vendor_id', $vendor->id)->where('status', 'pending')->count();
            }
        }

        if ($can('catalog')) {
            // Stock faible ou épuisé, au seuil choisi pour chaque produit (0 = pas d'alerte)
            $counts['products'] = Product::query()->where('vendor_id', $vendor->id)->where('is_active', true)
                ->where(fn ($q) => $q
                    ->where(fn ($w) => $w->whereNull('low_stock_alert')->where('stock', '<=', Product::DEFAULT_LOW_STOCK))
                    ->orWhere(fn ($w) => $w->where('low_stock_alert', '>', 0)->whereColumn('stock', '<=', 'low_stock_alert')))
                ->count();
        }

        if ($can('shop')) {
            // Réclamations sur lesquelles la boutique n'a pas encore donné sa version
            $counts['claims'] = Claim::query()->where('vendor_id', $vendor->id)->where('status', Claim::OPEN)
                ->whereNull('vendor_responded_at')->count();
            if (! empty($features['review_replies'])) {
                $counts['reviews'] = ProductReview::query()->whereNull('vendor_reply')
                    ->where('created_at', '>=', now()->subDays(30))
                    ->whereHas('product', fn ($q) => $q->where('vendor_id', $vendor->id))
                    ->count();
            }
        }

        return response()->json(['counts' => $counts]);
    }

    public function admin(Request $request)
    {
        $admin = $request->user();
        $can = fn (string ...$permissions) => collect($permissions)->contains(fn ($p) => $admin->adminCan($p));
        $features = $this->settings->all()['features'] ?? [];

        $counts = [];

        if ($can('users.manage')) {
            // Même règle que la page Validations
            $counts['validations'] = User::query()->where(fn ($w) => $w
                ->whereHas('vendorProfile', fn ($p) => $p->where('is_validated', false))
                ->orWhereHas('driverProfile', fn ($p) => $p->where('is_validated', false)))
                ->count();
        }

        if ($can('users.view', 'users.manage')) {
            $counts['users'] = User::query()->where('created_at', '>=', now()->subDay())->count();   // inscrits depuis 24 h
            if (! empty($features['vendor_kyb'])) {
                $counts['verifications'] = VendorProfile::query()->where('verification_status', 'pending')->count();
            }
        }

        if ($can('orders.view', 'orders.manage')) {
            // En attente d'une boutique, ou prêtes sans livreur
            $counts['orders'] = Order::query()->settled()
                ->whereIn('status', [OrderStatus::EnAttente->value, OrderStatus::Prete->value])
                ->count();
        }

        if ($can('orders.manage') && ! empty($features['team_alerts'])) {
            $counts['alerts'] = TeamAlert::query()->where('status', 'open')->count();   // pas encore prises en charge
        }

        if ($can('claims.manage')) {
            $counts['claims'] = Claim::query()->where('status', Claim::OPEN)->count();
        }

        if ($can('messages.manage')) {
            $counts['messages'] = ContactMessage::query()->where('status', 'new')->count();
        }

        if ($can('finance.view', 'finance.manage')) {
            // Les retraits partent seuls : l'équipe n'intervient que pour relancer un retrait échoué
            $counts['finances'] = Payout::query()->where('status', PayoutStatus::Failed->value)
                ->where('created_at', '>=', now()->subDays(30))->count();
        }

        if ($can('catalog.manage', 'reviews.manage')) {
            $counts['catalog'] = Product::query()->whereNotNull('ai_flag')->count();   // fiches signalées par l'IA, à examiner
        }

        return response()->json(['counts' => $counts]);
    }
}
