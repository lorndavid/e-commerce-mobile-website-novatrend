<?php

namespace App\Modules\Shopping\Resources;

use App\Modules\Settings\Models\Setting;
use App\Support\Money\MoneyCalculator;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $rate = Setting::exchangeRate();
        $subtotal = '0.00';

        $items = $this->items->map(function ($item) use ($rate, &$subtotal) {
            $variant = $item->variant;
            $unitPrice = $variant ? $variant->effectivePrice() : '0.00';
            $lineTotal = MoneyCalculator::mul($unitPrice, $item->quantity);
            $subtotal = MoneyCalculator::add($subtotal, $lineTotal);
            $available = $variant ? $variant->availableQuantity() : 0;

            return [
                'id' => $item->id,
                'product_variant_id' => $item->product_variant_id,
                'quantity' => (int) $item->quantity,
                'unit_price' => $unitPrice,
                'line_total' => $lineTotal,
                'line_pricing' => MoneyCalculator::formatPair($lineTotal, $rate),
                'available_quantity' => $available,
                'has_sufficient_stock' => $available >= $item->quantity,
                'variant' => $variant ? [
                    'id' => $variant->id,
                    'sku' => $variant->sku,
                    'variant_name' => $variant->variant_name,
                    'attributes' => $variant->attributes ?? [],
                    'product' => $variant->product ? [
                        'id' => $variant->product->id,
                        'name' => $variant->product->name,
                        'slug' => $variant->product->slug,
                        'brand_name' => $variant->product->brand?->name,
                        'image_url' => $this->resolveVariantProductImageUrl($variant->product, $variant->id),
                    ] : null,
                ] : null,
            ];
        });

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'guest_token' => $this->guest_token,
            'items_count' => (int) $this->items->sum('quantity'),
            'items' => $items,
            'subtotal' => $subtotal,
            'pricing' => MoneyCalculator::formatPair($subtotal, $rate),
        ];
    }

    private function resolveVariantProductImageUrl(mixed $product, int $variantId): ?string
    {
        if (! $product->relationLoaded('images') || $product->images->isEmpty()) {
            return null;
        }

        $variantMatch = $product->images->firstWhere('product_variant_id', $variantId);
        $selected = $variantMatch ?? $product->images->firstWhere('is_primary', true) ?? $product->images->first();

        return $selected?->url;
    }
}
