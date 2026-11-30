<?php

namespace App\Modules\Delivery\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Delivery\Models\Shipment;
use App\Modules\Delivery\Services\DeliveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminShipmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Shipment::query()->with(['order', 'provider', 'histories']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('delivery_provider_id')) {
            $query->where('delivery_provider_id', $request->integer('delivery_provider_id'));
        }

        if ($request->filled('tracking_number')) {
            $query->where('tracking_number', 'like', '%' . $request->string('tracking_number')->toString() . '%');
        }

        $shipments = $query->latest('id')->paginate($request->integer('per_page', 20));

        return ApiResponse::success($shipments, 'Shipments retrieved successfully');
    }

    public function store(Request $request, DeliveryService $deliveryService): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'integer', 'exists:orders,id'],
            'delivery_provider_id' => ['required', 'integer', 'exists:delivery_providers,id'],
            'tracking_number' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', 'in:pending,assigned,picked_up,in_transit,out_for_delivery,delivered'],
            'shipping_fee' => ['nullable', 'numeric', 'min:0'],
            'location' => ['nullable', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $shipment = $deliveryService->createShipment($validated, $request->user());

        return ApiResponse::created($shipment, 'Shipment created successfully');
    }

    public function updateStatus(Request $request, Shipment $shipment, DeliveryService $deliveryService): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:pending,assigned,picked_up,in_transit,out_for_delivery,delivered,failed,returned'],
            'tracking_number' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $updated = $deliveryService->updateShipmentStatus(
            $shipment,
            $validated['status'],
            $request->user(),
            $validated['location'] ?? null,
            $validated['notes'] ?? null,
            $validated['tracking_number'] ?? null
        );

        return ApiResponse::success($updated, 'Shipment status updated successfully');
    }
}
