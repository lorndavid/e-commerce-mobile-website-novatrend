<?php

namespace App\Modules\Promotions\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminCouponController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Coupon::query()->withCount('usages');

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $coupons = $query->latest('id')->paginate($request->integer('per_page', 20));

        return ApiResponse::success($coupons, 'Coupons retrieved successfully');
    }

    public function show(Coupon $coupon): JsonResponse
    {
        return ApiResponse::success($coupon->loadCount('usages'), 'Coupon retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:60', 'unique:coupons,code'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'discount_type' => ['required', 'string', 'in:fixed,percentage'],
            'discount_value' => ['required', 'numeric', 'min:0.01'],
            'max_discount_amount' => ['nullable', 'numeric', 'min:0.01'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_customer_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        if ($validated['discount_type'] === 'percentage' && $validated['discount_value'] > 100) {
            return ApiResponse::error('Percentage discount cannot exceed 100%.', 422);
        }

        $validated['code'] = strtoupper(trim($validated['code']));
        $validated['min_order_amount'] = $validated['min_order_amount'] ?? '0.00';
        $validated['per_customer_limit'] = $validated['per_customer_limit'] ?? 1;
        $validated['is_active'] = $validated['is_active'] ?? true;

        $coupon = Coupon::create($validated);

        AuditLogger::log('coupon.created', "Created coupon {$coupon->code}", $coupon, null, $coupon->toArray());

        return ApiResponse::created($coupon, 'Coupon created successfully');
    }

    public function update(Request $request, Coupon $coupon): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'string', 'max:60', Rule::unique('coupons', 'code')->ignore($coupon->id)],
            'name' => ['sometimes', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'discount_type' => ['sometimes', 'string', 'in:fixed,percentage'],
            'discount_value' => ['sometimes', 'numeric', 'min:0.01'],
            'max_discount_amount' => ['nullable', 'numeric', 'min:0.01'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_customer_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        if (isset($validated['code'])) {
            $validated['code'] = strtoupper(trim($validated['code']));
        }

        $old = $coupon->toArray();
        $coupon->update($validated);

        AuditLogger::log('coupon.updated', "Updated coupon {$coupon->code}", $coupon, $old, $coupon->toArray());

        return ApiResponse::success($coupon, 'Coupon updated successfully');
    }

    public function destroy(Coupon $coupon): JsonResponse
    {
        AuditLogger::log('coupon.deleted', "Deleted coupon {$coupon->code}", $coupon, $coupon->toArray(), null);
        $coupon->delete();

        return ApiResponse::success(null, 'Coupon deleted successfully');
    }
}
