<?php

namespace App\Modules\Delivery\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminDeliveryProviderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $providers = DeliveryProvider::query()
            ->withCount('shipments')
            ->orderBy('name')
            ->paginate($request->integer('per_page', 20));

        return ApiResponse::success($providers, 'Delivery providers retrieved successfully');
    }

    public function show(DeliveryProvider $deliveryProvider): JsonResponse
    {
        return ApiResponse::success($deliveryProvider->loadCount('shipments'), 'Delivery provider retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'code' => ['required', 'string', 'max:60', 'unique:delivery_providers,code'],
            'contact_phone' => ['nullable', 'string', 'max:40'],
            'contact_email' => ['nullable', 'email', 'max:150'],
            'tracking_url_template' => ['nullable', 'string', 'max:255'],
            'integration_status' => ['nullable', 'string', 'in:manual,api_ready,active_api'],
            'shipping_fee' => ['nullable', 'numeric', 'min:0'],
            'estimated_days' => ['nullable', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
            'configuration_metadata' => ['nullable', 'array'],
        ]);

        $provider = DeliveryProvider::create($validated);

        AuditLogger::log('delivery_provider.created', "Created delivery provider {$provider->name}", $provider, null, $provider->toArray());

        return ApiResponse::created($provider, 'Delivery provider created successfully');
    }

    public function update(Request $request, DeliveryProvider $deliveryProvider): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'code' => ['sometimes', 'string', 'max:60', Rule::unique('delivery_providers', 'code')->ignore($deliveryProvider->id)],
            'contact_phone' => ['nullable', 'string', 'max:40'],
            'contact_email' => ['nullable', 'email', 'max:150'],
            'tracking_url_template' => ['nullable', 'string', 'max:255'],
            'integration_status' => ['sometimes', 'string', 'in:manual,api_ready,active_api'],
            'shipping_fee' => ['nullable', 'numeric', 'min:0'],
            'estimated_days' => ['nullable', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
            'configuration_metadata' => ['nullable', 'array'],
        ]);

        $old = $deliveryProvider->toArray();
        $deliveryProvider->update($validated);

        AuditLogger::log('delivery_provider.updated', "Updated delivery provider {$deliveryProvider->name}", $deliveryProvider, $old, $deliveryProvider->toArray());

        return ApiResponse::success($deliveryProvider, 'Delivery provider updated successfully');
    }

    public function destroy(DeliveryProvider $deliveryProvider): JsonResponse
    {
        if ($deliveryProvider->shipments()->exists()) {
            return ApiResponse::error('Cannot delete a delivery provider that has associated shipments.', 422);
        }

        AuditLogger::log('delivery_provider.deleted', "Deleted delivery provider {$deliveryProvider->name}", $deliveryProvider, $deliveryProvider->toArray(), null);
        $deliveryProvider->delete();

        return ApiResponse::success(null, 'Delivery provider deleted successfully');
    }
}
