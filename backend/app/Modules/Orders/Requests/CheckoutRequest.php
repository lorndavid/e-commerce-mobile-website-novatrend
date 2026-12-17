<?php

namespace App\Modules\Orders\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'guest_cart_token' => ['nullable', 'string', 'max:100'],

            // Optional direct items array if client submits items directly; otherwise uses active cart
            'items' => ['nullable', 'array', 'min:1'],
            'items.*.product_id' => ['nullable', 'required_without:items.*.product_variant_id', 'integer', 'exists:products,id'],
            'items.*.product_variant_id' => ['nullable', 'required_without:items.*.product_id', 'integer', 'exists:product_variants,id'],
            'items.*.quantity' => ['required_with:items', 'integer', 'min:1', 'max:50'],

            // Customer contact (at least one of email or phone is required)
            'customer_name' => ['required', 'string', 'max:150'],
            'customer_email' => ['nullable', 'required_without:customer_phone', 'email', 'max:150'],
            'customer_phone' => ['nullable', 'required_without:customer_email', 'string', 'max:30'],

            // Either saved address_id or shipping_address object
            'address_id' => ['nullable', 'required_without:shipping_address', 'integer', 'exists:addresses,id'],
            'shipping_address' => ['nullable', 'required_without:address_id', 'array'],
            'shipping_address.recipient_name' => ['required_with:shipping_address', 'string', 'max:120'],
            'shipping_address.recipient_phone' => ['required_with:shipping_address', 'string', 'max:30'],
            'shipping_address.recipient_email' => ['nullable', 'email', 'max:150'],
            'shipping_address.address_line_1' => ['required_with:shipping_address', 'string', 'max:255'],
            'shipping_address.address_line_2' => ['nullable', 'string', 'max:255'],
            'shipping_address.commune' => ['nullable', 'string', 'max:100'],
            'shipping_address.district' => ['nullable', 'string', 'max:100'],
            'shipping_address.city_province' => ['required_with:shipping_address', 'string', 'max:100'],
            'shipping_address.postal_code' => ['nullable', 'string', 'max:20'],
            'shipping_address.country' => ['nullable', 'string', 'max:80'],
            'shipping_address.delivery_notes' => ['nullable', 'string', 'max:500'],

            'payment_method' => ['required', 'string', 'in:aba_payway,bakong_khqr,bank_transfer,cod'],
            'delivery_provider_id' => ['nullable', 'integer', 'exists:delivery_providers,id'],
            'delivery_provider_code' => ['nullable', 'string', 'max:60'],
            'coupon_code' => ['nullable', 'string', 'max:60'],
            'currency' => ['nullable', 'string', 'max:10'],
            'display_currency' => ['nullable', 'string', 'in:USD,KHR'],
            'customer_notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
