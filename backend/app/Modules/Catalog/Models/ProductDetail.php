<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductDetail extends Model
{
    protected $fillable = [
        'product_id',
        'skin_types',
        'skin_concerns',
        'benefits',
        'ingredients',
        'how_to_use',
        'precautions',
        'product_origin',
    ];

    protected function casts(): array
    {
        return [
            'skin_types' => 'array',
            'skin_concerns' => 'array',
            'benefits' => 'array',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
