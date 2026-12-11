<?php

namespace App\Modules\Shopping\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Shopping\Models\CartItem;
use App\Modules\Shopping\Resources\CartResource;
use App\Modules\Shopping\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function show(Request $request, CartService $cartService): JsonResponse
    {
        $cart = $cartService->resolveCart($request, true);
        $cart->load(['items.variant.product.brand', 'items.variant.product.images', 'items.variant.batches']);

        return ApiResponse::success(new CartResource($cart), 'Cart retrieved successfully')
            ->withHeaders($cart->guest_token ? ['X-Cart-Token' => $cart->guest_token] : []);
    }

    public function addItem(Request $request, CartService $cartService): JsonResponse
    {
        $validated = $request->validate([
            'product_variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'quantity' => ['required', 'integer', 'min:1', 'max:50'],
            'guest_cart_token' => ['nullable', 'string', 'max:100'],
        ]);

        $variant = ProductVariant::with(['product', 'batches'])->findOrFail($validated['product_variant_id']);

        if (! $variant->is_active || ! $variant->product || $variant->product->status !== 'active') {
            return ApiResponse::error('This product variant is currently unavailable.', 422);
        }

        $cart = $cartService->resolveCart($request, true);

        $existingItem = CartItem::where('cart_id', $cart->id)
            ->where('product_variant_id', $variant->id)
            ->first();

        $newQuantity = ($existingItem ? $existingItem->quantity : 0) + (int) $validated['quantity'];
        $available = $variant->availableQuantity();

        if ($available < $newQuantity) {
            return ApiResponse::error(
                "Insufficient available stock. Only {$available} unit(s) available.",
                422
            );
        }

        if ($existingItem) {
            $existingItem->update(['quantity' => $newQuantity]);
        } else {
            CartItem::create([
                'cart_id' => $cart->id,
                'product_variant_id' => $variant->id,
                'quantity' => $newQuantity,
            ]);
        }

        $cart->load(['items.variant.product.brand', 'items.variant.product.images', 'items.variant.batches']);

        return ApiResponse::success(new CartResource($cart), 'Item added to cart')
            ->withHeaders($cart->guest_token ? ['X-Cart-Token' => $cart->guest_token] : []);
    }

    public function updateItem(Request $request, int $id, CartService $cartService): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ]);

        $cart = $cartService->resolveCart($request, false);
        if (! $cart) {
            return ApiResponse::error('Cart not found.', 404);
        }

        $item = CartItem::with(['variant.batches'])
            ->where('cart_id', $cart->id)
            ->where('id', $id)
            ->firstOrFail();

        $available = $item->variant ? $item->variant->availableQuantity() : 0;
        if ($available < $validated['quantity']) {
            return ApiResponse::error(
                "Insufficient available stock. Only {$available} unit(s) available.",
                422
            );
        }

        $item->update(['quantity' => $validated['quantity']]);
        $cart->load(['items.variant.product.brand', 'items.variant.product.images', 'items.variant.batches']);

        return ApiResponse::success(new CartResource($cart), 'Cart item updated')
            ->withHeaders($cart->guest_token ? ['X-Cart-Token' => $cart->guest_token] : []);
    }

    public function removeItem(Request $request, int $id, CartService $cartService): JsonResponse
    {
        $cart = $cartService->resolveCart($request, false);
        if (! $cart) {
            return ApiResponse::error('Cart not found.', 404);
        }

        $item = CartItem::where('cart_id', $cart->id)->where('id', $id)->firstOrFail();
        $item->delete();

        $cart->load(['items.variant.product.brand', 'items.variant.product.images', 'items.variant.batches']);

        return ApiResponse::success(new CartResource($cart), 'Cart item removed')
            ->withHeaders($cart->guest_token ? ['X-Cart-Token' => $cart->guest_token] : []);
    }
}
