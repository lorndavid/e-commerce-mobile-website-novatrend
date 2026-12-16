<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Payments\Models\PaymentTransaction;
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
        config()->set('services.payway.enabled_currencies', ['USD']);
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
        // Effective price = 15.50 * 2 = 31.00 + 1.50 shipping = 32.50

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
        $this->assertSame('1.50', $fields['shipping']);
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
                        'total_amount' => 22.50,
                        'payment_currency' => 'USD',
                    ],
                ], 200)
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!'],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'apv' => '556677',
                        'total_amount' => 22.50,
                        'payment_amount' => 22.50,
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
                    'status' => ['code' => '8', 'message' => 'Invalid merchant profile'],
                ], 200)
                ->push([
                    'status' => ['code' => 6, 'message' => 'Transaction not found', 'tran_id' => $tranId],
                ], 200)
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 3,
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

    public function test_payway_prepare_endpoint_enforces_ownership_returns_signed_fields_and_never_calls_purchase_server_to_server(): void
    {
        Http::fake(); // Hosted-plugin flow must never call Purchase API server-to-server

        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Sophea Lim',
            'customer_email' => 'sophea@example.com',
            'customer_phone' => '+85512777666',
            'shipping_address' => [
                'recipient_name' => 'Sophea Lim',
                'recipient_phone' => '+85512777666',
                'address_line_1' => 'Street 240',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 2],
            ],
        ]);

        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        Http::assertNothingSent();

        // Unauthorized guest without matching email/phone is rejected with 403
        $this->postJson('/api/v1/payments/aba-payway/prepare', [
            'order_number' => $orderNumber,
        ])->assertStatus(403);

        config()->set('services.payway.enable_payment_gate', true);

        $prepareResp = $this->postJson('/api/v1/payments/aba-payway/prepare', [
            'order_number' => $orderNumber,
            'email' => 'sophea@example.com',
        ]);

        $prepareResp->assertStatus(200)
            ->assertJsonPath('data.order_number', $orderNumber)
            ->assertJsonPath('data.purchase_url', 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase')
            ->assertJsonPath('data.form_fields.amount', '31.00')
            ->assertJsonPath('data.form_fields.shipping', '1.50')
            ->assertJsonPath('data.form_fields.currency', 'USD')
            ->assertJsonPath('data.form_fields.payment_option', '')
            ->assertJsonPath('data.form_fields.payment_gate', '0');

        Http::assertNothingSent();

        $this->assertArrayNotHasKey('api_key', $prepareResp->json('data.form_fields'));
        $this->assertStringNotContainsString('test_payway_sandbox_api_key', $prepareResp->getContent());

        // Ensure transaction metadata in DB never logs merchant_id or api_key
        $this->assertDatabaseMissing('payment_transactions', [
            'order_id' => $checkoutResp->json('data.id'),
            'status' => 'failed',
        ]);
        $tx = PaymentTransaction::where('order_id', $checkoutResp->json('data.id'))
            ->latest('id')
            ->firstOrFail();
        $metaJson = (string) json_encode($tx->payload_metadata);
        $this->assertStringNotContainsString('ec000002', $metaJson);
        $this->assertStringNotContainsString('test_payway_sandbox_api_key', $metaJson);
    }

    public function test_end_to_end_hosted_payway_payment_updates_admin_dashboard_orders_payments_and_audit_logs(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();
        $superAdmin = User::where('email', 'admin@novatrend.local')->firstOrFail();

        // 1. Customer places ABA PayWay order (no server-to-server Purchase call)
        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Vicheka Sok',
            'customer_email' => 'vicheka@example.com',
            'customer_phone' => '+85512333444',
            'shipping_address' => [
                'recipient_name' => 'Vicheka Sok',
                'recipient_phone' => '+85512333444',
                'address_line_1' => 'Street 310, BKK1',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 2],
            ],
        ]);
        $checkoutResp->assertStatus(201);
        $orderId = $checkoutResp->json('data.id');
        $orderNumber = $checkoutResp->json('data.order_number');
        $paymentId = $checkoutResp->json('data.payments.0.id');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        Http::fake([
            'checkout-sandbox.payway.com.kh/*' => Http::sequence()
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 2,
                        'payment_status' => 'PENDING',
                        'total_amount' => 32.50,
                        'payment_amount' => 0,
                        'payment_currency' => '',
                        'apv' => '',
                    ],
                ], 200)
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'apv' => 'APV-778899',
                        'total_amount' => 32.50,
                        'payment_amount' => 32.50,
                        'payment_currency' => 'USD',
                    ],
                ], 200),
        ]);

        // 2. Admin sees pending ABA PayWay session on Dashboard & checks live status while still PENDING
        $dashBefore = $this->actingAs($superAdmin, 'sanctum')->getJson('/api/v1/admin/dashboard');
        $dashBefore->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, (int) $dashBefore->json('data.summary.pending_aba_payments_count'));
        $this->assertSame($orderNumber, $dashBefore->json('data.pending_aba_payments.0.order_number'));
        $this->assertSame($tranId, $dashBefore->json('data.pending_aba_payments.0.provider_reference'));
        $this->assertStringNotContainsString('test_payway_sandbox_api_key', json_encode($dashBefore->json()));
        $this->assertStringNotContainsString('form_fields', json_encode($dashBefore->json()));

        $syncPending = $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/sync-payway");
        $syncPending->assertStatus(200)
            ->assertJsonPath('data.verification.state', 'pending')
            ->assertJsonPath('data.payment.status', 'pending');

        // 3. Customer completes hosted PayWay flow -> Storefront or Admin verifies -> APPROVED
        $syncApproved = $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/sync-payway");
        $syncApproved->assertStatus(200)
            ->assertJsonPath('data.verification.state', 'approved')
            ->assertJsonPath('data.verification.apv', 'APV-778899')
            ->assertJsonPath('data.payment.status', 'paid');

        // 4. Admin Dashboard reflects paid revenue, recent_paid_payments with APV, and payment.payway_paid audit log
        $dashAfter = $this->actingAs($superAdmin, 'sanctum')->getJson('/api/v1/admin/dashboard');
        $dashAfter->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, (int) $dashAfter->json('data.summary.paid_aba_orders_count'));
        $this->assertSame($orderNumber, $dashAfter->json('data.recent_paid_payments.0.order_number'));
        $this->assertSame('APV-778899', $dashAfter->json('data.recent_paid_payments.0.apv'));
        $this->assertSame('payment.payway_paid', $dashAfter->json('data.recent_activity_logs.0.action'));

        // 5. Admin Order Detail shows paid status, APV, transaction callback history, and order timeline entry
        $adminOrder = $this->actingAs($superAdmin, 'sanctum')->getJson("/api/v1/admin/orders/{$orderId}");
        $adminOrder->assertStatus(200)
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.payments.0.payment_instructions.apv', 'APV-778899');
        $this->assertNotEmpty($adminOrder->json('data.payments.0.transactions'));
        $timelineComments = collect($adminOrder->json('data.status_histories'))->pluck('comment')->implode(' | ');
        $this->assertStringContainsString('ABA PayWay payment verified', $timelineComments);
    }

    public function test_payway_rejects_unsupported_currency_never_persists_credentials_and_enforces_narrow_cors(): void
    {
        Http::fake();

        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        // 1. Unsupported settlement currency returns clear 422 citing merchant-profile check with ABA support
        $badCurrencyResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Nary Chea',
            'customer_email' => 'nary@example.com',
            'shipping_address' => [
                'recipient_name' => 'Nary Chea',
                'recipient_phone' => '+85512998877',
                'address_line_1' => 'Street 2004',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'currency' => 'KHR',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);
        $badCurrencyResp->assertStatus(422);
        $this->assertStringContainsString('merchant profile', strtolower((string) $badCurrencyResp->json('message')));

        // 2. Valid USD checkout persists NO merchant_id or api_key in DB or GET /orders API responses
        $okResp = $this->withHeaders(['Origin' => 'http://localhost:3002'])
            ->postJson('/api/v1/checkout', [
                'customer_name' => 'Nary Chea',
                'customer_email' => 'nary@example.com',
                'shipping_address' => [
                    'recipient_name' => 'Nary Chea',
                    'recipient_phone' => '+85512998877',
                    'address_line_1' => 'Street 2004',
                    'city_province' => 'Phnom Penh',
                ],
                'payment_method' => 'aba_payway',
                'items' => [
                    ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 1],
                ],
            ]);
        $okResp->assertStatus(201)
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3002');
        Http::assertNothingSent();

        $orderNumber = $okResp->json('data.order_number');
        $orderReadResp = $this->getJson("/api/v1/orders/{$orderNumber}?email=nary@example.com");
        $orderReadResp->assertStatus(200);
        $this->assertStringNotContainsString('ec000002', $orderReadResp->getContent());
        $this->assertStringNotContainsString('test_payway_sandbox_api_key', $orderReadResp->getContent());

        // 3. Disallowed Origin does not receive permissive Access-Control-Allow-Origin
        $untrustedOriginResp = $this->withHeaders(['Origin' => 'https://untrusted.example.com'])
            ->getJson('/api/v1/health');
        $untrustedOriginResp->assertStatus(200);
        $this->assertNull($untrustedOriginResp->headers->get('Access-Control-Allow-Origin'));
    }

    public function test_mobile_khqr_deeplink_endpoint_signs_abapay_khqr_deeplink_enforces_ownership_and_hides_secrets(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Kosal Meas',
            'customer_email' => 'kosal@example.com',
            'customer_phone' => '+85512777666',
            'shipping_address' => [
                'recipient_name' => 'Kosal Meas',
                'recipient_phone' => '+85512777666',
                'address_line_1' => 'Street 63, BKK1',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);
        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        // Unauthorized guest without matching email/phone is rejected
        $this->postJson('/api/v1/payments/aba-payway/mobile-khqr', [
            'order_number' => $orderNumber,
            'email' => 'wrong@example.com',
        ])->assertStatus(403);

        Http::fake([
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                'qrString' => '00020101021229450016abaakhppxxx@abaa520459995303840540517.505802KH5914NovaTrend Skin6304ABCD',
                'qrImage' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
                'abapay_deeplink' => 'abamobilebank://ababank.com?type=payway&qrcode=sample',
                'app_store' => 'https://apps.apple.com/app/aba-mobile-bank/id968860649',
                'play_store' => 'https://play.google.com/store/apps/details?id=com.paygo24.ibank',
            ], 200),
        ]);

        $mobileResp = $this->postJson('/api/v1/payments/aba-payway/mobile-khqr', [
            'order_number' => $orderNumber,
            'phone' => '+85512777666',
            'lifetime' => 15,
            'return_deeplink_scheme' => 'novatrend://payway-callback',
        ]);

        $mobileResp->assertStatus(200)
            ->assertJsonPath('data.checkout_mode', 'mobile_khqr_deeplink')
            ->assertJsonPath('data.payment_option', 'abapay_khqr_deeplink')
            ->assertJsonPath('data.tran_id', $tranId)
            ->assertJsonPath('data.lifetime_minutes', 15)
            ->assertJsonPath('data.abapay_deeplink', 'abamobilebank://ababank.com?type=payway&qrcode=sample');

        $this->assertStringNotContainsString('test_payway_sandbox_api_key', $mobileResp->getContent());
        $this->assertStringNotContainsString('ec000002', $mobileResp->getContent());

        Http::assertSent(function ($request) {
            $body = $request->body();
            $expectedReturnDeeplink = base64_encode(json_encode([
                'android_scheme' => 'novatrend://payway-callback',
                'ios_scheme' => 'novatrend://payway-callback',
            ], JSON_UNESCAPED_SLASHES));

            return str_contains($body, 'abapay_khqr_deeplink')
                && str_contains($body, $expectedReturnDeeplink)
                && str_contains($body, 'name="lifetime"');
        });
    }

    public function test_payway_transaction_detail_and_close_transaction_endpoints_follow_official_signing_and_ownership(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Rithy Phan',
            'customer_email' => 'rithy@example.com',
            'customer_phone' => '+85512666555',
            'shipping_address' => [
                'recipient_name' => 'Rithy Phan',
                'recipient_phone' => '+85512666555',
                'address_line_1' => 'Street 51',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);
        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        // Unauthorized requests are blocked
        $this->postJson('/api/v1/payments/aba-payway/transaction-detail', [
            'order_number' => $orderNumber,
        ])->assertStatus(403);
        $this->postJson('/api/v1/payments/aba-payway/close', [
            'order_number' => $orderNumber,
        ])->assertStatus(403);

        Http::fake([
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/transaction-detail' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                'data' => [
                    'transaction_id' => $tranId,
                    'payment_status_code' => 2,
                    'payment_status' => 'PENDING',
                    'total_amount' => 17.50,
                    'original_amount' => 17.50,
                    'original_currency' => 'USD',
                    'payment_type' => 'KHQR',
                    'bank_name' => 'ABA Bank',
                    'transaction_date' => '2026-12-07 00:15:00',
                    'transaction_operations' => [
                        ['status' => 'PENDING', 'amount' => 17.50, 'created_at' => '2026-12-07 00:15:00'],
                    ],
                ],
            ], 200),
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/close-transaction' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
            ], 200),
        ]);

        $detailResp = $this->postJson('/api/v1/payments/aba-payway/transaction-detail', [
            'order_number' => $orderNumber,
            'email' => 'rithy@example.com',
        ]);
        $detailResp->assertStatus(200)
            ->assertJsonPath('data.tran_id', $tranId)
            ->assertJsonPath('data.payment_type', 'KHQR')
            ->assertJsonPath('data.bank_name', 'ABA Bank')
            ->assertJsonCount(1, 'data.transaction_operations');
        $this->assertStringNotContainsString('test_payway_sandbox_api_key', $detailResp->getContent());

        $closeResp = $this->postJson('/api/v1/payments/aba-payway/close', [
            'order_number' => $orderNumber,
            'phone' => '+85512666555',
        ]);
        $closeResp->assertStatus(200)
            ->assertJsonPath('data.closed', true)
            ->assertJsonPath('data.state', 'cancelled')
            ->assertJsonPath('data.payment_status', 'failed');

        Http::assertSent(function ($request) use ($tranId) {
            if (! str_contains($request->url(), 'close-transaction')) {
                return false;
            }
            $data = $request->data();
            $expected = base64_encode(hash_hmac(
                'sha512',
                $data['req_time'].$data['merchant_id'].$data['tran_id'],
                'test_payway_sandbox_api_key',
                true
            ));

            return $data['tran_id'] === $tranId && $data['hash'] === $expected;
        });
    }

    public function test_admin_payway_refund_uses_rsa_chunk_encryption_transaction_list_9_field_hmac_and_exchange_rate(): void
    {
        $keyPair = openssl_pkey_new([
            'private_key_bits' => 1024,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $this->assertNotFalse($keyPair);
        $privateKeyPem = '';
        openssl_pkey_export($keyPair, $privateKeyPem);
        $keyDetails = openssl_pkey_get_details($keyPair);
        $publicKeyPem = (string) ($keyDetails['key'] ?? '');
        config()->set('services.payway.rsa_public_key', $publicKeyPem);

        $superAdmin = User::where('email', 'admin@novatrend.local')->firstOrFail();
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Bopha Keo',
            'customer_email' => 'bopha@example.com',
            'shipping_address' => [
                'recipient_name' => 'Bopha Keo',
                'recipient_phone' => '+85512444333',
                'address_line_1' => 'Street 271',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 2],
            ],
        ]);
        $checkoutResp->assertStatus(201);
        $paymentId = $checkoutResp->json('data.payments.0.id');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        Http::fake([
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                'data' => [
                    'payment_status_code' => 0,
                    'payment_status' => 'APPROVED',
                    'apv' => '753786',
                    'total_amount' => 32.50,
                    'payment_amount' => 32.50,
                    'payment_currency' => 'USD',
                ],
            ], 200),
            'checkout-sandbox.payway.com.kh/api/merchant-portal/merchant-access/online-transaction/refund' => Http::sequence()
                ->push([
                    'grand_total' => 32.50,
                    'total_refunded' => 10.00,
                    'currency' => 'USD',
                    'transaction_status' => 'REFUNDED',
                    'status' => ['code' => '00', 'message' => 'Success!'],
                ], 200)
                ->push([
                    'grand_total' => 32.50,
                    'total_refunded' => 32.50,
                    'currency' => 'USD',
                    'transaction_status' => 'REFUNDED',
                    'status' => ['code' => '00', 'message' => 'Success!'],
                ], 200),
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/transaction-list-2' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => 'LISTREQ01'],
                'page' => '1',
                'pagination' => '10',
                'data' => [
                    [
                        'transaction_id' => $tranId,
                        'transaction_date' => '2026-12-07 00:20:00',
                        'original_currency' => 'USD',
                        'original_amount' => 32.50,
                        'total_amount' => 32.50,
                        'payment_amount' => 32.50,
                        'payment_currency' => 'USD',
                        'payment_status' => 'APPROVED',
                        'payment_status_code' => 0,
                        'payment_type' => 'KHQR',
                        'bank_name' => 'ABA Bank',
                        'apv' => '753786',
                    ],
                ],
            ], 200),
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/exchange-rate' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!'],
                'exchange_rates' => [
                    'usd' => ['buy' => 4045, 'sell' => 4085],
                ],
            ], 200),
        ]);

        // Approve payment first
        $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/sync-payway")
            ->assertStatus(200)
            ->assertJsonPath('data.payment.status', 'paid');

        // Closing an already-paid payment is rejected
        $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/close-payway")
            ->assertStatus(422);

        // Partial refund ($10 of $32.50) -> partially_refunded + verifiable RSA merchant_auth
        $partialRefund = $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/refund-payway", [
                'refund_amount' => 10.00,
                'reason' => 'Damaged pump cap',
            ]);
        $partialRefund->assertStatus(200)
            ->assertJsonPath('data.payment_status', 'partially_refunded')
            ->assertJsonPath('data.total_refunded', '10.00');

        // Exceeding remaining $22.50 balance rejected before hitting ABA
        $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/refund-payway", [
                'refund_amount' => 25.00,
            ])
            ->assertStatus(422);

        // Full remaining refund ($22.50) -> refunded
        $fullRefund = $this->actingAs($superAdmin, 'sanctum')
            ->postJson("/api/v1/admin/payments/{$paymentId}/refund-payway", [
                'refund_amount' => 22.50,
            ]);
        $fullRefund->assertStatus(200)
            ->assertJsonPath('data.payment_status', 'refunded')
            ->assertJsonPath('data.total_refunded', '32.50');

        Http::assertSent(function ($request) use ($privateKeyPem, $tranId) {
            if (! str_contains($request->url(), 'online-transaction/refund')) {
                return false;
            }
            $data = $request->data();
            $expectedHash = base64_encode(hash_hmac(
                'sha512',
                $data['request_time'].$data['merchant_id'].$data['merchant_auth'],
                'test_payway_sandbox_api_key',
                true
            ));
            $rawCipher = base64_decode($data['merchant_auth'], true);
            $decrypted = '';
            openssl_private_decrypt((string) $rawCipher, $decrypted, $privateKeyPem);
            $decoded = json_decode($decrypted, true);

            return $data['hash'] === $expectedHash
                && is_array($decoded)
                && $decoded['mc_id'] === 'ec000002'
                && $decoded['tran_id'] === $tranId;
        });

        // Transaction list rejects > 3 day range
        $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/v1/admin/payments/payway-transactions?from_date=2026-12-01%2000:00:00&to_date=2026-12-07%2023:59:59')
            ->assertStatus(422);

        // Transaction list within 3 days signs exact 9-field HMAC sequence
        $listResp = $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/v1/admin/payments/payway-transactions?from_date=2026-12-06%2000:00:00&to_date=2026-12-07%2023:59:59&status=APPROVED&page=1&pagination=10');
        $listResp->assertStatus(200)
            ->assertJsonPath('data.items.0.transaction_id', $tranId)
            ->assertJsonPath('data.items.0.payment_type', 'KHQR');

        Http::assertSent(function ($request) {
            if (! str_contains($request->url(), 'transaction-list-2')) {
                return false;
            }
            $d = $request->data();
            $b4 = $d['req_time'].$d['merchant_id'].$d['from_date'].$d['to_date'].$d['from_amount'].$d['to_amount'].$d['status'].$d['page'].$d['pagination'];
            $expected = base64_encode(hash_hmac('sha512', $b4, 'test_payway_sandbox_api_key', true));

            return $d['hash'] === $expected;
        });

        // Exchange rate endpoint signs req_time + merchant_id
        $fxResp = $this->getJson('/api/v1/payments/aba-payway/exchange-rate');
        $fxResp->assertStatus(200)
            ->assertJsonPath('data.source', 'aba_payway')
            ->assertJsonPath('data.usd_to_khr_rate', '4085.0000')
            ->assertJsonPath('data.buy_rate', '4045.0000')
            ->assertJsonPath('data.sell_rate', '4085.0000');
    }

    public function test_payway_auto_verify_accepts_usd_khqr_paid_from_khr_aba_mobile_account(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Sreyneang Pov',
            'customer_phone' => '+85512909090',
            'shipping_address' => [
                'recipient_name' => 'Sreyneang Pov',
                'recipient_phone' => '+85512909090',
                'address_line_1' => 'Street 2004',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);
        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        // Payer scans a $17.00 USD KHQR and pays using their KHR account in ABA Mobile UAT
        Http::fake([
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                'data' => [
                    'payment_status_code' => 0,
                    'payment_status' => 'APPROVED',
                    'total_amount' => 17.00,
                    'original_amount' => 17.00,
                    'payment_amount' => 70210,
                    'payment_currency' => 'KHR',
                    'apv' => 'UAT991122',
                    'transaction_date' => '2026-12-07 01:48:00',
                ],
            ], 200),
        ]);

        $resp = $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
            'phone' => '+85512909090',
        ]);

        $resp->assertStatus(200)
            ->assertJsonPath('data.state', 'approved')
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.apv', 'UAT991122')
            ->assertJsonPath('data.amount', '17.00')
            ->assertJsonPath('data.currency', 'USD');
    }

    public function test_payway_verify_accepts_split_shipping_total_when_payment_amount_matches_grand_total_and_rejects_underpayment(): void
    {
        $variant = ProductVariant::where('sku', 'NT-COSRX-SNAIL96-100ML')->firstOrFail();
        // Subtotal: 15.50 * 2 = 31.00, Shipping: 1.50, Grand total: 32.50

        $checkoutResp = $this->postJson('/api/v1/checkout', [
            'customer_name' => 'Kosal Meas',
            'customer_phone' => '+85512818181',
            'shipping_address' => [
                'recipient_name' => 'Kosal Meas',
                'recipient_phone' => '+85512818181',
                'address_line_1' => 'Street 310, BKK1',
                'city_province' => 'Phnom Penh',
            ],
            'payment_method' => 'aba_payway',
            'items' => [
                ['product_id' => $variant->product_id, 'product_variant_id' => $variant->id, 'quantity' => 2],
            ],
        ]);
        $checkoutResp->assertStatus(201);
        $orderNumber = $checkoutResp->json('data.order_number');
        $tranId = $checkoutResp->json('data.payments.0.payment_instructions.tran_id');

        Http::fake([
            'checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2' => Http::sequence()
                // 1. Genuine underpayment (both total_amount & payment_amount missing $1.50 shipping) -> MUST reject
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'total_amount' => 31.00,
                        'original_amount' => 31.00,
                        'payment_amount' => 31.00,
                        'payment_currency' => 'USD',
                        'apv' => 'BAD111',
                    ],
                ], 200)
                // 2. Real ABA PayWay response with separate shipping: total_amount=31.00 (net), payment_amount=32.50 (incl. $1.50 shipping) -> MUST approve
                ->push([
                    'status' => ['code' => '00', 'message' => 'Success!', 'tran_id' => $tranId],
                    'data' => [
                        'payment_status_code' => 0,
                        'payment_status' => 'APPROVED',
                        'total_amount' => 31.00,
                        'original_amount' => 31.00,
                        'payment_amount' => 32.50,
                        'payment_currency' => 'USD',
                        'apv' => '121605',
                        'transaction_date' => '2026-12-07 13:35:52',
                    ],
                ], 200),
        ]);

        // Underpayment is still rejected
        $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
            'phone' => '+85512818181',
        ])->assertStatus(422)
            ->assertJsonPath('success', false);

        // Full payment_amount (32.50 = 31.00 net + 1.50 shipping) approves cleanly
        $this->postJson('/api/v1/payments/aba-payway/verify', [
            'order_number' => $orderNumber,
            'tran_id' => $tranId,
            'phone' => '+85512818181',
        ])->assertStatus(200)
            ->assertJsonPath('data.state', 'approved')
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.apv', '121605')
            ->assertJsonPath('data.amount', '32.50')
            ->assertJsonPath('data.payment_amount', '32.50');
    }
}
