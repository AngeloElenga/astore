<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrNew(['email' => env('ADMIN_EMAIL', 'admin@astore.test')]);

        $admin->forceFill([
            'name'      => 'Administrateur',
            'password'  => env('ADMIN_PASSWORD', 'ChangeMe12345'),
            'role'      => UserRole::Admin,
            'is_active' => true,
        ])->save();
    }
}