<?php

namespace App\Modules\Customers\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Address extends Model
{
    protected $fillable = [
        'user_id',
        'label',
        'recipient_name',
        'recipient_phone',
        'recipient_email',
        'address_line_1',
        'address_line_2',
        'commune',
        'district',
        'city_province',
        'postal_code',
        'country',
        'delivery_notes',
        'is_default',
    ];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toSnapshot(): array
    {
        return [
            'label' => $this->label,
            'recipient_name' => $this->recipient_name,
            'recipient_phone' => $this->recipient_phone,
            'recipient_email' => $this->recipient_email,
            'address_line_1' => $this->address_line_1,
            'address_line_2' => $this->address_line_2,
            'commune' => $this->commune,
            'district' => $this->district,
            'city_province' => $this->city_province,
            'postal_code' => $this->postal_code,
            'country' => $this->country,
            'delivery_notes' => $this->delivery_notes,
        ];
    }
}
