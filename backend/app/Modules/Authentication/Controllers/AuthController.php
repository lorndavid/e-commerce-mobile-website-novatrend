<?php

namespace App\Modules\Authentication\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Models\User;
use App\Modules\Authentication\Models\Role;
use App\Modules\Authentication\Requests\ForgotPasswordRequest;
use App\Modules\Authentication\Requests\LoginRequest;
use App\Modules\Authentication\Requests\RegisterRequest;
use App\Modules\Authentication\Requests\ResetPasswordRequest;
use App\Modules\Authentication\Resources\UserResource;
use App\Modules\Shopping\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(RegisterRequest $request, CartService $cartService): JsonResponse
    {
        $validated = $request->validated();

        $user = DB::transaction(function () use ($validated) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'password' => $validated['password'],
                'user_type' => 'customer',
                'status' => 'active',
                'preferred_language' => $validated['preferred_language'] ?? 'en',
                'preferred_currency' => $validated['preferred_currency'] ?? 'USD',
                'last_login_at' => now(),
            ]);

            $customerRole = Role::where('slug', 'customer')->first();
            if ($customerRole) {
                $user->roles()->syncWithoutDetaching([$customerRole->id]);
            }

            return $user;
        });

        $guestCartToken = $validated['guest_cart_token'] ?? $request->header('X-Cart-Token');
        if ($guestCartToken) {
            $cartService->mergeGuestCartIntoUser($guestCartToken, $user);
        }

        $user->load('roles.permissions');
        $token = $user->createToken('novatrend-client')->plainTextToken;

        return ApiResponse::created([
            'user' => new UserResource($user),
            'access_token' => $token,
            'token_type' => 'Bearer',
        ], 'Customer registered successfully');
    }

    public function login(LoginRequest $request, CartService $cartService): JsonResponse
    {
        $identifier = $request->identifier();
        $throttleKey = 'login:' . Str::lower($identifier) . '|' . $request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);
            return ApiResponse::error("Too many login attempts. Please try again in {$seconds} seconds.", 429);
        }

        $user = User::where('email', $identifier)
            ->orWhere('phone', $identifier)
            ->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            RateLimiter::hit($throttleKey, 60);
            return ApiResponse::error('Invalid login credentials.', 401);
        }

        if ($user->status !== 'active') {
            return ApiResponse::error('Your account is currently ' . $user->status . '.', 403);
        }

        RateLimiter::clear($throttleKey);

        $user->update(['last_login_at' => now()]);
        $user->load('roles.permissions');

        $guestCartToken = $request->input('guest_cart_token') ?? $request->header('X-Cart-Token');
        if ($guestCartToken) {
            $cartService->mergeGuestCartIntoUser($guestCartToken, $user);
        }

        $deviceName = $request->input('device_name', 'novatrend-client');
        $token = $user->createToken($deviceName)->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'access_token' => $token,
            'token_type' => 'Bearer',
        ], 'Logged in successfully');
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
        }

        return ApiResponse::success(null, 'Logged out successfully');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('roles.permissions');

        return ApiResponse::success(new UserResource($user), 'Authenticated user profile retrieved');
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $email = $request->validated('email');
        $user = User::where('email', $email)->first();

        if ($user) {
            $plainToken = Str::random(64);
            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $email],
                [
                    'token' => Hash::make($plainToken),
                    'created_at' => now(),
                ]
            );
        }

        return ApiResponse::success(
            null,
            'If an account exists for that email address, a password reset link has been generated.'
        );
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $record = DB::table('password_reset_tokens')
            ->where('email', $validated['email'])
            ->first();

        if (! $record || ! Hash::check($validated['token'], $record->token)) {
            return ApiResponse::error('Invalid or expired password reset token.', 422);
        }

        if (now()->diffInMinutes($record->created_at) > 60) {
            DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();
            return ApiResponse::error('Password reset token has expired.', 422);
        }

        $user = User::where('email', $validated['email'])->firstOrFail();
        $user->update(['password' => $validated['password']]);
        $user->tokens()->delete();

        DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();

        return ApiResponse::success(null, 'Password has been reset successfully.');
    }
}
