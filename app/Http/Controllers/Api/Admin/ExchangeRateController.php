<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ExchangeRate;
use App\Services\ExchangeRateService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ExchangeRateController extends Controller
{
    public function index()
    {
        $rates = ExchangeRate::with('setter:id,name')->latest('id')->paginate(30);

        return response()->json($rates->through(fn ($r) => $this->format($r)));
    }

    public function store(Request $request, ExchangeRateService $fx)
    {
        $data = $request->validate([
            'rate'    => ['required', 'numeric', 'min:1', 'max:100000'],
            'confirm' => ['sometimes', 'boolean'],
        ]);

        $previous = $fx->current();

        // Protection contre une faute de frappe (28000 au lieu de 2800)
        if ($previous
            && abs($data['rate'] / (float) $previous->rate - 1) > 0.10
            && ! $request->boolean('confirm')) {
            throw ValidationException::withMessages([
                'rate' => ["Ce taux diffère de plus de 10 % du précédent ({$previous->rate}). Renvoyez avec \"confirm\": true si c'est voulu."],
            ]);
        }

        $rate = ExchangeRate::create(['rate' => $data['rate'], 'set_by' => $request->user()->id]);

        return response()->json($this->format($rate->load('setter:id,name')), 201);
    }

    /** « Taux du marché » : récupère tout de suite le taux en ligne (mêmes garde-fous que l'automatique). */
    public function refresh(ExchangeRateService $fx)
    {
        $before = $fx->current()?->id;

        \Illuminate\Support\Facades\Artisan::call('fx:refresh', ['--force' => true]);

        $current = $fx->current();
        abort_if(! $current || $current->id === $before, 422, trim(\Illuminate\Support\Facades\Artisan::output()) ?: 'Le taux du marché n’a pas pu être appliqué.');

        return response()->json($this->format($current->load('setter:id,name')), 201);
    }

    private function format(ExchangeRate $rate): array
    {
        return [
            'id'        => $rate->id,
            'usdToCdf'  => (float) $rate->rate,
            'setBy'     => $rate->source === 'auto' ? 'Automatique' : $rate->setter?->name,
            'source'    => $rate->source,
            'createdAt' => $rate->created_at->toIso8601String(),
        ];
    }
}