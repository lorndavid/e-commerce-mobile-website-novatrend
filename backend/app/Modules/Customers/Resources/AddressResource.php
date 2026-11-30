<?php

namespace App\Modules\Customers\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AddressResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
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
            'is_default' => (bool) $this->is_default,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
