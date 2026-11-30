<?php

namespace App\Http\Middleware;

use App\Http\Responses\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return ApiResponse::error('Unauthenticated.', 401);
        }

        if ($user->status !== 'active') {
            return ApiResponse::error('Your account is inactive or suspended.', 403);
        }

        if ($user->user_type !== 'staff' && ! $user->hasAnyStaffRole()) {
            return ApiResponse::error('Forbidden. Administrative access required.', 403);
        }

        return $next($request);
    }
}
