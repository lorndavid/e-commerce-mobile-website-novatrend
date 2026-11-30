<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Suppliers\Models\Supplier;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InventoryBatch extends Model
{
    protected $fillable = [
        'product_variant_id',
        'supplier_id',
        'purchase_receipt_item_id',
        'batch_number',
        'manufacture_date',
        'expiry_date',
        'received_quantity',
        'remaining_quantity',
        'reserved_quantity',
        'unit_cost',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'manufacture_date' => 'date',
            'expiry_date' => 'date',
            'received_quantity' => 'integer',
            'remaining_quantity' => 'integer',
            'reserved_quantity' => 'integer',
            'unit_cost' => 'decimal:2',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function receiptItem(): BelongsTo
    {
        return $this->belongsTo(PurchaseReceiptItem::class, 'purchase_receipt_item_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(StockReservation::class);
    }

    public function getAvailableQuantityAttribute(): int
    {
        if ($this->isExpired() || $this->status !== 'active') {
            return 0;
        }

        return max(0, $this->remaining_quantity - $this->reserved_quantity);
    }

    public function isExpired(): bool
    {
        return $this->expiry_date->format('Y-m-d') <= now()->toDateString();
    }

    public function isNearExpiry(int $warningDays = 90): bool
    {
        if ($this->isExpired()) {
            return false;
        }

        return $this->expiry_date->format('Y-m-d') <= now()->addDays($warningDays)->toDateString();
    }
}
