<?php

namespace App\Modules\Orders\Resources;

use App\Support\Money\MoneyCalculator;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'user_id' => $this->user_id,
            'is_guest' => (bool) $this->is_guest,
            'customer' => [
                'name' => $this->customer_name,
                'email' => $this->customer_email,
                'phone' => $this->customer_phone,
            ],
            'shipping_address' => $this->shipping_address_snapshot,
            'financials' => [
                'currency' => $this->currency,
                'display_currency' => $this->display_currency,
                'exchange_rate' => MoneyCalculator::normalize($this->exchange_rate, 4),
                'subtotal' => MoneyCalculator::normalize($this->subtotal),
                'discount_total' => MoneyCalculator::normalize($this->discount_total),
                'shipping_fee' => MoneyCalculator::normalize($this->shipping_fee),
                'grand_total' => MoneyCalculator::normalize($this->grand_total),
                'grand_total_khr' => (string) $this->grand_total_khr,
                'formatted' => MoneyCalculator::formatPair($this->grand_total, $this->exchange_rate),
            ],
            'coupon_code' => $this->coupon_code_snapshot,
            'delivery_provider' => ($this->delivery_provider_id || $this->delivery_provider_code || $this->delivery_provider_name) ? [
                'id' => $this->delivery_provider_id,
                'code' => $this->delivery_provider_code,
                'name' => $this->delivery_provider_name,
                'shipping_fee' => MoneyCalculator::normalize($this->shipping_fee),
                'estimated_days' => $this->relationLoaded('deliveryProvider') ? $this->deliveryProvider?->estimated_days : null,
                'tracking_url_template' => $this->relationLoaded('deliveryProvider') ? $this->deliveryProvider?->tracking_url_template : null,
            ] : null,
            'tracking_number' => $this->tracking_number ?? ($this->relationLoaded('shipments') ? $this->shipments->first()?->tracking_number : null),
            'payment_method' => $this->payment_method,
            'order_status' => $this->order_status,
            'payment_status' => $this->payment_status,
            'customer_notes' => $this->customer_notes,
            'cancellation_reason' => $this->cancellation_reason,
            'placed_at' => $this->placed_at?->toIso8601String(),
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'shipped_at' => $this->shipped_at?->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'items' => $this->whenLoaded('items', function () {
                return $this->items->map(fn ($item) => [
                    'id' => $item->id,
                    'product_id' => $item->product_id,
                    'product_variant_id' => $item->product_variant_id,
                    'product_slug' => $item->relationLoaded('product') ? $item->product?->slug : null,
                    'product_name' => $item->product_name_snapshot,
                    'brand_name' => $item->brand_name_snapshot,
                    'variant_name' => $item->variant_name_snapshot,
                    'sku' => $item->sku_snapshot,
                    'attributes' => $item->attributes_snapshot ?? [],
                    'unit_price' => MoneyCalculator::normalize($item->unit_price),
                    'quantity' => (int) $item->quantity,
                    'line_total' => MoneyCalculator::normalize($item->line_total),
                    'image_url' => self::resolveItemImageUrl($item),
                ]);
            }),
            'payments' => $this->whenLoaded('payments', function () {
                return $this->payments->map(fn ($p) => [
                    'id' => $p->id,
                    'payment_method' => $p->payment_method,
                    'provider' => $p->provider,
                    'amount' => MoneyCalculator::normalize($p->amount),
                    'currency' => $p->currency,
                    'status' => $p->status,
                    'provider_reference' => $p->provider_reference,
                    'has_proof_uploaded' => ! empty($p->proof_file_path),
                    'payment_instructions' => $p->getAttribute('transient_checkout_instructions') ?? $p->payment_instructions,
                    'paid_at' => $p->paid_at?->toIso8601String(),
                    'verified_at' => $p->verified_at?->toIso8601String(),
                    'transactions' => $p->relationLoaded('transactions')
                        ? $p->transactions->map(fn ($tx) => [
                            'id' => $tx->id,
                            'transaction_type' => $tx->transaction_type,
                            'provider_transaction_id' => $tx->provider_transaction_id,
                            'amount' => MoneyCalculator::normalize($tx->amount),
                            'currency' => $tx->currency,
                            'status' => $tx->status,
                            'failure_reason' => $tx->failure_reason,
                            'verified_at' => $tx->verified_at?->toIso8601String(),
                            'created_at' => $tx->created_at?->toIso8601String(),
                        ])
                        : [],
                ]);
            }),
            'shipments' => $this->whenLoaded('shipments', function () {
                return $this->shipments->map(fn ($s) => [
                    'id' => $s->id,
                    'tracking_number' => $s->tracking_number,
                    'status' => $s->status,
                    'provider' => $s->provider ? [
                        'id' => $s->provider->id,
                        'name' => $s->provider->name,
                        'tracking_url' => $s->tracking_url,
                    ] : null,
                    'shipped_at' => $s->shipped_at?->toIso8601String(),
                    'delivered_at' => $s->delivered_at?->toIso8601String(),
                    'histories' => $s->relationLoaded('histories') ? $s->histories : [],
                ]);
            }),
            'status_histories' => $this->whenLoaded('statusHistories'),
        ];
    }

    public static function resolveItemImageUrl(mixed $item): ?string
    {
        if (! $item->relationLoaded('product') || ! $item->product || ! $item->product->relationLoaded('images')) {
            return null;
        }

        $images = $item->product->images;
        if ($images->isEmpty()) {
            return null;
        }

        $variantMatch = $item->product_variant_id
            ? $images->firstWhere('product_variant_id', $item->product_variant_id)
            : null;
        $selected = $variantMatch ?? $images->firstWhere('is_primary', true) ?? $images->first();

        return $selected?->url;
    }
}
