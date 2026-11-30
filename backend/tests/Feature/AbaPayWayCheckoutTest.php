<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AbaPayWayCheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);

        config()->set('services.payway.merchant_id', 'ec000002');
        config()->set('services.payway.api_key', 'test_payway_sandbox_api_key');
        config()->set('services.payway.purchase_url', 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase');
        config()->set('services.payway.check_transaction_url', 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2');
        config()->set('services.payway.enable_payment_gate', false);
    }

    public function test_payway_checkout_rejects_placeholder_or_missing_credentials_and_never_leaks_api_key(): void
    {
        config()->set('services.payway.api_key', 'your_payway_sandbox_api_key');

        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $resp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Test Buyer',
            'customer_email' => 'buyer@example.com',
            'shipping_address' => [
                'recipient_name' => 'Test Buyer',
                'recipient_phone' => '+85512999888',
                'address_line_1' => 'Street 51',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'quantity' => 1],
            ],
        ]);

        $resp->assertStatus(422)
            ->assertJsonPath('success', false);
        $this->assertStringNotContainsString('your_payway_sandbox_api_key', $resp->getContent());
    }

    public function test_payway_checkout_builds_server_trusted_totals_base64_items_and_documented_hmac(): void
    {
        Http::fake(); // Must not make live Purchase requests server-to-server

        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();
        // Effective price = 15.50 * 2 = 31.00 + 2.00 shipping = 33.00

        $resp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Sokha Chan',
            'customer_email' => 'sokha@example.com',
            'customer_phone' => '+85512345678',
            'shipping_address' => [
                'recipient_name' => 'Sokha Chan',
                'recipient_phone' => '+85512345678',
                'address_line_1' => 'BKK1 St 51',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'display_currency' => 'USD',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 2],
            ],
            'amount' => '0.01', // tampered client value must be ignored
        ]);

        $resp->assertStatus(201);
        Http::assertNothingSent();

        $instructions = $resp->json('data.payments.0.payment_instructions');
        $fields = $instructions['form_fields'];

        $this->assertSame('https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase', $instructions['purchase_url']);
        $this->assertSame('31.00', $fields['amount']);
        $this->assertSame('2.00', $fields['shipping']);
        $this->assertSame('USD', $fields['currency']);
        $this->assertSame('', $fields['payment_option']);
        $this->assertSame('Sokha', $fields['firstname']);
        $this->assertSame('Chan', $fields['lastname']);
        $this->assertArrayNotHasKey('payment_gate', $fields);
        $this->assertArrayNotHasKey('api_key', $fields);
        $this->assertStringNotContainsString('test_payway_sandbox_api_key', $resp->getContent());

        // Verify Base64-encoded items contain server-trusted product price & quantity
        $decodedItems = json_decode((string) base64_decode((string) $fields['items'], true), true);
        $this->assertIsArray($decodedItems);
        $this->assertSame(2, $decodedItems[0]['quantity']);
        $this->assertEqualsWithDelta(15.50, $decodedItems[0]['price'], 0.001);

        // Verify exact 24-field HMAC-SHA512 signature matches official ABA Purchase order
        $orderedKeys = [
            'req_time',
            'merchant_id',
            'tran_id',
            'amount',
            'items',
            'shipping',
            'firstname',
            'lastname',
            'email',
            'phone',
            'type',
            'payment_option',
            'return_url',
            'cancel_url',
            'continue_success_url',
            'return_deeplink',
            'currency',
            'custom_fields',
            'return_params',
            'payout',
            'lifetime',
            'additional_params',
            'google_pay_token',
            'skip_success_page',
        ];
        $b4hash = '';
        foreach ($orderedKeys as $key) {
            $b4hash .= (string) $fields[$key];
        }
        $expectedHash = base64_encode(hash_hmac('sha512', $b4hash, 'test_payway_sandbox_api_key', true));
        $this->assertSame($expectedHash, $fields['hash']);
    }

    public function test_optional_payment_gate_is_appended_only_when_enabled_and_excluded_from_hmac(): void
    {
        config()->set('services.payway.enable_payment_gate', true);

        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-30ML')->firstOrFail();

        $resp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Dara Kim',
            'customer_email' => 'dara@example.com',
            'shipping_address' => [
                'recipient_name' => 'Dara Kim',
                'recipient_phone' => '+85512888999',
                'address_line_1' => 'Monivong Blvd',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);

        $resp->assertStatus(201);
        $fields = $resp->json('data.payments.0.payment_instructions.form_fields');

        $this->assertSame('0', $fields['payment_gate']);

        $orderedKeys = [
            'req_time',
            'merchant_id',
            'tran_id',
            'amount',
            'items',
            'shipping',
            'firstname',
            'lastname',
            'email',
            'phone',
            'type',
            'payment_option',
            'return_url',
            'cancel_url',
            'continue_success_url',
            'return_deeplink',
            'currency',
            'custom_fields',
            'return_params',
            'payout',
            'lifetime',
            'additional_params',
            'google_pay_token',
            'skip_success_page',
        ];
        $b4hash = '';
        foreach ($orderedKeys as $key) {
            $b4hash .= (string) $fields[$key];
        }
        $expectedHash = base64_encode(hash_hmac('sha512', $b4hash, 'test_payway_sandbox_api_key', true));
        $this->assertSame($expectedHash, $fields['hash']);
    }

    public function test_payway_status_verification_checks_server_api_idempotently_and_enforces_ownership(): void
    {
        Http::fake([
            'checkout-sandbox.payway.com.kh/*' => Http::sequence()
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!'],
                    'data' => [
                        'payment_status_code' => 2,
                        'payment_status' => 'PENDING',
                        'total_amount' => 23.00,
                        'payment_currency' => 'USD',
                    ],
                ], 200)
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!'],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'apv' => '556677',
                        'total_amount' => 23.00,
                        'payment_amount' => 23.00,
                        'payment_currency' => 'USD',
                    ],
                ], 200),
        ]);

        $customer = User::where('email', 'customer@novatrend.local')->firstOrFail();
        $otherUser = User::where('email', '!=', 'customer@novatrend.local')->where('user_type', 'customer')->first();
        $address = $customer->addresses()->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-LRP-UVMUNE400-50ML')->firstOrFail();

        $checkoutResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/checkout', [
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'address_id' => $address->id,
                'payment_method' => 'aba_payway',
                'items' => [
                    ['product_variant_id' => $variant->id, 'quantity' => 1],
                ],
            ]);

        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        // 1. Unauthorized user or unauthenticated guest cannot verify someone else's customer order
        $this->app['auth']->forgetGuards();
        $unauthResp = $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
        ]);
        $unauthResp->assertStatus(403);
        if ($otherUser) {
            $this->actingAs($otherUser, 'sanctum')
                ->postJson('/api/v1/payments/aba-payway/verify', [
                    'order_number' => $orderNumber,
                ])
                ->assertStatus(403);
        }
        Http::assertNothingSent();

        // 2. Pending response keeps order pending
        $pendingResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/payments/aba-payway/verify', [
                'order_number' => $orderNumber,
                'tran_id' => $tranId,
            ]);
        $pendingResp->assertStatus(200)
            ->assertJsonPath('data.state', 'pending')
            ->assertJsonPath('data.payment_status', 'pending');

        // 3. Approved response marks paid, verifying Check Transaction HMAC request was properly signed
        $approvedResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/payments/aba-payway/verify', [
                'order_number' => $orderNumber,
                'tran_id' => $tranId,
            ]);
        $approvedResp->assertStatus(200)
            ->assertJsonPath('data.state', 'approved')
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.apv', '556677');

        Http::assertSent(function ($request) use ($tranId) {
            $data = $request->data();
            $expected = base64_encode(hash_hmac(
                'sha512',
                $data['req_time'].$data['merchant_id'].$data['tran_id'],
                'test_payway_sandbox_api_key',
                true
            ));

            return $data['merchant_id'] === 'ec000002'
                && $data['tran_id'] === $tranId
                && $data['hash'] === $expected;
        });

        // 4. Subsequent verification call is idempotent without firing duplicate remote checks
        $repeatResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/v1/payments/aba-payway/verify', [
                'order_number' => $orderNumber,
                'tran_id' => $tranId,
            ]);
        $repeatResp->assertStatus(200)
            ->assertJsonPath('data.state', 'approved')
            ->assertJsonPath('data.payment_status', 'paid');
        Http::assertSentCount(2);
    }

    public function test_payway_status_verification_surfaces_merchant_profile_and_declined_states(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-30ML')->firstOrFail();

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Guest One',
            'customer_email' => 'guest1@example.com',
            'shipping_address' => [
                'recipient_name' => 'Guest One',
                'recipient_phone' => '+85512555444',
                'address_line_1' => 'Street 63',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        Http::fake([
            'checkout-sandbox.payway.com.kh/*' => Http::sequence()
                ->push([
                    'status' => ['code' => '6', 'message' => 'Invalid currency or merchant configuration'],
                ], 200)
                ->push([
                    'status' => ['code' => 6, 'message' => 'tran_id not found', 'tran_id' => $tranId],
                ], 200)
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 1,
                        'payment_status' => 'DECLINED',
                        'total_amount' => 10.50,
                        'payment_currency' => 'USD',
                    ],
                ], 200),
        ]);

        // Upstream merchant configuration error returns clear 422 message citing ABA support check
        $configErrResp = $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
            'email' => 'guest1@example.com',
        ]);
        $configErrResp->assertStatus(422);
        $this->assertStringContainsString('merchant-profile configuration', $configErrResp->json('message'));

        // Unstarted PayWay transaction ("code":6 "tran_id not found") stays gracefully pending
        $notFoundResp = $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
            'email' => 'guest1@example.com',
        ]);
        $notFoundResp->assertStatus(200)
            ->assertJsonPath('data.state', 'pending')
            ->assertJsonPath('data.payment_status', 'pending');

        // Declined transaction transitions payment & order to failed cleanly
        $declinedResp = $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
            'email' => 'guest1@example.com',
        ]);
        $declinedResp->assertStatus(200)
            ->assertJsonPath('data.state', 'declined')
            ->assertJsonPath('data.payment_status', 'failed');
    }
}
