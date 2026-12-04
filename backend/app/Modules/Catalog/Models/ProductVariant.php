<?php

namespace App\Modules\Catalog\Models;

use App\Modules\Inventory\Models\InventoryBatch;
use App\Support\Money\MoneyCalculator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProductVariant extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'product_id',
        'sku',
        'barcode',
        'variant_name',
        'attributes',
        'cost_price',
        'selling_price',
        'sale_price',
        'low_stock_threshold',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'attributes' => 'array',
            'cost_price' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'sale_price' => 'decimal:2',
            'low_stock_threshold' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function batches(): HasMany
    {
        return $this->hasMany(InventoryBatch::class);
    }

    public function activeSellableBatches(): HasMany
    {
        return $this->hasMany(InventoryBatch::class)
            ->where('status', 'active')
            ->whereDate('expiry_date', '>', now()->toDateString())
            ->whereRaw('remaining_quantity > reserved_quantity')
            ->orderBy('expiry_date', 'asc')
            ->orderBy('id', 'asc');
    }

    /**
     * Effective customer selling price (sale_price if active and lower than selling_price, else selling_price).
     */
    public function effectivePrice(): string
    {
        if ($this->sale_price !== null && MoneyCalculator::compare($this->sale_price, '0.00') > 0 && MoneyCalculator::compare($this->sale_price, $this->selling_price) < 0) {
            return MoneyCalculator::normalize($this->sale_price);
        }

        return MoneyCalculator::normalize($this->selling_price);
    }

    /**
     * Total sellable available quantity across all active, non-expired batches.
     */
    public function availableQuantity(): int
    {
        if (array_key_exists('available_stock_sum', $this->attributes)) {
            return max(0, (int) $this->attributes['available_stock_sum']);
        }

        if ($this->relationLoaded('batches')) {
            $today = now()->toDateString();

            return (int) $this->batches
                ->filter(fn (InventoryBatch $batch) => $batch->status === 'active' && $batch->expiry_date->format('Y-m-d') > $today)
                ->sum(fn (InventoryBatch $batch) => max(0, $batch->remaining_quantity - $batch->reserved_quantity));
        }

        $sum = $this->batches()
            ->where('status', 'active')
            ->whereDate('expiry_date', '>', now()->toDateString())
            ->selectRaw('COALESCE(SUM(CAST(remaining_quantity AS SIGNED) - CAST(reserved_quantity AS SIGNED)), 0) as available_qty')
            ->value('available_qty');

        return max(0, (int) $sum);
    }

    public function isLowStock(): bool
    {
        return $this->availableQuantity() <= $this->low_stock_threshold;
    }
}
