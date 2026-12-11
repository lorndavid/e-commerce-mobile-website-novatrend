<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Authentication\Models\Role;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\InventoryBatch;
use App\Modules\Shopping\Models\Cart;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    private string $privateKeyPem = '';

    private array $jwk = [];

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
        $res = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        openssl_pkey_export($res, $privateKey);
        $details = openssl_pkey_get_details($res);

        $this->privateKeyPem = $privateKey;
        $this->jwk = [
            'kty' => 'RSA',
            'alg' => 'RS256',
            'use' => 'sig',
            'kid' => 'test-google-kid-1',
            'n' => $this->b64url($details['rsa']['n']),
            'e' => $this->b64url($details['rsa']['e']),
        ];

        Role::firstOrCreate(
            ['slug' => 'customer'],
            ['name' => 'Customer', 'is_staff_role' => false]
        );
    }

    public function test_google_config_exposes_only_public_fields_and_rejects_unconfigured_login(): void
    {
        config()->set('services.google.client_id', '');
        config()->set('services.google.client_secret', 'super-secret-must-never-leak');
        config()->set('services.google.android_client_id', '');
        config()->set('services.google.ios_client_id', '');

        $configResp = $this->getJson('/api/v1/auth/google/config');
        $configResp->assertOk()
            ->assertJsonPath('data.enabled', false)
            ->assertJsonPath('data.client_id', null)
            ->assertJsonPath('data.redirect_enabled', false)
            ->assertJsonMissing(['client_secret', 'super-secret-must-never-leak']);

        $this->postJson('/api/v1/auth/google', [
            'id_token' => str_repeat('a', 40),
        ])->assertStatus(503);
    }

    public function test_google_id_token_creates_customer_assigns_role_and_merges_guest_cart(): void
    {
        $this->configureGoogle('web-client-123.apps.googleusercontent.com', 'secret-xyz');
        $this->fakeJwks();

        $brand = Brand::create(['name' => 'COSRX', 'slug' => 'cosrx', 'country' => 'South Korea', 'status' => 'active']);
        $category = Category::create(['name' => 'Essence', 'slug' => 'essence', 'sort_order' => 1, 'status' => 'active']);
        $product = Product::create([
            'brand_id' => $brand->id,
            'category_id' => $category->id,
            'name' => 'Snail Mucin',
            'slug' => 'snail-mucin',
            'country_of_origin' => 'South Korea',
            'status' => 'active',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'NT-SNAIL-1',
            'variant_name' => '100ml',
            'selling_price' => 15.00,
            'cost_price' => 8.00,
            'is_active' => true,
        ]);

        InventoryBatch::create([
            'product_variant_id' => $variant->id,
            'batch_number' => 'BATCH-GOOGLE-1',
            'expiry_date' => now()->addYear()->toDateString(),
            'received_quantity' => 20,
            'remaining_quantity' => 20,
            'reserved_quantity' => 0,
            'unit_cost' => 8.00,
            'status' => 'active',
        ]);

        // Seed guest cart row via repository model
        $cart = Cart::create(['guest_token' => 'guest-google-merge-1']);
        $cart->items()->create([
            'product_variant_id' => $variant->id,
            'quantity' => 2,
            'unit_price' => 15.00,
        ]);

        $idToken = $this->signIdToken([
            'sub' => 'google-sub-1001',
            'email' => 'Sophea.Chan@gmail.com',
            'email_verified' => true,
            'name' => 'Sophea Chan',
            'picture' => 'https://lh3.googleusercontent.com/a/avatar-1',
        ]);

        $response = $this->postJson('/api/v1/auth/google', [
            'id_token' => $idToken,
            'guest_cart_token' => 'guest-google-merge-1',
            'preferred_language' => 'km',
            'preferred_currency' => 'KHR',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.is_new_user', true)
            ->assertJsonPath('data.user.email', 'sophea.chan@gmail.com')
            ->assertJsonPath('data.user.auth_provider', 'google')
            ->assertJsonPath('data.user.has_google_linked', true)
            ->assertJsonPath('data.user.avatar_url', 'https://lh3.googleusercontent.com/a/avatar-1')
            ->assertJsonPath('data.user.preferred_language', 'km')
            ->assertJsonPath('data.user.preferred_currency', 'KHR');

        $this->assertNotEmpty($response->json('data.access_token'));
        $user = User::where('google_id', 'google-sub-1001')->firstOrFail();
        $this->assertNotNull($user->email_verified_at);
        $this->assertTrue($user->hasRole('customer'));
        $this->assertDatabaseHas('cart_items', [
            'cart_id' => $user->cart()->value('id'),
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);
    }

    public function test_google_links_existing_local_user_blocks_suspended_and_rejects_subject_mismatch(): void
    {
        $this->configureGoogle('web-client-123.apps.googleusercontent.com', 'secret-xyz');
        $this->fakeJwks();

        $existing = User::create([
            'name' => 'Dara Local',
            'email' => 'dara@gmail.com',
            'password' => 'StrongPass123!',
            'user_type' => 'customer',
            'status' => 'active',
        ]);

        $firstToken = $this->signIdToken([
            'sub' => 'google-sub-dara-1',
            'email' => 'dara@gmail.com',
            'email_verified' => true,
            'name' => 'Dara Gmail',
        ]);

        $this->postJson('/api/v1/auth/google', ['id_token' => $firstToken])
            ->assertOk()
            ->assertJsonPath('data.is_new_user', false)
            ->assertJsonPath('data.user.id', $existing->id)
            ->assertJsonPath('data.user.auth_provider', 'both');

        // Different Google subject attempting to claim the same email -> 409 Conflict
        $mismatchToken = $this->signIdToken([
            'sub' => 'google-sub-attacker-999',
            'email' => 'dara@gmail.com',
            'email_verified' => true,
        ]);
        $this->postJson('/api/v1/auth/google', ['id_token' => $mismatchToken])
            ->assertStatus(409);

        // Suspended account -> 403 Forbidden
        $existing->update(['status' => 'suspended']);
        $this->postJson('/api/v1/auth/google', ['id_token' => $firstToken])
            ->assertStatus(403);
    }

    public function test_google_rejects_invalid_signature_wrong_audience_expired_and_unverified_email(): void
    {
        $this->configureGoogle('web-client-123.apps.googleusercontent.com', 'secret-xyz');
        $this->fakeJwks();

        // Tampered payload
        $valid = $this->signIdToken(['sub' => 's1', 'email' => 'ok@gmail.com', 'email_verified' => true]);
        [$h, $p, $s] = explode('.', $valid);
        $tamperedPayload = $this->b64url((string) json_encode([
            'iss' => 'https://accounts.google.com',
            'aud' => 'web-client-123.apps.googleusercontent.com',
            'exp' => time() + 600,
            'sub' => 's1',
            'email' => 'victim@gmail.com',
            'email_verified' => true,
        ]));
        $this->postJson('/api/v1/auth/google', ['id_token' => "{$h}.{$tamperedPayload}.{$s}"])->assertStatus(401);

        // Wrong audience
        $wrongAud = $this->signIdToken([
            'sub' => 's1',
            'aud' => 'other-app.apps.googleusercontent.com',
            'email' => 'ok@gmail.com',
            'email_verified' => true,
        ]);
        $this->postJson('/api/v1/auth/google', ['id_token' => $wrongAud])->assertStatus(401);

        // Expired token
        $expired = $this->signIdToken([
            'sub' => 's1',
            'exp' => time() - 3600,
            'email' => 'ok@gmail.com',
            'email_verified' => true,
        ]);
        $this->postJson('/api/v1/auth/google', ['id_token' => $expired])->assertStatus(401);

        // Unverified email
        $unverified = $this->signIdToken([
            'sub' => 's1',
            'email' => 'ok@gmail.com',
            'email_verified' => false,
        ]);
        $this->postJson('/api/v1/auth/google', ['id_token' => $unverified])->assertStatus(422);

        // Strict gmail_only toggle rejects non-Gmail domain
        config()->set('services.google.gmail_only', true);
        $workspace = $this->signIdToken([
            'sub' => 's2',
            'email' => 'staff@company.com',
            'email_verified' => true,
        ]);
        $this->postJson('/api/v1/auth/google', ['id_token' => $workspace])->assertStatus(422);
    }

    public function test_pkce_redirect_callback_and_single_use_code_exchange_blocks_open_redirects(): void
    {
        $this->configureGoogle('web-client-123.apps.googleusercontent.com', 'secret-xyz');
        $idToken = $this->signIdToken([
            'sub' => 'google-sub-pkce-77',
            'email' => 'bopha@gmail.com',
            'email_verified' => true,
            'name' => 'Bopha Kem',
        ]);

        Http::fake([
            'https://www.googleapis.com/oauth2/v3/certs' => Http::response(['keys' => [$this->jwk]], 200),
            'https://oauth2.googleapis.com/token' => Http::response(['id_token' => $idToken], 200),
        ]);

        // Disallowed redirect URI must fall back to allowlisted default (no open redirect)
        $evilRedirect = $this->get('/api/v1/auth/google/redirect?platform=web&redirect_uri=https://evil.example/steal');
        $evilRedirect->assertRedirect();
        parse_str((string) parse_url((string) $evilRedirect->headers->get('Location'), PHP_URL_QUERY), $evilParams);
        $evilCallback = $this->get('/api/v1/auth/google/callback?code=auth-code-1&state='.$evilParams['state']);
        $this->assertStringStartsWith('http://localhost:3002/login?google_code=', (string) $evilCallback->headers->get('Location'));

        // Mobile Android deep-link allowlisted redirect
        $androidRedirect = $this->get('/api/v1/auth/google/redirect?platform=android&redirect_uri=novatrend://auth-callback');
        $androidRedirect->assertRedirect();
        $location = (string) $androidRedirect->headers->get('Location');
        $this->assertStringStartsWith('https://accounts.google.com/o/oauth2/v2/auth?', $location);
        parse_str((string) parse_url($location, PHP_URL_QUERY), $params);
        $this->assertSame('S256', $params['code_challenge_method']);

        $callback = $this->get('/api/v1/auth/google/callback?code=auth-code-2&state='.$params['state']);
        $callbackLocation = (string) $callback->headers->get('Location');
        $this->assertStringStartsWith('novatrend://auth-callback?google_code=', $callbackLocation);
        parse_str((string) parse_url($callbackLocation, PHP_URL_QUERY), $cbParams);
        $exchangeCode = $cbParams['google_code'];

        // First exchange succeeds and issues bearer token
        $this->postJson('/api/v1/auth/google/exchange', ['code' => $exchangeCode])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'bopha@gmail.com')
            ->assertJsonStructure(['data' => ['access_token', 'token_type', 'user']]);

        // Replaying the same exchange code fails with 401
        $this->postJson('/api/v1/auth/google/exchange', ['code' => $exchangeCode])
            ->assertStatus(401);
    }

    private function configureGoogle(string $clientId, string $secret): void
    {
        config()->set('services.google.client_id', $clientId);
        config()->set('services.google.client_secret', $secret);
        config()->set('services.google.redirect_uri', 'http://localhost:8080/api/v1/auth/google/callback');
        config()->set('services.google.allowed_redirect_uris', [
            'http://localhost:3002/login',
            'http://localhost:3002/register',
            'http://localhost:3003',
            'novatrend://auth-callback',
        ]);
        config()->set('services.google.gmail_only', false);
    }

    private function fakeJwks(): void
    {
        Http::fake([
            'https://www.googleapis.com/oauth2/v3/certs' => Http::response(['keys' => [$this->jwk]], 200),
        ]);
    }

    private function signIdToken(array $overrides): string
    {
        $header = ['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'test-google-kid-1'];
        $payload = array_merge([
            'iss' => 'https://accounts.google.com',
            'aud' => 'web-client-123.apps.googleusercontent.com',
            'iat' => time() - 10,
            'exp' => time() + 600,
        ], $overrides);

        $h = $this->b64url((string) json_encode($header));
        $p = $this->b64url((string) json_encode($payload));
        openssl_sign("{$h}.{$p}", $sig, $this->privateKeyPem, OPENSSL_ALGO_SHA256);

        return "{$h}.{$p}.".$this->b64url($sig);
    }

    private function b64url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
