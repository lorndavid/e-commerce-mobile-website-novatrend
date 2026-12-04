<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Authentication\Models\Role;
use App\Modules\Catalog\Models\Banner;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Inventory\Models\PurchaseReceipt;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Settings\Models\Setting;
use App\Modules\Suppliers\Models\Supplier;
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

        // 1. Configurable Currency & System Settings
        $settings = [
            ['key' => 'store_name', 'value' => 'NovaTrend Beauty Cambodia (Dev Seed)', 'type' => 'string', 'group' => 'general', 'description' => 'Store display name', 'is_public' => true],
            ['key' => 'default_currency', 'value' => 'USD', 'type' => 'string', 'group' => 'currency', 'description' => 'Primary accounting currency', 'is_public' => true],
            ['key' => 'usd_to_khr_rate', 'value' => '4100.0000', 'type' => 'decimal', 'group' => 'currency', 'description' => 'Configurable USD to KHR exchange rate', 'is_public' => true],
            ['key' => 'default_shipping_fee_usd', 'value' => '2.00', 'type' => 'decimal', 'group' => 'shipping', 'description' => 'Standard delivery fee in USD', 'is_public' => true],
            ['key' => 'expiry_warning_days', 'value' => '90', 'type' => 'integer', 'group' => 'inventory', 'description' => 'Days before batch expiry to trigger warning', 'is_public' => false],
        ];

        foreach ($settings as $s) {
            Setting::updateOrCreate(['key' => $s['key']], $s);
        }

        // 2. Staff Accounts & Sample Customer (Development Only)
        $superAdmin = User::updateOrCreate(
            ['email' => 'admin@novatrend.local'],
            [
                'name' => 'NovaTrend Super Admin (Dev)',
                'phone' => '+85512000001',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $superAdmin->roles()->sync(Role::where('slug', 'super-admin')->pluck('id'));

        $manager = User::updateOrCreate(
            ['email' => 'manager@novatrend.local'],
            [
                'name' => 'NovaTrend Store Manager (Dev)',
                'phone' => '+85512000002',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $manager->roles()->sync(Role::where('slug', 'manager')->pluck('id'));

        $orderStaff = User::updateOrCreate(
            ['email' => 'orders@novatrend.local'],
            [
                'name' => 'NovaTrend Order Staff (Dev)',
                'phone' => '+85512000003',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $orderStaff->roles()->sync(Role::where('slug', 'order-staff')->pluck('id'));

        $inventoryStaff = User::updateOrCreate(
            ['email' => 'inventory@novatrend.local'],
            [
                'name' => 'NovaTrend Inventory Staff (Dev)',
                'phone' => '+85512000004',
                'password' => 'DevPassword123!',
                'user_type' => 'staff',
                'status' => 'active',
            ]
        );
        $inventoryStaff->roles()->sync(Role::where('slug', 'inventory-staff')->pluck('id'));

        $customer = User::updateOrCreate(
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
        $customer->roles()->sync(Role::where('slug', 'customer')->pluck('id'));
        $customer->addresses()->updateOrCreate(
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

        // 3. International Beauty Brands (Development Seed Data Only)
        $brandsData = [
            ['name' => 'COSRX (Dev Sample)', 'slug' => 'cosrx', 'country' => 'South Korea', 'official_website' => 'https://www.cosrx.com', 'description' => '[DEV SEED] Korean dermatological skincare brand.'],
            ['name' => 'La Roche-Posay (Dev Sample)', 'slug' => 'la-roche-posay', 'country' => 'France', 'official_website' => 'https://www.laroche-posay.com', 'description' => '[DEV SEED] French thermal spring water skincare.'],
            ['name' => 'The Ordinary (Dev Sample)', 'slug' => 'the-ordinary', 'country' => 'Canada', 'official_website' => 'https://theordinary.com', 'description' => '[DEV SEED] Clinical formulations with integrity.'],
            ['name' => 'Shiseido (Dev Sample)', 'slug' => 'shiseido', 'country' => 'Japan', 'official_website' => 'https://www.shiseido.com', 'description' => '[DEV SEED] Japanese skincare and cosmetics innovation.'],
            ['name' => 'Rom&nd (Dev Sample)', 'slug' => 'romand', 'country' => 'South Korea', 'official_website' => 'https://romand.us', 'description' => '[DEV SEED] Korean color cosmetics and lip tints.'],
        ];

        $brands = [];
        foreach ($brandsData as $b) {
            $brands[$b['slug']] = Brand::updateOrCreate(['slug' => $b['slug']], array_merge($b, ['status' => 'active']));
        }

        // 4. Beauty Categories
        $skincare = Category::updateOrCreate(
            ['slug' => 'skincare'],
            ['name' => 'Skincare', 'description' => 'Cleansers, serums, moisturizers, and sun protection.', 'sort_order' => 1, 'status' => 'active']
        );
        $serums = Category::updateOrCreate(
            ['slug' => 'serums-essences'],
            ['parent_id' => $skincare->id, 'name' => 'Serums & Essences', 'description' => 'Concentrated active treatments.', 'sort_order' => 1, 'status' => 'active']
        );
        $sunscreen = Category::updateOrCreate(
            ['slug' => 'sunscreen-spf'],
            ['parent_id' => $skincare->id, 'name' => 'Sunscreen & SPF', 'description' => 'UV protection for tropical climates.', 'sort_order' => 2, 'status' => 'active']
        );
        $makeup = Category::updateOrCreate(
            ['slug' => 'makeup-cosmetics'],
            ['name' => 'Makeup & Cosmetics', 'description' => 'Foundations, cushions, and lip tints.', 'sort_order' => 2, 'status' => 'active']
        );

        // 5. Sample Products & Variants (Sizes & Shades)
        $product1 = Product::updateOrCreate(
            ['slug' => 'advanced-snail-96-mucin-power-essence-sample'],
            [
                'brand_id' => $brands['cosrx']->id,
                'category_id' => $serums->id,
                'name' => 'Advanced Snail 96 Mucin Power Essence [Dev Seed]',
                'sku' => 'NT-COSRX-SNAIL96',
                'short_description' => 'Hydrating and repairing essence for dehydrated and dull skin.',
                'description' => '[DEVELOPMENT SEED DATA] Formulated with 96% Snail Secretion Filtrate for intense hydration and skin barrier repair.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'COSRX Inc.',
                'status' => 'active',
                'is_featured' => true,
            ]
        );
        $product1->details()->updateOrCreate(
            ['product_id' => $product1->id],
            [
                'skin_types' => ['dry', 'normal', 'combination', 'sensitive'],
                'skin_concerns' => ['dryness', 'dullness', 'redness'],
                'benefits' => ['Deep hydration', 'Barrier soothing', 'Smooth texture'],
                'ingredients' => 'Snail Secretion Filtrate, Betaine, Butylene Glycol, 1,2-Hexanediol, Sodium Hyaluronate.',
                'how_to_use' => 'Apply 2-3 pumps evenly onto cleansed face morning and night.',
                'precautions' => 'For external use only. Patch test before first use.',
                'product_origin' => 'South Korea',
            ]
        );
        $v1_100ml = $product1->variants()->updateOrCreate(
            ['sku' => 'NT-COSRX-SNAIL96-100ML'],
            [
                'barcode' => '8809416470009',
                'variant_name' => '100ml Standard Bottle',
                'attributes' => ['size' => '100ml'],
                'cost_price' => '9.50',
                'selling_price' => '18.00',
                'sale_price' => '15.50',
                'low_stock_threshold' => 5,
                'is_active' => true,
            ]
        );
        $v1_30ml = $product1->variants()->updateOrCreate(
            ['sku' => 'NT-COSRX-SNAIL96-30ML'],
            [
                'barcode' => '8809416470016',
                'variant_name' => '30ml Travel Size',
                'attributes' => ['size' => '30ml'],
                'cost_price' => '4.00',
                'selling_price' => '8.50',
                'sale_price' => null,
                'low_stock_threshold' => 5,
                'is_active' => true,
            ]
        );

        $product2 = Product::updateOrCreate(
            ['slug' => 'anthelios-uvmune-400-invisible-fluid-spf50-sample'],
            [
                'brand_id' => $brands['la-roche-posay']->id,
                'category_id' => $sunscreen->id,
                'name' => 'Anthelios UVMune 400 Invisible Fluid SPF50+ [Dev Seed]',
                'sku' => 'NT-LRP-UVMUNE400',
                'short_description' => 'Ultra-light broad-spectrum UVA/UVB sunscreen for sensitive skin.',
                'description' => '[DEVELOPMENT SEED DATA] High-protection daily facial sunscreen suited for humid climates.',
                'country_of_origin' => 'France',
                'manufacturer' => 'La Roche-Posay Laboratoire Dermatologique',
                'status' => 'active',
                'is_featured' => true,
            ]
        );
        $product2->details()->updateOrCreate(
            ['product_id' => $product2->id],
            [
                'skin_types' => ['oily', 'combination', 'sensitive', 'normal'],
                'skin_concerns' => ['sun_damage', 'hyperpigmentation', 'aging'],
                'benefits' => ['SPF50+ PA++++ protection', 'Non-greasy finish', 'Sweat resistant'],
                'ingredients' => 'Aqua, Alcohol Denat., Triethyl Citrate, Diisopropyl Sebacate, Silica, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine.',
                'how_to_use' => 'Shake well before use. Apply generously 15 minutes before sun exposure.',
                'precautions' => 'Avoid direct eye contact. Reapply every 2 hours outdoors.',
                'product_origin' => 'France',
            ]
        );
        $v2_50ml = $product2->variants()->updateOrCreate(
            ['sku' => 'NT-LRP-UVMUNE400-50ML'],
            [
                'barcode' => '3337875797597',
                'variant_name' => '50ml Invisible Fluid',
                'attributes' => ['size' => '50ml', 'finish' => 'Invisible'],
                'cost_price' => '13.00',
                'selling_price' => '24.00',
                'sale_price' => '21.00',
                'low_stock_threshold' => 5,
                'is_active' => true,
            ]
        );

        $product3 = Product::updateOrCreate(
            ['slug' => 'juicy-lasting-tint-sample'],
            [
                'brand_id' => $brands['romand']->id,
                'category_id' => $makeup->id,
                'name' => 'Juicy Lasting Lip Tint [Dev Seed]',
                'sku' => 'NT-ROM-JLT',
                'short_description' => 'Glossy fruit-toned lip tint in multiple shades.',
                'description' => '[DEVELOPMENT SEED DATA] Long-wearing glossy lip stain available in distinct shades.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'iFamilySC Co., Ltd.',
                'status' => 'active',
                'is_featured' => false,
            ]
        );
        $product3->details()->updateOrCreate(
            ['product_id' => $product3->id],
            [
                'skin_types' => ['normal', 'dry'],
                'skin_concerns' => ['dryness'],
                'benefits' => ['High-shine finish', 'Vivid color payoff'],
                'ingredients' => 'Octyldodecanol, Aqua, Dimethicone, Alcohol Denat., Acrylates Copolymer.',
                'how_to_use' => 'Apply from the inner lips and blend outward.',
                'precautions' => 'Discontinue use if irritation occurs.',
                'product_origin' => 'South Korea',
            ]
        );
        $v3_shade06 = $product3->variants()->updateOrCreate(
            ['sku' => 'NT-ROM-JLT-06-FIGFIG'],
            [
                'barcode' => '8809625241483',
                'variant_name' => '#06 Figfig (5.5g)',
                'attributes' => ['shade' => '#06 Figfig', 'size' => '5.5g'],
                'cost_price' => '5.50',
                'selling_price' => '11.00',
                'sale_price' => null,
                'low_stock_threshold' => 5,
                'is_active' => true,
            ]
        );
        $v3_shade07 = $product3->variants()->updateOrCreate(
            ['sku' => 'NT-ROM-JLT-07-JUJUBE'],
            [
                'barcode' => '8809625241490',
                'variant_name' => '#07 Jujube (5.5g)',
                'attributes' => ['shade' => '#07 Jujube', 'size' => '5.5g'],
                'cost_price' => '5.50',
                'selling_price' => '11.00',
                'sale_price' => '9.90',
                'low_stock_threshold' => 5,
                'is_active' => true,
            ]
        );

        // 6. Suppliers & Confirmed Purchase Receipt (FEFO Stock Batches)
        $supplierKorea = Supplier::updateOrCreate(
            ['code' => 'SUP-KR-SEOUL01'],
            [
                'name' => 'Seoul Beauty Export Distribution Co. (Dev Seed)',
                'contact_person' => 'Min-Jun Kim',
                'email' => 'export@seoulbeauty-dev.local',
                'phone' => '+82-2-555-0199',
                'country' => 'South Korea',
                'status' => 'active',
            ]
        );

        $supplierEuro = Supplier::updateOrCreate(
            ['code' => 'SUP-FR-PARIS01'],
            [
                'name' => 'EuroDerm Cosmetics Logistics (Dev Seed)',
                'contact_person' => 'Claire Laurent',
                'email' => 'distribution@euroderm-dev.local',
                'phone' => '+33-1-4050-0100',
                'country' => 'France',
                'status' => 'active',
            ]
        );

        /** @var InventoryService $inventoryService */
        $inventoryService = app(InventoryService::class);

        if (! PurchaseReceipt::where('receipt_number', 'PR-SEED-2026-001')->exists()) {
            $draft = $inventoryService->createDraftPurchaseReceipt([
                'supplier_id' => $supplierKorea->id,
                'receipt_number' => 'PR-SEED-2026-001',
                'reference_invoice' => 'INV-KR-9001',
                'received_date' => now()->toDateString(),
                'currency' => 'USD',
                'notes' => 'Initial development seed inventory receipt',
                'items' => [
                    [
                        'product_variant_id' => $v1_100ml->id,
                        'batch_number' => 'BATCH-SNAIL-2027A',
                        'manufacture_date' => now()->subMonths(3)->toDateString(),
                        'expiry_date' => now()->addMonths(8)->toDateString(),
                        'quantity' => 30,
                        'unit_cost' => '9.50',
                    ],
                    [
                        'product_variant_id' => $v1_30ml->id,
                        'batch_number' => 'BATCH-SNAIL30-2027B',
                        'manufacture_date' => now()->subMonths(2)->toDateString(),
                        'expiry_date' => now()->addMonths(12)->toDateString(),
                        'quantity' => 45,
                        'unit_cost' => '4.00',
                    ],
                    [
                        'product_variant_id' => $v2_50ml->id,
                        'batch_number' => 'BATCH-LRP-2027C',
                        'manufacture_date' => now()->subMonths(2)->toDateString(),
                        'expiry_date' => now()->addMonths(10)->toDateString(),
                        'quantity' => 25,
                        'unit_cost' => '13.00',
                    ],
                    [
                        'product_variant_id' => $v3_shade06->id,
                        'batch_number' => 'BATCH-ROM06-2027D',
                        'manufacture_date' => now()->subMonths(1)->toDateString(),
                        'expiry_date' => now()->addMonths(14)->toDateString(),
                        'quantity' => 50,
                        'unit_cost' => '5.50',
                    ],
                    [
                        'product_variant_id' => $v3_shade07->id,
                        'batch_number' => 'BATCH-ROM07-2027E',
                        'manufacture_date' => now()->subMonths(1)->toDateString(),
                        'expiry_date' => now()->addMonths(14)->toDateString(),
                        'quantity' => 40,
                        'unit_cost' => '5.50',
                    ],
                ],
            ], $inventoryStaff);

            $inventoryService->confirmPurchaseReceipt($draft, $inventoryStaff);
        }

        // 7. Cambodian Delivery Providers (Manual Workflow Ready)
        DeliveryProvider::updateOrCreate(
            ['code' => 'jnt_cambodia'],
            [
                'name' => 'J&T Express Cambodia (Dev Config)',
                'contact_phone' => '+85523901555',
                'contact_email' => 'support@jtexpress-dev.local',
                'tracking_url_template' => 'https://www.jtexpress.com.kh/trajectoryQuery?waybillNo={tracking_number}',
                'integration_status' => 'manual',
                'is_active' => true,
            ]
        );

        DeliveryProvider::updateOrCreate(
            ['code' => 'vireak_buntham'],
            [
                'name' => 'Vireak Buntham Express (VET) (Dev Config)',
                'contact_phone' => '+85581911911',
                'contact_email' => 'logistics@vet-dev.local',
                'tracking_url_template' => null,
                'integration_status' => 'manual',
                'is_active' => true,
            ]
        );

        // 8. Sample Promotional Coupons & Banners
        Coupon::updateOrCreate(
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

        Banner::updateOrCreate(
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
