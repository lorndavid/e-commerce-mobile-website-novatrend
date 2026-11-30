<?php

namespace App\Modules\Catalog\Resources;

use App\Modules\Settings\Models\Setting;
use App\Support\Money\MoneyCalculator;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductVariantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $rate = Setting::exchangeRate();
        $effective = $this->effectivePrice();
        $available = $this->availableQuantity();
        $isAdminRoute = $request->is('api/v1/admin/*');

        $data = [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'sku' => $this->sku,
            'barcode' => $this->barcode,
            'variant_name' => $this->variant_name,
            'attributes' => $this->attributes ?? [],
            'selling_price' => MoneyCalculator::normalize($this->selling_price),
            'sale_price' => $this->sale_price !== null ? MoneyCalculator::normalize($this->sale_price) : null,
            'effective_price' => $effective,
            'pricing' => MoneyCalculator::formatPair($effective, $rate),
            'in_stock' => $available > 0,
            'available_quantity' => $available,
            'is_active' => (bool) $this->is_active,
        ];

        if ($isAdminRoute) {
            $data['cost_price'] = MoneyCalculator::normalize($this->cost_price);
            $data['low_stock_threshold'] = (int) $this->low_stock_threshold;
            $data['is_low_stock'] = $available <= $this->low_stock_threshold;
        }

        return $data;
    }
}
