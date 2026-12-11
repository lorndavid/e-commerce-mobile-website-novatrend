<?php

namespace App\Modules\Shopping\Services;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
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

    /**
     * Decrements or deletes purchased product variants from a cart.
     *
     * @param  array<int, int>  $variantQuantities
     */
    public function removePurchasedItems(Cart $cart, array $variantQuantities): void
    {
        if (empty($variantQuantities)) {
            $cart->items()->delete();

            return;
        }

        $items = $cart->items()->get();
        foreach ($items as $cartItem) {
            $variantId = (int) $cartItem->product_variant_id;
            if (! array_key_exists($variantId, $variantQuantities)) {
                continue;
            }

            $purchasedQty = (int) $variantQuantities[$variantId];
            if ($purchasedQty <= 0) {
                continue;
            }

            if ((int) $cartItem->quantity <= $purchasedQty) {
                $cartItem->delete();
            } else {
                $cartItem->update([
                    'quantity' => (int) $cartItem->quantity - $purchasedQty,
                ]);
            }
        }
    }

    /**
     * Removes purchased order items from the matching user or guest cart once payment succeeds.
     */
    public function clearForOrder(Order $order, ?Payment $payment = null, ?string $guestCartToken = null): void
    {
        $variantQuantities = [];
        $order->loadMissing('items');
        foreach ($order->items as $orderItem) {
            $vid = (int) $orderItem->product_variant_id;
            if ($vid > 0) {
                $variantQuantities[$vid] = ($variantQuantities[$vid] ?? 0) + (int) $orderItem->quantity;
            }
        }

        if (empty($variantQuantities)) {
            return;
        }

        $carts = [];

        $sourceCartId = is_array($payment?->payment_instructions)
            ? ($payment->payment_instructions['source_cart_id'] ?? null)
            : null;
        if (is_numeric($sourceCartId) && (int) $sourceCartId > 0) {
            $bySource = Cart::find((int) $sourceCartId);
            if ($bySource) {
                $carts[$bySource->id] = $bySource;
            }
        }

        if ($order->user_id !== null) {
            $byUser = Cart::where('user_id', $order->user_id)->first();
            if ($byUser) {
                $carts[$byUser->id] = $byUser;
            }
        }

        if ($guestCartToken !== null && trim($guestCartToken) !== '') {
            $byGuest = Cart::where('guest_token', trim($guestCartToken))
                ->whereNull('user_id')
                ->first();
            if ($byGuest) {
                $carts[$byGuest->id] = $byGuest;
            }
        }

        foreach ($carts as $cart) {
            $this->removePurchasedItems($cart, $variantQuantities);
        }
    }
}
