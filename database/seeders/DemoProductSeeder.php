<?php

namespace Database\Seeders;

use App\Enums\Currency;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Seeder;

class DemoProductSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            return;
        }

        $vendor = User::firstOrNew(['email' => 'vendeur.demo@astore.test']);
        $vendor->forceFill([
            'name'      => 'Vendeur Démo',
            'password'  => 'Password123',
            'role'      => UserRole::Vendeur,
            'is_active' => true,
        ])->save();

        $profile = $vendor->vendorProfile()->updateOrCreate([], [
            'business_name' => 'Boutique Démo',
            'street'        => 'Avenue de la Justice 10',
            'district'      => 'Gombe',
            'city'          => 'Kinshasa',
            'latitude'      => -4.3217,
            'longitude'     => 15.3069,
        ]);

        // is_validated n'est pas remplissable en masse : on le force (seeder uniquement)
        $profile->forceFill(['is_validated' => true])->save();

        $items = [
            ['Alimentation', 'Sac de riz 25 kg', 35,    Currency::Usd, 40],
            ['Alimentation', 'Huile de palme 5 L', 25000, Currency::Cdf, 15],
            ['Boissons',     'Jus de mangue 1 L', 4,     Currency::Usd, 100],
            ['Électronique', 'Écouteurs sans fil', 80000, Currency::Cdf, 20],
        ];

        foreach ($items as [$category, $name, $price, $currency, $stock]) {
            $vendor->products()->firstOrCreate(
                ['name' => $name],
                [
                    'category_id' => Category::where('name', $category)->value('id'),
                    'description' => "Description de test pour « {$name} ».",
                    'price'       => $price,
                    'currency'    => $currency,
                    'stock'       => $stock,
                    'is_active'   => true,
                ]
            );
        }
    }
}