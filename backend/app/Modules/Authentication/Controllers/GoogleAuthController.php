<?php

namespace App\Modules\Authentication\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Models\User;
use App\Modules\Authentication\Requests\GoogleLoginRequest;
use App\Modules\Authentication\Resources\UserResource;
use App\Modules\Authentication\Services\GoogleAuthService;
use App\Modules\Shopping\Services\CartService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class GoogleAuthController extends Controller
{
    public function config(GoogleAuthService $googleAuth): JsonResponse
    {
        return ApiResponse::success(
            $googleAuth->publicConfig(),
            'Google authentication configuration retrieved'
        );
    }

    public function authenticate(
        GoogleLoginRequest $request,
        GoogleAuthService $googleAuth,
        CartService $cartService,
    ): JsonResponse {
        $validated = $request->validated();

        try {
            $profile = $googleAuth->verifyIdToken($validated['id_token']);
            $result = $googleAuth->findOrCreateUser(
                $profile,
                $validated['preferred_language'] ?? 'en',
                $validated['preferred_currency'] ?? 'USD',
            );
        } catch (DomainException $e) {
            $status = in_array($e->getCode(), [401, 403, 409, 422, 503], true) ? $e->getCode() : 422;

            return ApiResponse::error($e->getMessage(), $status);
        }

        /** @var User $user */
        $user = $result['user'];
        $guestCartToken = $validated['guest_cart_token'] ?? $request->header('X-Cart-Token');
        if ($guestCartToken) {
            $cartService->mergeGuestCartIntoUser($guestCartToken, $user);
        }

        $deviceName = $validated['device_name'] ?? 'novatrend-google-client';
        $token = $user->createToken($deviceName)->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'access_token' => $token,
            'token_type' => 'Bearer',
            'is_new_user' => $result['is_new_user'],
        ], $result['is_new_user'] ? 'Account created with Google' : 'Signed in with Google');
    }

    public function redirect(Request $request, GoogleAuthService $googleAuth): RedirectResponse|JsonResponse
    {
        $platform = (string) $request->query('platform', 'web');
        $appRedirect = $googleAuth->resolveAllowedAppRedirect(
            $request->query('redirect_uri'),
            $platform,
        );

        try {
            $authUrl = $googleAuth->buildAuthorizationUrl($appRedirect, [
                'guest_cart_token' => $request->query('guest_cart_token'),
                'preferred_language' => (string) $request->query('preferred_language', 'en'),
                'preferred_currency' => (string) $request->query('preferred_currency', 'USD'),
            ]);
        } catch (DomainException $e) {
            $status = in_array($e->getCode(), [400, 422, 503], true) ? $e->getCode() : 503;
            if ($request->expectsJson()) {
                return ApiResponse::error($e->getMessage(), $status);
            }

            return redirect()->away($googleAuth->appendQuery($appRedirect, [
                'google_error' => 'Google Sign-In is not configured on the server yet.',
            ]));
        }

        return redirect()->away($authUrl);
    }

    public function callback(
        Request $request,
        GoogleAuthService $googleAuth,
        CartService $cartService,
    ): RedirectResponse {
        $stateParam = (string) $request->query('state', '');
        $statePayload = $googleAuth->consumeState($stateParam);
        $fallbackRedirect = $googleAuth->resolveAllowedAppRedirect(null, 'web');

        if ($statePayload === null) {
            return redirect()->away($googleAuth->appendQuery($fallbackRedirect, [
                'google_error' => 'Your Google sign-in session expired. Please try again.',
            ]));
        }

        $appRedirect = (string) ($statePayload['redirect_uri'] ?? $fallbackRedirect);

        if ($request->filled('error')) {
            $reason = $request->query('error') === 'access_denied'
                ? 'Google sign-in was cancelled.'
                : 'Google sign-in could not be completed.';

            return redirect()->away($googleAuth->appendQuery($appRedirect, [
                'google_error' => $reason,
            ]));
        }

        $code = trim((string) $request->query('code', ''));
        $verifier = (string) ($statePayload['code_verifier'] ?? '');
        if ($code === '' || $verifier === '') {
            return redirect()->away($googleAuth->appendQuery($appRedirect, [
                'google_error' => 'Missing Google authorization response. Please try again.',
            ]));
        }

        try {
            $profile = $googleAuth->exchangeAuthorizationCode($code, $verifier);
            $result = $googleAuth->findOrCreateUser(
                $profile,
                (string) ($statePayload['preferred_language'] ?? 'en'),
                (string) ($statePayload['preferred_currency'] ?? 'USD'),
            );

            /** @var User $user */
            $user = $result['user'];
            $guestCartToken = $statePayload['guest_cart_token'] ?? null;
            if (is_string($guestCartToken) && $guestCartToken !== '') {
                $cartService->mergeGuestCartIntoUser($guestCartToken, $user);
            }

            $exchangeCode = $googleAuth->issueOneTimeExchangeCode($user->id, $result['is_new_user']);

            return redirect()->away($googleAuth->appendQuery($appRedirect, [
                'google_code' => $exchangeCode,
            ]));
        } catch (DomainException $e) {
            return redirect()->away($googleAuth->appendQuery($appRedirect, [
                'google_error' => $e->getMessage(),
            ]));
        }
    }

    public function exchange(
        Request $request,
        GoogleAuthService $googleAuth,
        CartService $cartService,
    ): JsonResponse {
        $validated = $request->validate([
            'code' => ['required', 'string', 'min:16', 'max:255'],
            'guest_cart_token' => ['nullable', 'string', 'max:120'],
            'device_name' => ['nullable', 'string', 'max:80'],
        ]);

        $ticket = $googleAuth->consumeOneTimeExchangeCode($validated['code']);
        if ($ticket === null) {
            return ApiResponse::error('Invalid or expired Google sign-in code. Please try again.', 401);
        }

        $user = User::with('roles.permissions')->find($ticket['user_id']);
        if (! $user || $user->status !== 'active') {
            return ApiResponse::error('This account is unavailable.', 403);
        }

        $guestCartToken = $validated['guest_cart_token'] ?? $request->header('X-Cart-Token');
        if ($guestCartToken) {
            $cartService->mergeGuestCartIntoUser($guestCartToken, $user);
        }

        $deviceName = $validated['device_name'] ?? 'novatrend-google-client';
        $token = $user->createToken($deviceName)->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'access_token' => $token,
            'token_type' => 'Bearer',
            'is_new_user' => $ticket['is_new_user'],
        ], $ticket['is_new_user'] ? 'Account created with Google' : 'Signed in with Google');
    }
}
