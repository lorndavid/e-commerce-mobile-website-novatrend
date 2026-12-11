<?php

namespace App\Modules\Authentication\Services;

use App\Models\User;
use App\Modules\Authentication\Models\Role;
use DomainException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class GoogleAuthService
{
    private const JWKS_CACHE_KEY = 'google_oauth_jwks_v1';

    private const STATE_CACHE_PREFIX = 'google_oauth_state:';

    private const EXCHANGE_CACHE_PREFIX = 'google_oauth_exchange:';

    /**
     * Public non-secret Google OAuth metadata consumed by React Web, Flutter Web,
     * and native Android so client IDs stay configured solely in backend/.env.
     */
    public function publicConfig(): array
    {
        $clientId = $this->webClientId();
        $androidClientId = trim((string) config('services.google.android_client_id', ''));

        return [
            'enabled' => $this->isConfigured(),
            'client_id' => $clientId !== '' ? $clientId : null,
            'android_client_id' => $androidClientId !== '' ? $androidClientId : null,
            'redirect_enabled' => $this->isRedirectEnabled(),
            'gmail_only' => (bool) config('services.google.gmail_only', false),
        ];
    }

    public function webClientId(): string
    {
        return trim((string) config('services.google.client_id', ''));
    }

    /**
     * @return list<string>
     */
    public function allowedClientIds(): array
    {
        $candidates = [
            config('services.google.client_id', ''),
            config('services.google.android_client_id', ''),
            config('services.google.ios_client_id', ''),
        ];

        return array_values(array_unique(array_filter(array_map(
            fn ($v) => trim((string) $v),
            $candidates
        ))));
    }

    public function isConfigured(): bool
    {
        return count($this->allowedClientIds()) > 0;
    }

    public function isRedirectEnabled(): bool
    {
        return $this->webClientId() !== ''
            && trim((string) config('services.google.client_secret', '')) !== ''
            && trim((string) config('services.google.redirect_uri', '')) !== '';
    }

    /**
     * Strictly resolves the post-callback application URL against the configured
     * allowlist (scheme, host, port, and normalized path) to prevent open redirects.
     */
    public function resolveAllowedAppRedirect(?string $requested, string $platform = 'web'): string
    {
        $allowed = config('services.google.allowed_redirect_uris', []);
        if (! is_array($allowed)) {
            $allowed = [];
        }

        if ($requested !== null && trim($requested) !== '') {
            $normalizedRequested = $this->normalizeRedirectUri($requested);
            if ($normalizedRequested !== null) {
                foreach ($allowed as $entry) {
                    $normalizedEntry = $this->normalizeRedirectUri((string) $entry);
                    if ($normalizedEntry !== null && hash_equals($normalizedEntry, $normalizedRequested)) {
                        return $normalizedRequested;
                    }
                }
            }
        }

        return match (strtolower(trim($platform))) {
            'android', 'ios', 'mobile' => 'novatrend://auth-callback',
            'mobile_web' => 'http://localhost:3003',
            default => rtrim((string) config('services.payway.frontend_url', 'http://localhost:3002'), '/').'/login',
        };
    }

    /**
     * Builds the Google OAuth 2.0 authorization URL with CSRF state and PKCE (S256).
     *
     * @param  array{guest_cart_token?: ?string, preferred_language?: string, preferred_currency?: string}  $context
     */
    public function buildAuthorizationUrl(string $appRedirectUri, array $context = []): string
    {
        if (! $this->isRedirectEnabled()) {
            throw new DomainException(
                'Google OAuth redirect is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server.',
                503
            );
        }

        $state = bin2hex(random_bytes(32));
        $codeVerifier = $this->base64UrlEncode(random_bytes(48));
        $codeChallenge = $this->base64UrlEncode(hash('sha256', $codeVerifier, true));

        Cache::put(
            self::STATE_CACHE_PREFIX.$state,
            [
                'redirect_uri' => $appRedirectUri,
                'code_verifier' => $codeVerifier,
                'guest_cart_token' => $context['guest_cart_token'] ?? null,
                'preferred_language' => $this->normalizeLanguage($context['preferred_language'] ?? 'en'),
                'preferred_currency' => $this->normalizeCurrency($context['preferred_currency'] ?? 'USD'),
            ],
            now()->addMinutes(10)
        );

        $query = http_build_query([
            'client_id' => $this->webClientId(),
            'redirect_uri' => trim((string) config('services.google.redirect_uri')),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'code_challenge' => $codeChallenge,
            'code_challenge_method' => 'S256',
            'prompt' => 'select_account',
            'access_type' => 'online',
        ], '', '&', PHP_QUERY_RFC3986);

        return 'https://accounts.google.com/o/oauth2/v2/auth?'.$query;
    }

    /**
     * Atomically pulls and deletes a pending OAuth state payload.
     */
    public function consumeState(string $state): ?array
    {
        if (trim($state) === '') {
            return null;
        }

        $payload = Cache::pull(self::STATE_CACHE_PREFIX.trim($state));

        return is_array($payload) ? $payload : null;
    }

    /**
     * Exchanges Google's authorization code + PKCE verifier server-to-server,
     * then cryptographically verifies the returned OpenID Connect ID token.
     */
    public function exchangeAuthorizationCode(string $code, string $codeVerifier): array
    {
        if (! $this->isRedirectEnabled()) {
            throw new DomainException('Google OAuth redirect is not configured on the server.', 503);
        }

        $response = Http::asForm()
            ->timeout((int) config('services.google.timeout_seconds', 15))
            ->post((string) config('services.google.token_url'), [
                'grant_type' => 'authorization_code',
                'code' => $code,
                'client_id' => $this->webClientId(),
                'client_secret' => trim((string) config('services.google.client_secret')),
                'redirect_uri' => trim((string) config('services.google.redirect_uri')),
                'code_verifier' => $codeVerifier,
            ]);

        if (! $response->successful()) {
            throw new DomainException('Failed to complete Google authentication. Please try again.', 401);
        }

        $idToken = (string) $response->json('id_token', '');
        if ($idToken === '') {
            throw new DomainException('Google did not return an identity token.', 401);
        }

        return $this->verifyIdToken($idToken);
    }

    /**
     * Verifies a Google OpenID Connect RS256 ID token against Google's JWKS keys
     * and enforces issuer, audience, expiry, not-before, and verified-email claims.
     *
     * @return array{sub: string, email: string, name: string, avatar_url: ?string, email_verified: bool}
     */
    public function verifyIdToken(string $idToken): array
    {
        if (! $this->isConfigured()) {
            throw new DomainException(
                'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to backend/.env.',
                503
            );
        }

        $parts = explode('.', trim($idToken));
        if (count($parts) !== 3) {
            throw new DomainException('Invalid Google ID token format.', 401);
        }

        [$headerB64, $payloadB64, $signatureB64] = $parts;
        $header = json_decode($this->base64UrlDecode($headerB64), true);
        $claims = json_decode($this->base64UrlDecode($payloadB64), true);
        $signature = $this->base64UrlDecode($signatureB64);

        if (! is_array($header) || ! is_array($claims) || $signature === '') {
            throw new DomainException('Malformed Google ID token.', 401);
        }

        if (($header['alg'] ?? '') !== 'RS256') {
            throw new DomainException('Unsupported Google token signing algorithm.', 401);
        }

        $kid = trim((string) ($header['kid'] ?? ''));
        if ($kid === '') {
            throw new DomainException('Missing Google signing key identifier.', 401);
        }

        $jwk = $this->resolveJwk($kid);
        if ($jwk === null) {
            throw new DomainException('Unable to match Google signing key.', 401);
        }

        $pem = $this->rsaJwkToPem($jwk);
        $verified = openssl_verify(
            "{$headerB64}.{$payloadB64}",
            $signature,
            $pem,
            OPENSSL_ALGO_SHA256
        );
        if ($verified !== 1) {
            throw new DomainException('Google ID token signature verification failed.', 401);
        }

        $issuer = (string) ($claims['iss'] ?? '');
        if (! in_array($issuer, ['https://accounts.google.com', 'accounts.google.com'], true)) {
            throw new DomainException('Invalid Google token issuer.', 401);
        }

        $aud = (string) ($claims['aud'] ?? '');
        $audMatched = false;
        foreach ($this->allowedClientIds() as $allowedAud) {
            if (hash_equals($allowedAud, $aud)) {
                $audMatched = true;
                break;
            }
        }
        if (! $audMatched) {
            throw new DomainException('Google ID token audience does not match this application.', 401);
        }

        $now = time();
        $leeway = 60;
        $exp = isset($claims['exp']) && is_numeric($claims['exp']) ? (int) $claims['exp'] : 0;
        if ($exp <= $now - $leeway) {
            throw new DomainException('Google ID token has expired. Please sign in again.', 401);
        }

        if (isset($claims['nbf']) && is_numeric($claims['nbf']) && (int) $claims['nbf'] > $now + $leeway) {
            throw new DomainException('Google ID token is not yet valid.', 401);
        }

        $sub = trim((string) ($claims['sub'] ?? ''));
        $email = Str::lower(trim((string) ($claims['email'] ?? '')));
        $emailVerifiedRaw = $claims['email_verified'] ?? false;
        $emailVerified = $emailVerifiedRaw === true || $emailVerifiedRaw === 'true' || $emailVerifiedRaw === 1;

        if ($sub === '' || $email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new DomainException('Google account did not supply a valid email address.', 422);
        }

        if (! $emailVerified) {
            throw new DomainException('Your Google email address must be verified before signing in.', 422);
        }

        if (config('services.google.gmail_only', false)) {
            $domain = Str::after($email, '@');
            if (! in_array($domain, ['gmail.com', 'googlemail.com'], true)) {
                throw new DomainException('Please sign in with a @gmail.com email address.', 422);
            }
        }

        $rawName = trim((string) ($claims['name'] ?? ''));
        $name = $rawName !== '' ? Str::limit($rawName, 150, '') : Str::before($email, '@');

        $rawPicture = trim((string) ($claims['picture'] ?? ''));
        $avatarUrl = ($rawPicture !== '' && Str::startsWith($rawPicture, 'https://') && strlen($rawPicture) <= 500)
            ? $rawPicture
            : null;

        return [
            'sub' => $sub,
            'email' => $email,
            'name' => $name,
            'avatar_url' => $avatarUrl,
            'email_verified' => true,
        ];
    }

    /**
     * Finds or safely links/creates a user for a verified Google identity.
     *
     * @param  array{sub: string, email: string, name: string, avatar_url: ?string}  $profile
     * @return array{user: User, is_new_user: bool}
     */
    public function findOrCreateUser(
        array $profile,
        string $preferredLanguage = 'en',
        string $preferredCurrency = 'USD',
    ): array {
        $lang = $this->normalizeLanguage($preferredLanguage);
        $currency = $this->normalizeCurrency($preferredCurrency);

        return DB::transaction(function () use ($profile, $lang, $currency): array {
            $user = User::where('google_id', $profile['sub'])->first();
            $isNew = false;

            if (! $user) {
                $user = User::whereRaw('LOWER(email) = ?', [$profile['email']])->first();
            }

            if ($user) {
                if ($user->google_id !== null && ! hash_equals($user->google_id, $profile['sub'])) {
                    throw new DomainException(
                        'This email address is already linked to a different Google account.',
                        409
                    );
                }

                if ($user->status !== 'active') {
                    throw new DomainException('Your account is currently '.$user->status.'.', 403);
                }

                $nextProvider = $user->google_id === null && ($user->auth_provider ?? 'local') === 'local'
                    ? 'both'
                    : ($user->auth_provider ?? 'google');

                $updates = [
                    'google_id' => $profile['sub'],
                    'auth_provider' => $nextProvider,
                    'last_login_at' => now(),
                ];
                if ($user->email_verified_at === null) {
                    $updates['email_verified_at'] = now();
                }
                if ($profile['avatar_url'] !== null) {
                    $updates['avatar_url'] = $profile['avatar_url'];
                }
                $user->update($updates);
            } else {
                $isNew = true;
                $user = User::create([
                    'name' => $profile['name'],
                    'email' => $profile['email'],
                    'google_id' => $profile['sub'],
                    'avatar_url' => $profile['avatar_url'],
                    'email_verified_at' => now(),
                    'password' => Str::password(40),
                    'auth_provider' => 'google',
                    'user_type' => 'customer',
                    'status' => 'active',
                    'preferred_language' => $lang,
                    'preferred_currency' => $currency,
                    'last_login_at' => now(),
                ]);

                $customerRole = Role::where('slug', 'customer')->first();
                if ($customerRole) {
                    $user->roles()->syncWithoutDetaching([$customerRole->id]);
                }
            }

            return [
                'user' => $user->fresh('roles.permissions') ?? $user->load('roles.permissions'),
                'is_new_user' => $isNew,
            ];
        });
    }

    /**
     * Stores a short-lived single-use opaque code so bearer tokens never ride in redirect URLs.
     */
    public function issueOneTimeExchangeCode(int $userId, bool $isNewUser): string
    {
        $code = bin2hex(random_bytes(32));
        Cache::put(
            self::EXCHANGE_CACHE_PREFIX.$code,
            [
                'user_id' => $userId,
                'is_new_user' => $isNewUser,
            ],
            now()->addMinutes(2)
        );

        return $code;
    }

    /**
     * Atomically consumes a one-time exchange code issued by `callback`.
     *
     * @return array{user_id: int, is_new_user: bool}|null
     */
    public function consumeOneTimeExchangeCode(string $code): ?array
    {
        $trimmed = trim($code);
        if ($trimmed === '') {
            return null;
        }

        $payload = Cache::pull(self::EXCHANGE_CACHE_PREFIX.$trimmed);

        return is_array($payload) && isset($payload['user_id'])
            ? ['user_id' => (int) $payload['user_id'], 'is_new_user' => (bool) ($payload['is_new_user'] ?? false)]
            : null;
    }

    /**
     * @param  array<string, string>  $params
     */
    public function appendQuery(string $baseUrl, array $params): string
    {
        $separator = str_contains($baseUrl, '?') ? '&' : '?';

        return $baseUrl.$separator.http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    private function resolveJwk(string $kid): ?array
    {
        $keys = $this->fetchJwks(false);
        $found = $this->findKeyById($keys, $kid);
        if ($found !== null) {
            return $found;
        }

        // Refresh once to handle routine Google signing key rotation.
        $refreshed = $this->fetchJwks(true);

        return $this->findKeyById($refreshed, $kid);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function fetchJwks(bool $forceRefresh): array
    {
        if (! $forceRefresh) {
            $cached = Cache::get(self::JWKS_CACHE_KEY);
            if (is_array($cached) && count($cached) > 0) {
                return $cached;
            }
        }

        $response = Http::acceptJson()
            ->timeout((int) config('services.google.timeout_seconds', 15))
            ->get((string) config('services.google.jwks_url'));

        if (! $response->successful()) {
            throw new DomainException('Unable to contact Google identity servers.', 503);
        }

        $keys = $response->json('keys');
        if (! is_array($keys)) {
            throw new DomainException('Invalid signing keys response from Google.', 503);
        }

        Cache::put(self::JWKS_CACHE_KEY, $keys, now()->addHour());

        return $keys;
    }

    /**
     * @param  list<array<string, mixed>>  $keys
     * @return array<string, mixed>|null
     */
    private function findKeyById(array $keys, string $kid): ?array
    {
        foreach ($keys as $key) {
            if (is_array($key) && isset($key['kid']) && hash_equals((string) $key['kid'], $kid)) {
                return $key;
            }
        }

        return null;
    }

    /**
     * Converts an RSA JWK (`kty=RSA`, `n`, `e`) into an X.509 SubjectPublicKeyInfo PEM string.
     *
     * @param  array<string, mixed>  $jwk
     */
    private function rsaJwkToPem(array $jwk): string
    {
        if (($jwk['kty'] ?? '') !== 'RSA' || empty($jwk['n']) || empty($jwk['e'])) {
            throw new DomainException('Invalid Google RSA public key.', 401);
        }

        $modulus = $this->base64UrlDecode((string) $jwk['n']);
        $exponent = $this->base64UrlDecode((string) $jwk['e']);
        if ($modulus === '' || $exponent === '') {
            throw new DomainException('Malformed Google RSA public key parameters.', 401);
        }

        $rsaPublicKey = $this->derSequence(
            $this->derInteger($modulus).$this->derInteger($exponent)
        );
        // OID 1.2.840.113549.1.1.1 (rsaEncryption) + NULL parameters
        $algorithmIdentifier = hex2bin('300d06092a864886f70d0101010500');
        $bitString = "\x03".$this->derLength(strlen($rsaPublicKey) + 1)."\x00".$rsaPublicKey;
        $spki = $this->derSequence($algorithmIdentifier.$bitString);

        return "-----BEGIN PUBLIC KEY-----\n"
            .chunk_split(base64_encode($spki), 64, "\n")
            ."-----END PUBLIC KEY-----\n";
    }

    private function derSequence(string $content): string
    {
        return "\x30".$this->derLength(strlen($content)).$content;
    }

    private function derInteger(string $bytes): string
    {
        if ((ord($bytes[0]) & 0x80) !== 0) {
            $bytes = "\x00".$bytes;
        }

        return "\x02".$this->derLength(strlen($bytes)).$bytes;
    }

    private function derLength(int $length): string
    {
        if ($length < 0x80) {
            return chr($length);
        }

        $packed = ltrim(pack('N', $length), "\x00");

        return chr(0x80 | strlen($packed)).$packed;
    }

    private function normalizeRedirectUri(string $raw): ?string
    {
        $trimmed = trim($raw);
        $parsed = parse_url($trimmed);
        if (! is_array($parsed) || empty($parsed['scheme']) || empty($parsed['host'])) {
            return null;
        }

        $scheme = strtolower($parsed['scheme']);
        if (! in_array($scheme, ['http', 'https', 'novatrend'], true)) {
            return null;
        }

        $host = strtolower($parsed['host']);
        $port = isset($parsed['port']) ? ':'.$parsed['port'] : '';
        $path = isset($parsed['path']) ? rtrim($parsed['path'], '/') : '';

        return "{$scheme}://{$host}{$port}{$path}";
    }

    private function normalizeLanguage(string $lang): string
    {
        return strtolower(trim($lang)) === 'km' ? 'km' : 'en';
    }

    private function normalizeCurrency(string $currency): string
    {
        return strtoupper(trim($currency)) === 'KHR' ? 'KHR' : 'USD';
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder !== 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }

        $decoded = base64_decode(strtr($data, '-_', '+/'), true);

        return $decoded === false ? '' : $decoded;
    }
}
