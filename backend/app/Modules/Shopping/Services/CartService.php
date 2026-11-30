<?php

namespace App\Modules\Shopping\Services;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Shopping\Models\Cart;
use App\Modules\Shopping\Models\CartItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CartService
{
    public function resolveCart(Request $request, bool $createIfMissing = true): ?Cart
    {
        $user = $request->user('sanctum');

        if ($user) {
            if ($createIfMissing) {
                return Cart::firstOrCreate(
                    ['user_id' => $user->id],
                    ['currency' => $user->preferred_currency ?? 'USD']
                );
            }

            return Cart::where('user_id', $user->id)->first();
        }

        $guestToken = $request->header('X-Cart-Token') ?? $request->input('guest_cart_token');

        if ($guestToken) {
            $cart = Cart::where('guest_token', $guestToken)->whereNull('user_id')->first();
            if ($cart || ! $createIfMissing) {
                return $cart;
            }

            return Cart::create([
                'guest_token' => $guestToken,
                'currency' => 'USD',
            ]);
        }

        if (! $createIfMissing) {
            return null;
        }

        return Cart::create([
            'guest_token' => (string) Str::uuid(),
            'currency' => 'USD',
        ]);
    }

    /**
     * Safely merges a guest cart into an authenticated customer's cart after login/registration.
     * Caps merged quantities at the currently available non-expired inventory.
     */
    public function mergeGuestCartIntoUser(string $guestToken, User $user): Cart
    {
        return DB::transaction(function () use ($guestToken, $user) {
            $userCart = Cart::firstOrCreate(
                ['user_id' => $user->id],
                ['currency' => $user->preferred_currency ?? 'USD']
            );

            $guestCart = Cart::with('items.variant')
                ->where('guest_token', $guestToken)
                ->whereNull('user_id')
                ->first();

            if (! $guestCart || $guestCart->id === $userCart->id) {
                return $userCart;
            }

            foreach ($guestCart->items as $guestItem) {
                /** @var ProductVariant|null $variant */
                $variant = $guestItem->variant;
                if (! $variant || ! $variant->is_active) {
                    continue;
                }

                $available = $variant->availableQuantity();
                if ($available <= 0) {
                    continue;
                }

                $existing = CartItem::where('cart_id', $userCart->id)
                    ->where('product_variant_id', $variant->id)
                    ->first();

                if ($existing) {
                    $newQty = min($existing->quantity + $guestItem->quantity, $available);
                    $existing->update(['quantity' => $newQty]);
                } else {
                    $newQty = min($guestItem->quantity, $available);
                    CartItem::create([
                        'cart_id' => $userCart->id,
                        'product_variant_id' => $variant->id,
                        'quantity' => $newQty,
                    ]);
                }
            }

            $guestCart->delete();

            return $userCart->fresh(['items.variant.product.brand']);
        });
    }
}
