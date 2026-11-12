<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\SocialAccount;
use App\Models\User;
use Firebase\JWT\JWT;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class SocialAuthTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

        /** @return array{0: string, 1: array} clé privée et clé publique (format JWKS) */
    private function makeKeys(): array
    {
        $config = [
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ];

        // Sous Windows (WampServer), on crée un fichier openssl.cnf minimal dans temp pour garantir le fonctionnement
        if (PHP_OS_FAMILY === 'Windows') {
            $tempCnf = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'php_test_openssl.cnf';

            if (! file_exists($tempCnf)) {
                file_put_contents($tempCnf, "[ req ]\ndistinguished_name = req_distinguished_name\n[ req_distinguished_name ]\n");
            }

            $config['config'] = $tempCnf;
        }

        $key = @openssl_pkey_new($config);

        if (! $key || ! @openssl_pkey_export($key, $privatePem, null, $config)) {
            $this->markTestSkipped('OpenSSL ne peut pas générer de clé sur cette machine (' . openssl_error_string() . ').');
        }

        $details = openssl_pkey_get_details($key);
        $b64     = fn (string $bin) => rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');

        return [$privatePem, [
            'kty' => 'RSA', 'kid' => 'test-kid', 'use' => 'sig', 'alg' => 'RS256',
            'n' => $b64($details['rsa']['n']), 'e' => $b64($details['rsa']['e']),
        ]];
    }


    private function setUpProvider(string $provider): string
    {
        [$private, $jwk] = $this->makeKeys();

        $url = $provider === 'google'
            ? 'https://www.googleapis.com/oauth2/v3/certs'
            : 'https://appleid.apple.com/auth/keys';

        Http::fake([$url => Http::response(['keys' => [$jwk]])]);
        config(["services.{$provider}.client_ids" => 'test-client']);

        return $private;
    }

    private function token(string $privatePem, string $provider, array $claims = []): string
    {
        $issuer = $provider === 'google' ? 'https://accounts.google.com' : 'https://appleid.apple.com';

        return JWT::encode(array_merge([
            'iss' => $issuer, 'aud' => 'test-client', 'sub' => "{$provider}-123",
            'email' => 'jean@example.com', 'email_verified' => true, 'name' => 'Jean',
            'iat' => time(), 'exp' => time() + 3600,
        ], $claims), $privatePem, 'RS256', 'test-kid');
    }

    public function test_un_nouvel_utilisateur_google_complete_son_inscription_puis_se_reconnecte(): void
    {
        $this->fakeWhatsApp();
        $token = $this->token($this->setUpProvider('google'), 'google');

        $this->postJson('/api/auth/social', ['provider' => 'google', 'id_token' => $token])
            ->assertStatus(422)
            ->assertJsonPath('code', 'signup_required')
            ->assertJsonPath('profile.email', 'jean@example.com');

        $signup = ['provider' => 'google', 'id_token' => $token, 'phone' => '+243 81 234 5678', 'role' => 'client'];

        $this->postJson('/api/auth/social', $signup)->assertCreated()->assertJsonStructure(['user', 'token']);

        $this->assertDatabaseHas('social_accounts', ['provider' => 'google', 'provider_user_id' => 'google-123']);
        $this->assertNotNull(User::where('email', 'jean@example.com')->first()->email_verified_at);

        $this->postJson('/api/auth/social', ['provider' => 'google', 'id_token' => $token])->assertOk();
    }

    public function test_apple_cree_un_compte_avec_le_nom_envoye_par_l_application(): void
    {
        $this->fakeWhatsApp();
        $private = $this->setUpProvider('apple');
        $token   = JWT::encode([
            'iss' => 'https://appleid.apple.com', 'aud' => 'test-client', 'sub' => 'apple-456',
            'email' => 'marie@example.com', 'email_verified' => 'true', 'iat' => time(), 'exp' => time() + 3600,
        ], $private, 'RS256', 'test-kid');

        $this->postJson('/api/auth/social', [
            'provider' => 'apple', 'id_token' => $token, 'name' => 'Marie Test', 'phone' => '243812345678',
        ])->assertCreated();

        $this->assertSame('Marie Test', User::where('email', 'marie@example.com')->first()->name);
    }

    public function test_un_email_deja_utilise_n_est_jamais_fusionne(): void
    {
        $existing = $this->makeUser(UserRole::Client);
        $token    = $this->token($this->setUpProvider('google'), 'google', ['email' => $existing->email]);

        $this->postJson('/api/auth/social', ['provider' => 'google', 'id_token' => $token, 'phone' => '243812345678'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'account_exists');

        $this->assertSame(0, SocialAccount::count());
    }

    public function test_un_jeton_pour_une_autre_application_est_refuse(): void
    {
        $token = $this->token($this->setUpProvider('google'), 'google', ['aud' => 'une-autre-application']);

        $this->postJson('/api/auth/social', ['provider' => 'google', 'id_token' => $token])->assertStatus(422);
    }

    public function test_un_jeton_non_signe_par_le_fournisseur_est_refuse(): void
    {
        $this->setUpProvider('google');
        [$otherPrivate] = $this->makeKeys();   // une autre clé : fausse signature

        $token = $this->token($otherPrivate, 'google');

        $this->postJson('/api/auth/social', ['provider' => 'google', 'id_token' => $token])->assertStatus(422);
    }

    public function test_un_utilisateur_connecte_peut_lier_son_compte_google(): void
    {
        $user  = $this->makeUser(UserRole::Client);
        $token = $this->token($this->setUpProvider('google'), 'google');

        $this->signIn($user)->postJson('/api/me/social', ['provider' => 'google', 'id_token' => $token])
            ->assertOk();

        $this->assertDatabaseHas('social_accounts', ['user_id' => $user->id, 'provider' => 'google']);
    }
}
