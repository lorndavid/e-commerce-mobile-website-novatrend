<?php

namespace App\Modules\Suppliers\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Settings\Services\AuditLogger;
use App\Modules\Suppliers\Models\Supplier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminSupplierController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Supplier::query();

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('search')) {
            $term = '%' . $request->string('search')->toString() . '%';
            $query->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('code', 'like', $term));
        }

        $suppliers = $query->orderBy('name')->paginate($request->integer('per_page', 20));

        return ApiResponse::success($suppliers, 'Suppliers retrieved successfully');
    }

    public function show(Supplier $supplier): JsonResponse
    {
        return ApiResponse::success($supplier, 'Supplier retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'code' => ['required', 'string', 'max:60', 'unique:suppliers,code'],
            'contact_person' => ['nullable', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:40'],
            'country' => ['required', 'string', 'max:100'],
            'address' => ['nullable', 'string'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
            'notes' => ['nullable', 'string'],
        ]);

        $supplier = Supplier::create($validated);

        AuditLogger::log('supplier.created', "Created supplier {$supplier->name}", $supplier, null, $supplier->toArray());

        return ApiResponse::created($supplier, 'Supplier created successfully');
    }

    public function update(Request $request, Supplier $supplier): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:160'],
            'code' => ['sometimes', 'string', 'max:60', Rule::unique('suppliers', 'code')->ignore($supplier->id)],
            'contact_person' => ['nullable', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:40'],
            'country' => ['sometimes', 'string', 'max:100'],
            'address' => ['nullable', 'string'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
            'notes' => ['nullable', 'string'],
        ]);

        $old = $supplier->toArray();
        $supplier->update($validated);

        AuditLogger::log('supplier.updated', "Updated supplier {$supplier->name}", $supplier, $old, $supplier->toArray());

        return ApiResponse::success($supplier, 'Supplier updated successfully');
    }

    public function destroy(Supplier $supplier): JsonResponse
    {
        if ($supplier->purchaseReceipts()->exists()) {
            return ApiResponse::error('Cannot delete a supplier with existing purchase receipts.', 422);
        }

        AuditLogger::log('supplier.deleted', "Deleted supplier {$supplier->name}", $supplier, $supplier->toArray(), null);
        $supplier->delete();

        return ApiResponse::success(null, 'Supplier deleted successfully');
    }
}
