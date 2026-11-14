<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderStatus;
use App\Enums\PayoutStatus;
use App\Enums\UserRole;
use App\Models\Delivery;
use App\Models\DeviceToken;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PasswordResetCode;
use App\Models\Payout;
use App\Models\PhoneVerificationCode;
use App\Models\ProductReview;
use App\Models\Rating;
use App\Models\SocialAccount;
use App\Models\User;
use App\Models\UserEvent;
use App\Models\UserNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AccountService
{
    private const FINAL = [OrderStatus::Livree, OrderStatus::Annulee];

    public function __construct(private LedgerService $ledger) {}

    public function export(User $user): array
    {
        $final = array_map(fn ($s) => $s->value, self::FINAL);

        return [
            'exportedAt'    => now()->toIso8601String(),
            'profile'       => $user->only(['id', 'name', 'email', 'phone', 'role', 'created_at']),
            'addresses'     => $user->addresses()->get()->toArray(),
            'orders'        => Order::with('items')->where('client_id', $user->id)->get()->makeHidden(['pickup_code'])->toArray(),
            'sales'         => $user->role === UserRole::Vendeur
                ? Order::with('items')->where('vendor_id', $user->id)->get()->makeHidden(['delivery_code'])->toArray()
                : [],
            'deliveries'    => Delivery::where('driver_id', $user->id)->get()->toArray(),
            'ratingsGiven'  => Rating::where('rater_id', $user->id)->get(['order_id', 'ratee_role', 'score', 'comment', 'created_at'])->toArray(),
            'productReviews'=> ProductReview::where('user_id', $user->id)->get(['product_id', 'score', 'comment', 'created_at'])->toArray(),
            'vendorProfile' => $user->vendorProfile?->toArray(),
            'driverProfile' => $user->driverProfile?->toArray(),
            'wallet'        => LedgerEntry::where('user_id', $user->id)->get(['account', 'currency', 'amount', 'kind', 'order_id', 'created_at'])->toArray(),
            'payouts'       => Payout::where('user_id', $user->id)->get(['type', 'status', 'currency', 'amount', 'operator', 'created_at'])->toArray(),
            'notifications' => UserNotification::where('user_id', $user->id)->latest('id')->limit(500)->get(['type', 'title', 'body', 'created_at'])->toArray(),
            'openOrders'    => Order::where('client_id', $user->id)->whereNotIn('status', $final)->count(),
            'preferredCategories' => $user->preferredCategories()->pluck('name')->all(),
            'browsingHistory'     => UserEvent::where('user_id', $user->id)->latest('id')->limit(1000)
                ->get(['type', 'product_id', 'query', 'created_at'])->toArray(),
            'favorites' => $user->favorites()->pluck('name')->all()
        ];
    }

    public function delete(User $user): void
    {
        abort_if($user->isAdmin(), 422, 'Un compte administrateur ne peut pas être supprimé ainsi.');

        if ($blockers = $this->blockers($user)) {
            throw ValidationException::withMessages(['account' => $blockers]);
        }

        DB::transaction(function () use ($user) {
            if ($user->role === UserRole::Vendeur) {
                $user->products()->get()->each->delete();   // retirés du catalogue (suppression douce)
            }

            $user->vendorProfile()->delete();
            $user->driverProfile()->delete();
            $user->addresses()->delete();
            $user->tokens()->delete();
            $user->preferredCategories()->detach();

            SocialAccount::where('user_id', $user->id)->delete();
            UserNotification::where('user_id', $user->id)->delete();
            PhoneVerificationCode::where('user_id', $user->id)->delete();
            PasswordResetCode::where('user_id', $user->id)->delete();
            UserEvent::where('user_id', $user->id)->delete();
            DeviceToken::where('user_id', $user->id)->delete();

            DB::table('favorites')->where('user_id', $user->id)->delete();

            if ($user->avatar) {
                Storage::disk('public')->delete($user->avatar);
            }

            $user->forceFill([
                'name'               => 'Compte supprimé',
                'email'              => "supprime-{$user->id}@astore.invalid",
                'phone'              => null,
                'avatar'             => null,
                'password'           => Str::random(40),
                'remember_token'     => null,
                'is_active'          => false,
                'email_verified_at'  => null,
                'phone_verified_at'  => null,
                'whatsapp_opt_in_at' => null,
                'anonymized_at'      => now(),
            ])->save();
        });
    }

    /** Ce qui empêche la suppression. */
    private function blockers(User $user): array
    {
        $final    = array_map(fn ($s) => $s->value, self::FINAL);
        $blockers = [];

        if (Order::where(fn ($q) => $q->where('client_id', $user->id)->orWhere('vendor_id', $user->id))
                ->whereNotIn('status', $final)->exists()
            || Delivery::where('driver_id', $user->id)->active()->exists()) {
            $blockers[] = 'Vous avez des commandes ou livraisons en cours : attendez qu\'elles soient terminées.';
        }

        if (Payout::where('user_id', $user->id)
                ->whereIn('status', [PayoutStatus::Pending->value, PayoutStatus::Processing->value])->exists()) {
            $blockers[] = 'Un retrait ou un remboursement est en cours.';
        }

        foreach (Currency::cases() as $currency) {
            foreach ([LedgerAccount::Vendor, LedgerAccount::Driver] as $account) {
                if ($this->ledger->balance($account, $user->id, $currency) !== 0) {
                    $blockers[] = "Votre portefeuille n'est pas vide en {$currency->value} : retirez votre solde, ou contactez le support s'il est négatif.";
                }
            }

            if ($this->ledger->balance(LedgerAccount::DriverCash, $user->id, $currency) > 0) {
                $blockers[] = "Vous avez des espèces à reverser en {$currency->value}.";
            }

            if ($this->ledger->balance(LedgerAccount::DriverDeposit, $user->id, $currency) > 0) {
                $blockers[] = "Votre caution en {$currency->value} doit d'abord vous être rendue par l'administration.";
            }
        }

        return array_values(array_unique($blockers));
    }
}