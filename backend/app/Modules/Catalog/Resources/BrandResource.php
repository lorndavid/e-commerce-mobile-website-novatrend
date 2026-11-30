<?php

namespace App\Modules\Catalog\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BrandResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'logo' => $this->logo_url,
            'country' => $this->country,
            'description' => $this->description,
            'official_website' => $this->official_website,
            'status' => $this->status,
            'products_count' => $this->whenCounted('products'),
        ];
    }
}
