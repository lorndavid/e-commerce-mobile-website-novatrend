<?php

namespace App\Modules\Promotions\Services;

use App\Models\User;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponUsage;
use App\Support\Money\MoneyCalculator;
use DomainException;

class CouponService
{
    /**
     * Validates a coupon code against subtotal, schedule, global usage limit, and per-customer limit.
     *
     * @return array{coupon: Coupon, discount_amount: string}
     */
    public function validateAndCalculate(
        string $code,
        string $subtotal,
        ?User $user = null,
        ?string $customerEmail = null,
        ?string $customerPhone = null,
        bool $lockForUpdate = false
    ): array {
        $normalizedCode = strtoupper(trim($code));
        $query = Coupon::where('code', $normalizedCode);
        if ($lockForUpdate) {
            $query->lockForUpdate();
        }

        /** @var Coupon|null $coupon */
        $coupon = $query->first();

        if (! $coupon || ! $coupon->is_active) {
            throw new DomainException("Coupon code '{$code}' is invalid or inactive.");
        }

        $now = now();
        if ($coupon->starts_at && $coupon->starts_at->isFuture()) {
            throw new DomainException("Coupon code '{$coupon->code}' is not active yet.");
        }

        if ($coupon->ends_at && $coupon->ends_at->isPast()) {
            throw new DomainException("Coupon code '{$coupon->code}' has expired.");
        }

        if ($coupon->usage_limit !== null && $coupon->used_count >= $coupon->usage_limit) {
            throw new DomainException("Coupon code '{$coupon->code}' has reached its maximum usage limit.");
        }

        if (MoneyCalculator::compare($subtotal, $coupon->min_order_amount) < 0) {
            throw new DomainException(
                "Coupon '{$coupon->code}' requires a minimum order subtotal of \${$coupon->min_order_amount}."
            );
        }

        if ($coupon->per_customer_limit !== null) {
            $customerUsages = CouponUsage::where('coupon_id', $coupon->id)
                ->where(function ($q) use ($user, $customerEmail, $customerPhone) {
                    if ($user) {
                        $q->orWhere('user_id', $user->id);
                    }
                    if ($customerEmail) {
                        $q->orWhere('customer_email', $customerEmail);
                    }
                    if ($customerPhone) {
                        $q->orWhere('customer_phone', $customerPhone);
                    }
                })
                ->count();

            if ($customerUsages >= $coupon->per_customer_limit) {
                throw new DomainException("You have already reached the usage limit for coupon '{$coupon->code}'.");
            }
        }

        if ($coupon->discount_type === 'percentage') {
            $discount = MoneyCalculator::percentage($subtotal, $coupon->discount_value);
            if ($coupon->max_discount_amount !== null && MoneyCalculator::compare($discount, $coupon->max_discount_amount) > 0) {
                $discount = MoneyCalculator::normalize($coupon->max_discount_amount);
            }
        } else {
            $discount = MoneyCalculator::normalize($coupon->discount_value);
        }

        // Discount cannot exceed order subtotal
        if (MoneyCalculator::compare($discount, $subtotal) > 0) {
            $discount = MoneyCalculator::normalize($subtotal);
        }

        return [
            'coupon' => $coupon,
            'discount_amount' => $discount,
        ];
    }

    public function recordUsage(Coupon $coupon, Order $order, string $discountAmount): CouponUsage
    {
        $coupon->increment('used_count');

        return CouponUsage::create([
            'coupon_id' => $coupon->id,
            'order_id' => $order->id,
            'user_id' => $order->user_id,
            'customer_email' => $order->customer_email,
            'customer_phone' => $order->customer_phone,
            'discount_amount' => $discountAmount,
            'used_at' => now(),
        ]);
    }
}
