<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Http\Controllers\Controller;
use App\Models\Adjustment;
use App\Models\Order;
use App\Models\User;
use App\Services\AdjustmentService;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdjustmentController extends Controller
{
    public function index()
    {
        $items = Adjustment::with(['admin:id,name', 'user:id,name'])->latest('id')->paginate(20);

        return response()->json($items->through(fn (Adjustment $a) => [
            'id'        => $a->id,
            'type'      => $a->type,
            'currency'  => $a->currency->value,
            'amount'    => (float) $a->amount,
            'split'     => $a->split,
            'reason'    => $a->reason,
            'orderId'   => $a->order_id,
            'user'      => $a->user?->name,
            'admin'     => $a->admin?->name,
            'createdAt' => $a->created_at->toIso8601String(),
        ]));
    }

    public function refundDelivered(Request $request, Order $order, AdjustmentService $adjustments)
    {
        $data = $request->validate([
            'vendor_amount'   => ['required', 'numeric', 'min:0'],
            'driver_amount'   => ['required', 'numeric', 'min:0'],
            'platform_amount' => ['required', 'numeric', 'min:0'],
            'reason'          => ['required', 'string', 'min:5', 'max:300'],
            'operator'        => ['nullable', Rule::enum(MobileOperator::class)],
            'phone'           => ['nullable', 'string'],
        ]);

        // Plafond du sous-admin : sur le total remboursé au client
        \App\Support\AdminLimits::assertCanMove($request->user(),
            (float) $data['vendor_amount'] + (float) $data['driver_amount'] + (float) $data['platform_amount'], $order->currency);

        $phone = isset($data['phone']) ? Phone::normalize($data['phone']) : null;

        if ($phone !== null && ! preg_match('/^243[0-9]{9}$/', $phone)) {
            throw ValidationException::withMessages(['phone' => ['Numéro de téléphone invalide.']]);
        }

        $adjustment = $adjustments->refundDelivered(
            $request->user(),
            $order,
            $this->cents($data['vendor_amount']),
            $this->cents($data['driver_amount']),
            $this->cents($data['platform_amount']),
            $data['reason'],
            isset($data['operator']) ? MobileOperator::from($data['operator']) : null,
            $phone,
        );

        return response()->json(['id' => $adjustment->id, 'refunded' => (float) $adjustment->amount], 201);
    }

    public function wallet(Request $request, AdjustmentService $adjustments)
    {
        $data = $request->validate([
            'user_id'  => ['required', 'integer', 'exists:users,id'],
            'currency' => ['required', Rule::enum(Currency::class)],
            'amount'   => ['required', 'numeric', 'not_in:0'],
            'reason'   => ['required', 'string', 'min:5', 'max:300'],
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
        ]);

        \App\Support\AdminLimits::assertCanMove($request->user(), (float) $data['amount'], Currency::from($data['currency']));

        $adjustment = $adjustments->adjustWallet(
            $request->user(),
            User::findOrFail($data['user_id']),
            Currency::from($data['currency']),
            $this->cents($data['amount']),
            $data['reason'],
            isset($data['order_id']) ? Order::find($data['order_id']) : null,
        );

        return response()->json(['id' => $adjustment->id], 201);
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}