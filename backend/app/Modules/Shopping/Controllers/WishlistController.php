<?php

namespace App\Modules\Shopping\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Resources\ProductResource;
use App\Modules\Catalog\Resources\ProductVariantResource;
use App\Modules\Shopping\Models\Wishlist;
use App\Modules\Shopping\Models\WishlistItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WishlistController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $wishlist = Wishlist::firstOrCreate(['user_id' => $request->user()->id]);
        $wishlist->load(['items.product.brand', 'items.product.category', 'items.product.images', 'items.variant.batches']);

        return ApiResponse::success($this->formatWishlist($wishlist), 'Wishlist retrieved successfully');
    }

    public function addItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'product_variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
        ]);

        $wishlist = Wishlist::firstOrCreate(['user_id' => $request->user()->id]);

        WishlistItem::firstOrCreate([
            'wishlist_id' => $wishlist->id,
            'product_id' => $validated['product_id'],
            'product_variant_id' => $validated['product_variant_id'] ?? null,
        ]);

        $wishlist->load(['items.product.brand', 'items.product.category', 'items.product.images', 'items.variant.batches']);

        return ApiResponse::created($this->formatWishlist($wishlist), 'Item added to wishlist');
    }

    public function removeItem(Request $request, int $id): JsonResponse
    {
        $wishlist = Wishlist::firstOrCreate(['user_id' => $request->user()->id]);

        $item = WishlistItem::where('wishlist_id', $wishlist->id)->where('id', $id)->firstOrFail();
        $item->delete();

        $wishlist->load(['items.product.brand', 'items.product.category', 'items.product.images', 'items.variant.batches']);

        return ApiResponse::success($this->formatWishlist($wishlist), 'Item removed from wishlist');
    }

    private function formatWishlist(Wishlist $wishlist): array
    {
        return [
            'id' => $wishlist->id,
            'items' => $wishlist->items->map(fn (WishlistItem $item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'product_variant_id' => $item->product_variant_id,
                'product' => $item->product ? new ProductResource($item->product) : null,
                'variant' => $item->variant ? new ProductVariantResource($item->variant) : null,
                'created_at' => $item->created_at?->toIso8601String(),
            ]),
        ];
    }
}
