<?php

namespace App\Modules\Orders\Models;

use App\Models\User;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Delivery\Models\Shipment;
use App\Modules\Inventory\Models\StockReservation;
use App\Modules\Payments\Models\Payment;
use App\Modules\Promotions\Models\Coupon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    public const ALLOWED_TRANSITIONS = [
        'pending' => ['confirmed', 'cancelled'],
        'confirmed' => ['processing', 'packed', 'cancelled'],
        'processing' => ['packed', 'cancelled'],
        'packed' => ['shipped', 'cancelled'],
        'shipped' => ['delivered', 'returned'],
        'delivered' => ['returned'],
        'cancelled' => [],
        'returned' => [],
    ];

    protected $fillable = [
        'order_number',
        'idempotency_key',
        'user_id',
        'is_guest',
        'customer_name',
        'customer_email',
        'customer_phone',
        'shipping_address_snapshot',
        'subtotal',
        'discount_total',
        'shipping_fee',
        'grand_total',
        'currency',
        'display_currency',
        'exchange_rate',
        'grand_total_khr',
        'coupon_id',
        'coupon_code_snapshot',
        'delivery_provider_id',
        'delivery_provider_code',
        'delivery_provider_name',
        'tracking_number',
        'payment_method',
        'order_status',
        'payment_status',
        'customer_notes',
        'admin_notes',
        'cancellation_reason',
        'placed_at',
        'confirmed_at',
        'shipped_at',
        'delivered_at',
        'cancelled_at',
        'telegram_messages',
    ];

    protected function casts(): array
    {
        return [
            'is_guest' => 'boolean',
            'shipping_address_snapshot' => 'array',
            'subtotal' => 'decimal:2',
            'discount_total' => 'decimal:2',
            'shipping_fee' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'exchange_rate' => 'decimal:4',
            'grand_total_khr' => 'decimal:0',
            'placed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'telegram_messages' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('id', 'asc');
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(StockReservation::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class)->latestOfMany();
    }

    public function deliveryProvider(): BelongsTo
    {
        return $this->belongsTo(DeliveryProvider::class, 'delivery_provider_id');
    }

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class);
    }

    public function canTransitionTo(string $newStatus): bool
    {
        $allowed = self::ALLOWED_TRANSITIONS[$this->order_status] ?? [];

        return in_array($newStatus, $allowed, true);
    }
}
