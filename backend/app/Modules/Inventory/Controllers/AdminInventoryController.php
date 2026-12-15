<?php

namespace App\Modules\Inventory\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Inventory\Models\InventoryBatch;
use App\Modules\Inventory\Models\PurchaseReceipt;
use App\Modules\Inventory\Models\StockMovement;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Settings\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminInventoryController extends Controller
{
    public function overview(InventoryService $inventoryService): JsonResponse
    {
        return ApiResponse::success(
            $inventoryService->getOverviewMetrics(),
            'Inventory overview retrieved successfully'
        );
    }

    public function batches(Request $request): JsonResponse
    {
        $query = InventoryBatch::query()->with(['variant.product.brand', 'supplier']);
        $warningDays = Setting::expiryWarningDays();
        $today = now()->toDateString();

        if ($request->filled('product_variant_id')) {
            $query->where('product_variant_id', $request->integer('product_variant_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->boolean('near_expiry')) {
            $query->whereDate('expiry_date', '>', $today)
                ->whereDate('expiry_date', '<=', now()->addDays($warningDays)->toDateString())
                ->where('remaining_quantity', '>', 0);
        }

        if ($request->boolean('expired')) {
            $query->whereDate('expiry_date', '<=', $today);
        }

        if ($request->filled('expiry_days')) {
            $days = max(1, min(365, $request->integer('expiry_days')));
            $query->whereDate('expiry_date', '>', $today)
                ->whereDate('expiry_date', '<=', now()->addDays($days)->toDateString())
                ->where('remaining_quantity', '>', 0);
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(function ($q) use ($term) {
                $q->where('batch_number', 'like', $term)
                    ->orWhereHas('variant', fn ($v) => $v->where('sku', 'like', $term)->orWhere('variant_name', 'like', $term))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', $term));
            });
        }

        $batches = $query->orderBy('expiry_date', 'asc')->paginate($request->integer('per_page', 20));

        return ApiResponse::success($batches, 'Inventory batches retrieved successfully');
    }

    public function movements(Request $request): JsonResponse
    {
        $query = StockMovement::query()->with(['variant.product', 'batch', 'performer']);

        if ($request->filled('product_variant_id')) {
            $query->where('product_variant_id', $request->integer('product_variant_id'));
        }

        if ($request->filled('inventory_batch_id')) {
            $query->where('inventory_batch_id', $request->integer('inventory_batch_id'));
        }

        if ($request->filled('movement_type')) {
            $query->where('movement_type', $request->string('movement_type'));
        }

        $movements = $query->latest('id')->paginate($request->integer('per_page', 25));

        return ApiResponse::success($movements, 'Stock movements retrieved successfully');
    }

    public function adjust(Request $request, InventoryService $inventoryService): JsonResponse
    {
        $validated = $request->validate([
            'inventory_batch_id' => ['required', 'integer', 'exists:inventory_batches,id'],
            'quantity_change' => ['required', 'integer', 'not_in:0'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        $batch = $inventoryService->adjustBatchStock(
            (int) $validated['inventory_batch_id'],
            (int) $validated['quantity_change'],
            $validated['reason'],
            $request->user()
        );

        return ApiResponse::success($batch, 'Inventory batch adjusted successfully');
    }

    public function purchaseReceipts(Request $request): JsonResponse
    {
        $query = PurchaseReceipt::query()
            ->with(['supplier', 'creator', 'confirmer', 'items.variant.product']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $receipts = $query->latest('id')->paginate($request->integer('per_page', 20));

        return ApiResponse::success($receipts, 'Purchase receipts retrieved successfully');
    }

    public function storePurchaseReceipt(Request $request, InventoryService $inventoryService): JsonResponse
    {
        $validated = $request->validate([
            'supplier_id' => ['required', 'integer', 'exists:suppliers,id'],
            'receipt_number' => ['required', 'string', 'max:80', 'unique:purchase_receipts,receipt_number'],
            'reference_invoice' => ['nullable', 'string', 'max:100'],
            'received_date' => ['required', 'date'],
            'currency' => ['nullable', 'string', 'in:USD'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.batch_number' => ['required', 'string', 'max:100'],
            'items.*.manufacture_date' => ['nullable', 'date'],
            'items.*.expiry_date' => ['required', 'date', 'after:today'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_cost' => ['required', 'numeric', 'min:0'],
        ]);

        $receipt = $inventoryService->createDraftPurchaseReceipt($validated, $request->user());

        return ApiResponse::created($receipt, 'Draft purchase receipt created successfully');
    }

    public function confirmPurchaseReceipt(
        Request $request,
        PurchaseReceipt $purchaseReceipt,
        InventoryService $inventoryService
    ): JsonResponse {
        $confirmed = $inventoryService->confirmPurchaseReceipt($purchaseReceipt, $request->user());

        return ApiResponse::success($confirmed, 'Purchase receipt confirmed and inventory batches updated');
    }
}
