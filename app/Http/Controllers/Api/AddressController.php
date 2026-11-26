<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Client\AddressRequest;
use App\Http\Resources\AddressResource;
use App\Models\Address;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AddressController extends Controller
{
    public function index(Request $request)
    {
        $addresses = $request->user()->addresses()
            ->orderByDesc('is_default')
            ->latest()
            ->get();

        return AddressResource::collection($addresses);
    }

    public function store(AddressRequest $request)
    {
        $user = $request->user();

        $address = DB::transaction(function () use ($request, $user) {
            $data = $request->validated();

            // La 1re adresse du client devient automatiquement l'adresse par défaut
            $data['is_default'] = ! $user->addresses()->exists() || ($data['is_default'] ?? false);

            $address = $user->addresses()->create($data);

            if ($address->is_default) {
                $this->unsetOtherDefaults($address);
            }

            return $address;
        });

        return new AddressResource($address);
    }

    public function show(Address $address)
    {
        $this->authorize('view', $address);

        return new AddressResource($address);
    }

    public function update(AddressRequest $request, Address $address)
    {
        DB::transaction(function () use ($request, $address) {
            $address->update($request->validated());

            if ($address->is_default) {
                $this->unsetOtherDefaults($address);
            }
        });

        return new AddressResource($address->refresh());
    }

    public function destroy(Request $request, Address $address)
    {
        $this->authorize('delete', $address);

        $wasDefault = $address->is_default;
        $address->delete();

        // Si on supprime l'adresse par défaut, la plus récente restante la remplace
        if ($wasDefault) {
            $request->user()->addresses()->latest()->first()?->update(['is_default' => true]);
        }

        return response()->noContent();
    }

    private function unsetOtherDefaults(Address $address): void
    {
        Address::where('user_id', $address->user_id)
            ->where('id', '!=', $address->id)
            ->update(['is_default' => false]);
    }
}
