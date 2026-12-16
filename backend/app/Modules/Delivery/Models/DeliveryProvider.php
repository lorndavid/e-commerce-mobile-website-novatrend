<?php

namespace App\Modules\Delivery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DeliveryProvider extends Model
{
    protected $fillable = [
        'name',
        'code',
        'contact_phone',
        'contact_email',
        'tracking_url_template',
        'integration_status',
        'shipping_fee',
        'estimated_days',
        'description',
        'is_active',
        'configuration_metadata',
    ];

    protected function casts(): array
    {
        return [
            'shipping_fee' => 'decimal:2',
            'is_active' => 'boolean',
            'configuration_metadata' => 'array',
        ];
    }

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class);
    }

    public function formatTrackingUrl(?string $trackingNumber): ?string
    {
        if (! $trackingNumber || ! $this->tracking_url_template) {
            return null;
        }

        return str_replace('{tracking_number}', urlencode($trackingNumber), $this->tracking_url_template);
    }
}
