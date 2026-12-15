<?php

namespace App\Modules\Catalog\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BannerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'badge_text' => $this->badge_text,
            'subtitle' => $this->subtitle,
            'highlight_text' => $this->highlight_text,
            'image_path' => $this->image_path,
            'image_url' => $this->image_url,
            'link_url' => $this->link_url,
            'cta_label' => $this->cta_label,
            'secondary_cta_label' => $this->secondary_cta_label,
            'secondary_cta_url' => $this->secondary_cta_url,
            'text_alignment' => $this->text_alignment ?? 'left',
            'show_text_overlay' => $this->show_text_overlay ?? true,
            'overlay_opacity' => (int) ($this->overlay_opacity ?? 45),
            'position' => $this->position,
            'sort_order' => (int) $this->sort_order,
            'is_active' => (bool) $this->is_active,
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
        ];
    }
}
