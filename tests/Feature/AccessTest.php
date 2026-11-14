<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class CatalogAdminTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_un_utilisateur_change_son_nom(): void
    {
        $user = $this->makeUser(UserRole::Client);

        $this->signIn($user)->patchJson('/api/me/profile', ['name' => 'Jean Mukendi'])
            ->assertOk()
            ->assertJsonPath('name', 'Jean Mukendi');

        $this->patchJson('/api/me/profile', ['name' => 'J'])->assertStatus(422);
    }
}