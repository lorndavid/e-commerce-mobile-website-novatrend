<?php

namespace App\Modules\Inventory\Models;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockMovement extends Model
{
    protected $fillable = [
        'product_variant_id',
        'inventory_batch_id',
        'movement_type',
        'quantity_change',
        'remaining_after',
        'reserved_after',
        'reference_type',
        'reference_id',
        'reason',
        'performed_by',
    ];

    protected function casts(): array
    {
        return [
            'quantity_change' => 'integer',
            'remaining_after' => 'integer',
            'reserved_after' => 'integer',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(InventoryBatch::class, 'inventory_batch_id');
    }

    public function performer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'performed_by');
    }
}
