<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Authentication\Models\Role;
use App\Modules\Catalog\Models\Banner;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Settings\Models\Setting;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * NOTE: All seeded brands, products, variants, suppliers, and accounts below are
     * DEVELOPMENT SEED DATA ONLY and do not represent official brand authorization or live credentials.
     */
    public function run(): void
    {
        $this->call(RolePermissionSeeder::class);

        // 1. Configurable Currency & System Settings (non-destructive if already customized)
        $settings = [
            ['key' => 'store_name', 'value' => 'NovaTrend Beauty Cambodia (Dev Seed)', 'type' => 'string', 'group' => 'general', 'description' => 'Store display name', 'is_public' => true],
            ['key' => 'default_currency', 'value' => 'USD', 'type' => 'string', 'group' => 'currency', 'description' => 'Primary accounting currency', 'is_public' => true],
            ['key' => 'usd_to_khr_rate', 'value' => '4100.0000', 'type' => 'decimal', 'group' => 'currency', 'description' => 'Configurable USD to KHR exchange rate', 'is_public' => true],
            ['key' => 'default_shipping_fee_usd', 'value' => '1.50', 'type' => 'decimal', 'group' => 'shipping', 'description' => 'Standard delivery fee in USD', 'is_public' => true],
            ['key' => 'expiry_warning_days', 'value' => '90', 'type' => 'integer', 'group' => 'inventory', 'description' => 'Days before batch expiry to trigger warning', 'is_public' => false],
        ];

        foreach ($settings as $s) {
            Setting::firstOrCreate(['key' => $s['key']], $s);
        }

        // 2. Staff Accounts & Sample Customer (Development Only; preserves existing passwords)
        $superAdmin = User::firstOrCreate(
            ['email' => 'admin@novatrend.local'],
            [
                'name' => 'NovaTrend Super Admin (Dev)',
                'phone' => '+85512000001',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $superAdmin->roles()->syncWithoutDetaching(Role::where('slug', 'super-admin')->pluck('id'));

        $manager = User::firstOrCreate(
            ['email' => 'manager@novatrend.local'],
            [
                'name' => 'NovaTrend Store Manager (Dev)',
                'phone' => '+85512000002',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $manager->roles()->syncWithoutDetaching(Role::where('slug', 'manager')->pluck('id'));

        $orderStaff = User::firstOrCreate(
            ['email' => 'orders@novatrend.local'],
            [
                'name' => 'NovaTrend Order Staff (Dev)',
                'phone' => '+85512000003',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $orderStaff->roles()->syncWithoutDetaching(Role::where('slug', 'order-staff')->pluck('id'));

        $inventoryStaff = User::firstOrCreate(
            ['email' => 'inventory@novatrend.local'],
            [
                'name' => 'NovaTrend Inventory Staff (Dev)',
                'phone' => '+85512000004',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $inventoryStaff->roles()->syncWithoutDetaching(Role::where('slug', 'inventory-staff')->pluck('id'));

        $customer = User::firstOrCreate(
            ['email' => 'customer@novatrend.local'],
            [
                'name' => 'Sophea Chan (Dev Customer)',
                'phone' => '+85512888999',
                'password' => 'DevPassword123!',
                'user_type' => 'customer',
                'status' => 'active',
                'preferred_language' => 'en',
                'preferred_currency' => 'USD',
            ]
        );
        $customer->roles()->syncWithoutDetaching(Role::where('slug', 'customer')->pluck('id'));
        $customer->addresses()->firstOrCreate(
            ['label' => 'Home'],
            [
                'recipient_name' => 'Sophea Chan',
                'recipient_phone' => '+85512888999',
                'recipient_email' => 'customer@novatrend.local',
                'address_line_1' => 'Street 51, Boeung Keng Kang 1',
                'commune' => 'BKK 1',
                'district' => 'Chamkarmon',
                'city_province' => 'Phnom Penh',
                'country' => 'Cambodia',
                'is_default' => true,
            ]
        );

        // 3. Expanded 21-Product / 28-Variant Multi-Skin Catalog & Stock Batches
        $this->call(CatalogSeeder::class);

        // 4. Cambodian Delivery Providers ($1.50 standard courier rate)
        DeliveryProvider::updateOrCreate(
            ['code' => 'jnt_cambodia'],
            [
                'name' => 'J&T Express Cambodia',
                'contact_phone' => '+85523901555',
                'contact_email' => 'support@jtexpress.com.kh',
                'tracking_url_template' => 'https://www.jtexpress.com.kh/trajectoryQuery?waybillNo={tracking_number}',
                'integration_status' => 'manual',
                'shipping_fee' => '1.50',
                'estimated_days' => '1–2 business days',
                'description' => 'Doorstep parcel delivery across Phnom Penh & 25 provinces.',
                'is_active' => true,
            ]
        );

        DeliveryProvider::updateOrCreate(
            ['code' => 'vireak_buntham'],
            [
                'name' => 'Vireak Buntham Express',
                'contact_phone' => '+85581911911',
                'contact_email' => 'support@vireakbuntham.com',
                'tracking_url_template' => null,
                'integration_status' => 'manual',
                'shipping_fee' => '1.50',
                'estimated_days' => '1–3 business days',
                'description' => 'VET express branch pickup & nationwide courier delivery.',
                'is_active' => true,
            ]
        );

        // 5. Sample Promotional Coupons & Banners
        Coupon::firstOrCreate(
            ['code' => 'WELCOME10'],
            [
                'name' => 'Welcome 10% Off First Order',
                'description' => '10% discount on orders over $20.00 USD',
                'discount_type' => 'percentage',
                'discount_value' => '10.00',
                'max_discount_amount' => '15.00',
                'min_order_amount' => '20.00',
                'starts_at' => now()->subDay(),
                'ends_at' => now()->addMonths(6),
                'usage_limit' => 500,
                'per_customer_limit' => 1,
                'is_active' => true,
            ]
        );

        Banner::firstOrCreate(
            ['title' => 'Authentic International Skincare in Cambodia'],
            [
                'subtitle' => 'Batch-verified Korean, French & Japanese beauty delivered nationwide.',
                'image_path' => 'banners/hero-skincare-dev.jpg',
                'link_url' => '/products?is_featured=true',
                'position' => 'home_hero',
                'sort_order' => 1,
                'is_active' => true,
            ]
        );
    }
}
