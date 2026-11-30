<?php

namespace App\Modules\Customers\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Customers\Models\Address;
use App\Modules\Customers\Requests\AddressRequest;
use App\Modules\Customers\Resources\AddressResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class AddressController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $addresses = $request->user()
            ->addresses()
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get();

        return ApiResponse::success(
            AddressResource::collection($addresses),
            'Addresses retrieved successfully'
        );
    }

    public function store(AddressRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $address = DB::transaction(function () use ($user, $validated) {
            $hasExisting = $user->addresses()->exists();
            $isDefault = (bool) ($validated['is_default'] ?? ! $hasExisting);

            if ($isDefault) {
                $user->addresses()->update(['is_default' => false]);
            }

            return $user->addresses()->create(array_merge($validated, [
                'country' => $validated['country'] ?? 'Cambodia',
                'is_default' => $isDefault,
            ]));
        });

        return ApiResponse::created(new AddressResource($address), 'Address created successfully');
    }

    public function update(AddressRequest $request, Address $address): JsonResponse
    {
        Gate::authorize('update', $address);

        $user = $request->user();
        $validated = $request->validated();

        DB::transaction(function () use ($user, $address, $validated) {
            if (! empty($validated['is_default'])) {
                $user->addresses()->where('id', '!=', $address->id)->update(['is_default' => false]);
            }

            $address->update($validated);
        });

        return ApiResponse::success(new AddressResource($address->fresh()), 'Address updated successfully');
    }

    public function destroy(Request $request, Address $address): JsonResponse
    {
        Gate::authorize('delete', $address);

        $wasDefault = $address->is_default;
        $address->delete();

        if ($wasDefault) {
            $next = $request->user()->addresses()->latest('id')->first();
            $next?->update(['is_default' => true]);
        }

        return ApiResponse::success(null, 'Address deleted successfully');
    }
}
