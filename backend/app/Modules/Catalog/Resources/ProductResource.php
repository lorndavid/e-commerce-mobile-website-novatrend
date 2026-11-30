<?php

namespace App\Modules\Catalog\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variants = $this->relationLoaded('activeVariants')
            ? $this->activeVariants
            : ($this->relationLoaded('variants') ? $this->variants : collect());

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'sku' => $this->sku,
            'short_description' => $this->short_description,
            'description' => $this->description,
            'country_of_origin' => $this->country_of_origin,
            'manufacturer' => $this->manufacturer,
            'status' => $this->status,
            'is_featured' => (bool) $this->is_featured,
            'brand' => new BrandResource($this->whenLoaded('brand')),
            'category' => new CategoryResource($this->whenLoaded('category')),
            'details' => $this->whenLoaded('details', function () {
                return [
                    'skin_types' => $this->details->skin_types ?? [],
                    'skin_concerns' => $this->details->skin_concerns ?? [],
                    'benefits' => $this->details->benefits ?? [],
                    'ingredients' => $this->details->ingredients,
                    'how_to_use' => $this->details->how_to_use,
                    'precautions' => $this->details->precautions,
                    'product_origin' => $this->details->product_origin,
                ];
            }),
            'variants' => ProductVariantResource::collection($variants),
            'images' => $this->whenLoaded('images', function () {
                return $this->images->map(fn ($img) => [
                    'id' => $img->id,
                    'product_variant_id' => $img->product_variant_id,
                    'url' => $img->url,
                    'alt_text' => $img->alt_text,
                    'is_primary' => (bool) $img->is_primary,
                    'sort_order' => (int) $img->sort_order,
                ]);
            }),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
