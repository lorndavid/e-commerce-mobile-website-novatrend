<?php

namespace App\Modules\Catalog\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'eyebrow' => $this->eyebrow,
            'title' => $this->title,
            'title_km' => $this->title_km,
            'meta_description' => $this->meta_description,
            'content' => $this->content,
            'content_km' => $this->content_km,
            'locale' => $this->locale ?? 'en',
            'is_published' => (bool) $this->is_published,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
