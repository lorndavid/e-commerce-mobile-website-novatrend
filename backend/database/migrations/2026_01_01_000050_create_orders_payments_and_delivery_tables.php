<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number', 50)->unique();
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('is_guest')->default(false);

            // Customer contact snapshot
            $table->string('customer_name', 150);
            $table->string('customer_email', 150)->nullable()->index();
            $table->string('customer_phone', 30)->nullable()->index();

            // Shipping address snapshot
            $table->json('shipping_address_snapshot');

            // Financial snapshots (Accounting currency: USD)
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount_total', 12, 2)->default(0.00);
            $table->decimal('shipping_fee', 12, 2)->default(0.00);
            $table->decimal('grand_total', 12, 2);
            $table->string('currency', 10)->default('USD');
            $table->string('display_currency', 10)->default('USD');
            $table->decimal('exchange_rate', 12, 4)->default(4100.0000);
            $table->decimal('grand_total_khr', 14, 0)->default(0);

            $table->foreignId('coupon_id')->nullable()->constrained('coupons')->nullOnDelete();
            $table->string('coupon_code_snapshot', 60)->nullable();

            $table->string('payment_method', 40); // aba_payway | bakong_khqr | bank_transfer | cod
            $table->string('order_status', 30)->default('pending')->index();
            // pending | confirmed | processing | packed | shipped | delivered | cancelled | returned
            $table->string('payment_status', 30)->default('unpaid')->index();
            // unpaid | pending | paid | failed | refunded | partially_refunded

            $table->text('customer_notes')->nullable();
            $table->text('admin_notes')->nullable();
            $table->string('cancellation_reason')->nullable();
            $table->timestamp('placed_at')->useCurrent();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('shipped_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'order_status']);
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->foreignId('product_variant_id')->nullable()->constrained('product_variants')->nullOnDelete();

            // Historical snapshots
            $table->string('product_name_snapshot', 200);
            $table->string('brand_name_snapshot', 150)->nullable();
            $table->string('variant_name_snapshot', 150);
            $table->string('sku_snapshot', 100);
            $table->json('attributes_snapshot')->nullable();

            $table->decimal('unit_price', 12, 2);
            $table->unsignedInteger('quantity');
            $table->decimal('line_total', 12, 2);
            $table->timestamps();
        });

        Schema::create('order_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30);
            $table->text('comment')->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('stock_reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('order_item_id')->constrained('order_items')->cascadeOnDelete();
            $table->foreignId('product_variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->foreignId('inventory_batch_id')->constrained('inventory_batches')->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->string('status', 20)->default('reserved')->index(); // reserved | committed | released
            $table->timestamp('reserved_at')->useCurrent();
            $table->timestamp('committed_at')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->timestamps();
        });

        Schema::create('coupon_usages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coupon_id')->constrained('coupons')->cascadeOnDelete();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('customer_email', 150)->nullable()->index();
            $table->string('customer_phone', 30)->nullable()->index();
            $table->decimal('discount_amount', 12, 2);
            $table->timestamp('used_at')->useCurrent();
            $table->timestamps();
            $table->unique(['coupon_id', 'order_id']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('payment_method', 40)->index(); // aba_payway | bakong_khqr | bank_transfer | cod
            $table->string('provider', 50);
            $table->decimal('amount', 12, 2);
            $table->string('currency', 10)->default('USD');
            $table->decimal('exchange_rate', 12, 4)->default(4100.0000);
            $table->string('status', 30)->default('unpaid')->index();
            // unpaid | pending | paid | failed | refunded | partially_refunded
            $table->string('provider_reference', 120)->nullable()->index();
            $table->string('proof_file_path')->nullable(); // stored on private disk
            $table->json('payment_instructions')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('payment_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->constrained('payments')->cascadeOnDelete();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('provider', 50);
            $table->string('transaction_type', 30)->default('charge'); // charge | callback | manual_verify | refund
            $table->string('provider_transaction_id', 120)->nullable()->unique();
            $table->string('idempotency_key', 120)->unique();
            $table->decimal('amount', 12, 2);
            $table->string('currency', 10)->default('USD');
            $table->string('status', 30)->index(); // initiated | pending | succeeded | failed | refunded
            $table->json('payload_metadata')->nullable();
            $table->string('failure_reason')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
        });

        Schema::create('delivery_providers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('code', 60)->unique();
            $table->string('contact_phone', 40)->nullable();
            $table->string('contact_email', 150)->nullable();
            $table->string('tracking_url_template')->nullable();
            $table->string('integration_status', 30)->default('manual'); // manual | api_ready | active_api
            $table->boolean('is_active')->default(true)->index();
            $table->json('configuration_metadata')->nullable();
            $table->timestamps();
        });

        Schema::create('shipments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('delivery_provider_id')->constrained('delivery_providers')->restrictOnDelete();
            $table->string('tracking_number', 100)->nullable()->index();
            $table->string('status', 30)->default('pending')->index();
            // pending | assigned | picked_up | in_transit | out_for_delivery | delivered | failed | returned
            $table->decimal('shipping_fee', 12, 2)->default(0.00);
            $table->timestamp('shipped_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('shipment_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30);
            $table->string('location', 150)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipment_status_histories');
        Schema::dropIfExists('shipments');
        Schema::dropIfExists('delivery_providers');
        Schema::dropIfExists('payment_transactions');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('coupon_usages');
        Schema::dropIfExists('stock_reservations');
        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
