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
            [
                'name' => 'Skincare',
                'description' => 'Cleansers, serums, moisturizers, and sun protection.',
                'image' => 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=85',
                'sort_order' => 1,
                'status' => 'active',
            ]
        );
        $serums = Category::updateOrCreate(
            ['slug' => 'serums-essences'],
            [
                'parent_id' => $skincare->id,
                'name' => 'Serums & Essences',
                'description' => 'Concentrated active treatments.',
                'image' => 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
                'sort_order' => 1,
                'status' => 'active',
            ]
        );
        $cleansers = Category::updateOrCreate(
            ['slug' => 'cleansers-toners'],
            [
                'parent_id' => $skincare->id,
                'name' => 'Cleansers & Toners',
                'description' => 'Low-pH cleansers and exfoliating toners.',
                'image' => 'https://images.unsplash.com/photo-1556228852-80b6e5eeff06?auto=format&fit=crop&w=900&q=85',
                'sort_order' => 2,
                'status' => 'active',
            ]
        );
        $moisturizers = Category::updateOrCreate(
            ['slug' => 'moisturizers'],
            [
                'parent_id' => $skincare->id,
                'name' => 'Moisturizers',
                'description' => 'Barrier repair balms and firming daily creams.',
                'image' => 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=85',
                'sort_order' => 3,
                'status' => 'active',
            ]
        );
        $sunscreen = Category::updateOrCreate(
            ['slug' => 'sunscreen-spf'],
            [
                'parent_id' => $skincare->id,
                'name' => 'Sunscreen & SPF',
                'description' => 'UV protection for tropical climates.',
                'image' => 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=900&q=85',
                'sort_order' => 4,
                'status' => 'active',
            ]
        );
        $makeup = Category::updateOrCreate(
            ['slug' => 'makeup-cosmetics'],
            [
                'name' => 'Makeup & Cosmetics',
                'description' => 'Foundations, cushions, and lip tints.',
                'image' => 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85',
                'sort_order' => 2,
                'status' => 'active',
            ]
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
        $product1->images()->firstOrCreate(
            ['path' => 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=85'],
            ['alt_text' => 'COSRX Advanced Snail 96 Mucin Power Essence', 'is_primary' => true, 'sort_order' => 1]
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
        $product2->images()->firstOrCreate(
            ['path' => 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85'],
            ['alt_text' => 'La Roche-Posay Anthelios UVMune 400 SPF50+', 'is_primary' => true, 'sort_order' => 1]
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
        $product3->images()->firstOrCreate(
            ['path' => 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85'],
            ['alt_text' => 'Rom&nd Juicy Lasting Lip Tint', 'is_primary' => true, 'sort_order' => 1]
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

        // 6B. Expanded Multi-Brand Skincare Catalog Across All 5 Partner Brands
        $expandedSpecs = [
            [
                'slug' => 'cosrx-low-ph-good-morning-gel-cleanser',
                'brand_slug' => 'cosrx',
                'category_id' => $cleansers->id,
                'name' => 'Low pH Good Morning Gel Cleanser [Dev Seed]',
                'sku' => 'NT-COSRX-LOWPH',
                'short_description' => 'Gentle slightly acidic gel cleanser with tea tree oil and BHA.',
                'description' => '[DEVELOPMENT SEED DATA] pH-balanced daily gel cleanser that purifies congested pores without stripping skin barrier moisture.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'COSRX Inc.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1556228852-80b6e5eeff06?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'sensitive', 'acne-prone'],
                    'skin_concerns' => ['pores', 'oiliness', 'acne'],
                    'benefits' => ['pH 5.0-6.0 barrier balance', 'Purifies morning sebum', 'Tea tree & mild BHA'],
                    'ingredients' => 'Water, Cocamidopropyl Betaine, Sodium Lauroyl Methyl Isethionate, Betaine Salicylate, Melaleuca Alternifolia Leaf Oil.',
                    'how_to_use' => 'Massage gently over damp skin for 30 seconds, then rinse with lukewarm water.',
                    'precautions' => 'Avoid direct contact with eyes.',
                ],
                'variants' => [
                    ['sku' => 'NT-COSRX-LOWPH-150ML', 'barcode' => '8809416470511', 'name' => '150ml Tube', 'attrs' => ['size' => '150ml'], 'cost' => '6.00', 'price' => '12.00', 'sale' => '10.50', 'qty' => 42, 'batch' => 'BATCH-COSRX-LP1'],
                ],
            ],
            [
                'slug' => 'cosrx-salicylic-acid-daily-gentle-cleanser',
                'brand_slug' => 'cosrx',
                'category_id' => $cleansers->id,
                'name' => 'Salicylic Acid Daily Gentle Cleanser [Dev Seed]',
                'sku' => 'NT-COSRX-BHA-CL',
                'short_description' => '0.5% salicylic acid foam cleanser to clear blackheads and breakouts.',
                'description' => '[DEVELOPMENT SEED DATA] Creamy clinical cleanser targets excess oil and clogged pores with willow bark water and BHA.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'COSRX Inc.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'acne-prone'],
                    'skin_concerns' => ['acne', 'blemishes', 'pores'],
                    'benefits' => ['Acne & blackhead clearing', 'Gentle BHA exfoliation', 'Fresh matte finish'],
                    'ingredients' => 'Water, Glycerin, Myristic Acid, Stearic Acid, Salicylic Acid 0.5%, Salix Alba Bark Water.',
                    'how_to_use' => 'Lather a pea-sized amount with water and wash face twice daily.',
                    'precautions' => 'Follow with broad-spectrum SPF during daytime.',
                ],
                'variants' => [
                    ['sku' => 'NT-COSRX-BHA-150ML', 'barcode' => '8809416470528', 'name' => '150ml Foam Cleanser', 'attrs' => ['size' => '150ml'], 'cost' => '6.50', 'price' => '13.50', 'sale' => '11.90', 'qty' => 38, 'batch' => 'BATCH-COSRX-BHA1'],
                ],
            ],
            [
                'slug' => 'la-roche-posay-cicaplast-baume-b5-plus',
                'brand_slug' => 'la-roche-posay',
                'category_id' => $moisturizers->id,
                'name' => 'Cicaplast Baume B5+ Soothing Balm [Dev Seed]',
                'sku' => 'NT-LRP-CICA-B5',
                'short_description' => '5% Panthenol and Madecassoside calming barrier recovery balm.',
                'description' => '[DEVELOPMENT SEED DATA] Multi-purpose repairing balm clinically formulated for irritated, dry, and sensitized skin.',
                'country_of_origin' => 'France',
                'manufacturer' => 'La Roche-Posay Laboratoire Dermatologique',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['dry', 'sensitive', 'normal', 'combination'],
                    'skin_concerns' => ['redness', 'dryness', 'dehydration'],
                    'benefits' => ['Panthenol B5 barrier repair', 'Calms visible redness', 'Fragrance-free formula'],
                    'ingredients' => 'Aqua, Hydrogenated Polyisobutene, Dimethicone, Glycerin, Butyrospermum Parkii Butter, Panthenol 5%, Madecassoside.',
                    'how_to_use' => 'Apply generously onto clean, dry skin twice daily or as an overnight recovery mask.',
                    'precautions' => 'External use only. Avoid applying directly on open wounds.',
                ],
                'variants' => [
                    ['sku' => 'NT-LRP-CICA-40ML', 'barcode' => '3337875816885', 'name' => '40ml Soothing Balm', 'attrs' => ['size' => '40ml'], 'cost' => '10.00', 'price' => '19.00', 'sale' => '16.90', 'qty' => 35, 'batch' => 'BATCH-LRP-C40'],
                    ['sku' => 'NT-LRP-CICA-100ML', 'barcode' => '3337875816892', 'name' => '100ml Family Size', 'attrs' => ['size' => '100ml'], 'cost' => '16.50', 'price' => '29.50', 'sale' => null, 'qty' => 24, 'batch' => 'BATCH-LRP-C100'],
                ],
            ],
            [
                'slug' => 'la-roche-posay-effaclar-purifying-foaming-gel',
                'brand_slug' => 'la-roche-posay',
                'category_id' => $cleansers->id,
                'name' => 'Effaclar Purifying Foaming Gel [Dev Seed]',
                'sku' => 'NT-LRP-EFFACLAR-GEL',
                'short_description' => 'Zinc PCA oil-control cleanser for oily and blemish-prone skin.',
                'description' => '[DEVELOPMENT SEED DATA] Soap-free dermatological cleanser crafted with thermal spring water to lift impurities and excess shine.',
                'country_of_origin' => 'France',
                'manufacturer' => 'La Roche-Posay Laboratoire Dermatologique',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'acne-prone', 'sensitive'],
                    'skin_concerns' => ['oiliness', 'blemishes', 'pores'],
                    'benefits' => ['Balances sebum with Zinc PCA', 'Alcohol & paraben free', 'Gentle daily purification'],
                    'ingredients' => 'Aqua, Sodium Laureth Sulfate, PEG-8, Coco-Betaine, Hexylene Glycol, Zinc PCA, Caprylyl Glycol.',
                    'how_to_use' => 'Lather in wet hands and massage onto forehead, nose, and chin before rinsing thoroughly.',
                    'precautions' => 'Rinse well in case of eye contact.',
                ],
                'variants' => [
                    ['sku' => 'NT-LRP-EFF-200ML', 'barcode' => '3337872411083', 'name' => '200ml Gel Cleanser', 'attrs' => ['size' => '200ml'], 'cost' => '9.50', 'price' => '18.50', 'sale' => '16.00', 'qty' => 30, 'batch' => 'BATCH-LRP-EF2'],
                ],
            ],
            [
                'slug' => 'the-ordinary-niacinamide-10-zinc-1-serum',
                'brand_slug' => 'the-ordinary',
                'category_id' => $serums->id,
                'name' => 'Niacinamide 10% + Zinc 1% Oil Control Serum [Dev Seed]',
                'sku' => 'NT-ORD-NIACIN10',
                'short_description' => 'High-strength vitamin B3 serum to minimize pores and uneven texture.',
                'description' => '[DEVELOPMENT SEED DATA] Universal clarifying water-based serum supporting visibly smoother skin, bright tone, and oil regulation.',
                'country_of_origin' => 'Canada',
                'manufacturer' => 'DECIEM Inc.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'acne-prone', 'normal'],
                    'skin_concerns' => ['pores', 'oiliness', 'uneven_tone', 'blemishes'],
                    'benefits' => ['Refines enlarged pores', 'Visibly brightens post-acne marks', 'Lightweight oil-free finish'],
                    'ingredients' => 'Aqua, Niacinamide 10%, Pentylene Glycol, Zinc PCA 1%, Tamarindus Indica Seed Gum, Xanthan Gum.',
                    'how_to_use' => 'Apply a few drops to the entire face morning and evening before heavier creams.',
                    'precautions' => 'Do not layer directly alongside pure ascorbic acid powders.',
                ],
                'variants' => [
                    ['sku' => 'NT-ORD-NIACIN-30ML', 'barcode' => '769915190311', 'name' => '30ml Dropper Bottle', 'attrs' => ['size' => '30ml'], 'cost' => '4.80', 'price' => '9.80', 'sale' => '8.90', 'qty' => 60, 'batch' => 'BATCH-ORD-N30'],
                    ['sku' => 'NT-ORD-NIACIN-60ML', 'barcode' => '769915194654', 'name' => '60ml Value Bottle', 'attrs' => ['size' => '60ml'], 'cost' => '8.00', 'price' => '15.50', 'sale' => null, 'qty' => 35, 'batch' => 'BATCH-ORD-N60'],
                ],
            ],
            [
                'slug' => 'the-ordinary-hyaluronic-acid-2-b5-serum',
                'brand_slug' => 'the-ordinary',
                'category_id' => $serums->id,
                'name' => 'Hyaluronic Acid 2% + B5 Hydrating Serum [Dev Seed]',
                'sku' => 'NT-ORD-HA2-B5',
                'short_description' => 'Multi-molecular plumping hydration with vitamin B5 and ceramides.',
                'description' => '[DEVELOPMENT SEED DATA] Plumping hydration booster delivering multi-depth moisture absorption for visibly supple skin.',
                'country_of_origin' => 'Canada',
                'manufacturer' => 'DECIEM Inc.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1617897903246-719242758050?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['dry', 'normal', 'sensitive', 'combination'],
                    'skin_concerns' => ['dehydration', 'dryness', 'fine_lines'],
                    'benefits' => ['Multi-depth HA hydration', 'Smooths dehydration lines', 'Non-sticky absorption'],
                    'ingredients' => 'Aqua, Sodium Hyaluronate, Propanediol, Panthenol, Hydrolyzed Hyaluronic Acid, Ceramide NP.',
                    'how_to_use' => 'Press 2-3 drops gently into damp skin morning and night before moisturizer.',
                    'precautions' => 'Patch test prior to regular daily routine use.',
                ],
                'variants' => [
                    ['sku' => 'NT-ORD-HA2-30ML', 'barcode' => '769915190199', 'name' => '30ml Hydrating Serum', 'attrs' => ['size' => '30ml'], 'cost' => '5.50', 'price' => '11.50', 'sale' => '9.90', 'qty' => 45, 'batch' => 'BATCH-ORD-HA30'],
                ],
            ],
            [
                'slug' => 'the-ordinary-glycolic-acid-7-toning-solution',
                'brand_slug' => 'the-ordinary',
                'category_id' => $cleansers->id,
                'name' => 'Glycolic Acid 7% Exfoliating Toner [Dev Seed]',
                'sku' => 'NT-ORD-GA7-240',
                'short_description' => 'Daily alpha hydroxy acid resurfacing toner for radiant tone.',
                'description' => '[DEVELOPMENT SEED DATA] Botanical-infused 7% AHA toner formulated with Tasmanian pepperberry to polish skin texture cleanly.',
                'country_of_origin' => 'Canada',
                'manufacturer' => 'DECIEM Inc.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'normal'],
                    'skin_concerns' => ['dullness', 'uneven_tone', 'pores'],
                    'benefits' => ['7% Glycolic AHA glow', 'Refines dull skin texture', 'Generous 240ml size'],
                    'ingredients' => 'Aqua, Glycolic Acid 7%, Rosa Damascena Flower Water, Aloe Barbadensis Leaf Water, Panax Ginseng Root Extract.',
                    'how_to_use' => 'Swipe evenly with a cotton pad once daily in the evening after cleansing. Do not rinse.',
                    'precautions' => 'AHA increases sun sensitivity; wear sunscreen daily.',
                ],
                'variants' => [
                    ['sku' => 'NT-ORD-GA7-240ML', 'barcode' => '769915190960', 'name' => '240ml Toning Bottle', 'attrs' => ['size' => '240ml'], 'cost' => '7.50', 'price' => '15.00', 'sale' => '13.50', 'qty' => 32, 'batch' => 'BATCH-ORD-GA240'],
                ],
            ],
            [
                'slug' => 'shiseido-ultimune-power-infusing-concentrate',
                'brand_slug' => 'shiseido',
                'category_id' => $serums->id,
                'name' => 'Ultimune Power Infusing Concentrate [Dev Seed]',
                'sku' => 'NT-SHI-ULTIMUNE',
                'short_description' => 'Fermented roselle and reishi resilience serum for radiant skin.',
                'description' => '[DEVELOPMENT SEED DATA] Japanese prestige botanical concentrate strengthening visible skin radiance, smoothness, and elasticity.',
                'country_of_origin' => 'Japan',
                'manufacturer' => 'Shiseido Co., Ltd.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['dry', 'normal', 'combination', 'sensitive'],
                    'skin_concerns' => ['dullness', 'fine_lines', 'dehydration'],
                    'benefits' => ['Visible botanical glow', 'Silky fast-absorbing veil', 'Boosts following skincare'],
                    'ingredients' => 'Water, Alcohol Denat., Glycerin, Butylene Glycol, Hibiscus Sabdariffa Flower Ferment, Ganoderma Lucidum Extract.',
                    'how_to_use' => 'Pump twice into palms and smooth gently across face and neck morning and night.',
                    'precautions' => 'Store away from direct sunlight.',
                ],
                'variants' => [
                    ['sku' => 'NT-SHI-ULTI-30ML', 'barcode' => '729238196011', 'name' => '30ml Serum Bottle', 'attrs' => ['size' => '30ml'], 'cost' => '26.00', 'price' => '46.00', 'sale' => '42.00', 'qty' => 18, 'batch' => 'BATCH-SHI-U30'],
                    ['sku' => 'NT-SHI-ULTI-50ML', 'barcode' => '729238196028', 'name' => '50ml Signature Bottle', 'attrs' => ['size' => '50ml'], 'cost' => '39.00', 'price' => '68.00', 'sale' => null, 'qty' => 14, 'batch' => 'BATCH-SHI-U50'],
                ],
            ],
            [
                'slug' => 'shiseido-vital-perfection-uplifting-cream',
                'brand_slug' => 'shiseido',
                'category_id' => $moisturizers->id,
                'name' => 'Vital Perfection Uplifting & Firming Cream [Dev Seed]',
                'sku' => 'NT-SHI-VITAL-CRM',
                'short_description' => 'Rich botanical moisturizer formulated for lifted, luminous contour.',
                'description' => '[DEVELOPMENT SEED DATA] Luxurious Japanese firming cream designed to hydrate deeply and support visible skin suppleness.',
                'country_of_origin' => 'Japan',
                'manufacturer' => 'Shiseido Co., Ltd.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1570194065650-d99fb4d8a609?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['dry', 'normal', 'combination'],
                    'skin_concerns' => ['loss_of_firmness', 'dryness', 'fine_lines'],
                    'benefits' => ['Intense lasting nourishment', 'Smooth satin-cream finish', 'Supports firm contour'],
                    'ingredients' => 'Water, Butylene Glycol, Glycerin, Dimethicone, Carthamus Tinctorius Flower Extract, Tocopherol.',
                    'how_to_use' => 'Dot onto cheeks, forehead, nose, and chin and smooth outward gently.',
                    'precautions' => 'Close jar tightly after each application.',
                ],
                'variants' => [
                    ['sku' => 'NT-SHI-VP-50ML', 'barcode' => '729238156237', 'name' => '50ml Enriched Jar', 'attrs' => ['size' => '50ml'], 'cost' => '28.00', 'price' => '48.00', 'sale' => '44.00', 'qty' => 16, 'batch' => 'BATCH-SHI-VP50'],
                ],
            ],
            [
                'slug' => 'romand-glasting-water-gloss',
                'brand_slug' => 'romand',
                'category_id' => $makeup->id,
                'name' => 'Glasting Water Gloss [Dev Seed]',
                'sku' => 'NT-ROM-GWG',
                'short_description' => 'Sheer crystalline water-shine lip gloss with sweet almond nourishment.',
                'description' => '[DEVELOPMENT SEED DATA] Non-sticky translucent gloss adding glass-skin shine over bare lips or lip tints.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'iFamilySC Co., Ltd.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['normal', 'dry'],
                    'skin_concerns' => ['dryness', 'dullness'],
                    'benefits' => ['Translucent glass finish', 'Sweet almond hydration', 'Pairs cleanly over tints'],
                    'ingredients' => 'Hydrogenated Polyisobutene, Diisostearyl Malate, Prunus Amygdalus Dulcis Oil, Tocopheryl Acetate.',
                    'how_to_use' => 'Sweep lightly over lips with silicone tip; wipe wand clean before returning to bottle.',
                    'precautions' => 'Discontinue use if lip sensitivity appears.',
                ],
                'variants' => [
                    ['sku' => 'NT-ROM-GWG-00-METEOR', 'barcode' => '8809625242015', 'name' => '#00 Meteor Track (4g)', 'attrs' => ['shade' => '#00 Meteor Track', 'size' => '4g'], 'cost' => '6.00', 'price' => '12.50', 'sale' => '10.90', 'qty' => 36, 'batch' => 'BATCH-ROM-G00'],
                    ['sku' => 'NT-ROM-GWG-01-SANHO', 'barcode' => '8809625242022', 'name' => '#01 Sanho Crush (4g)', 'attrs' => ['shade' => '#01 Sanho Crush', 'size' => '4g'], 'cost' => '6.00', 'price' => '12.50', 'sale' => null, 'qty' => 32, 'batch' => 'BATCH-ROM-G01'],
                ],
            ],
        ];

        $expandedReceiptItems = [];
        foreach ($expandedSpecs as $spec) {
            $prod = Product::updateOrCreate(
                ['slug' => $spec['slug']],
                [
                    'brand_id' => $brands[$spec['brand_slug']]->id,
                    'category_id' => $spec['category_id'],
                    'name' => $spec['name'],
                    'sku' => $spec['sku'],
                    'short_description' => $spec['short_description'],
                    'description' => $spec['description'],
                    'country_of_origin' => $spec['country_of_origin'],
                    'manufacturer' => $spec['manufacturer'],
                    'status' => 'active',
                    'is_featured' => $spec['is_featured'],
                ]
            );
            $prod->details()->updateOrCreate(
                ['product_id' => $prod->id],
                array_merge($spec['details'], [
                    'product_origin' => $spec['country_of_origin'],
                ])
            );
            $prod->images()->firstOrCreate(
                ['path' => $spec['image']],
                ['alt_text' => $spec['name'], 'is_primary' => true, 'sort_order' => 1]
            );

            foreach ($spec['variants'] as $vSpec) {
                $variant = $prod->variants()->updateOrCreate(
                    ['sku' => $vSpec['sku']],
                    [
                        'barcode' => $vSpec['barcode'],
                        'variant_name' => $vSpec['name'],
                        'attributes' => $vSpec['attrs'],
                        'cost_price' => $vSpec['cost'],
                        'selling_price' => $vSpec['price'],
                        'sale_price' => $vSpec['sale'],
                        'low_stock_threshold' => 5,
                        'is_active' => true,
                    ]
                );
                $expandedReceiptItems[] = [
                    'product_variant_id' => $variant->id,
                    'batch_number' => $vSpec['batch'],
                    'manufacture_date' => now()->subMonths(2)->toDateString(),
                    'expiry_date' => now()->addMonths(14)->toDateString(),
                    'quantity' => $vSpec['qty'],
                    'unit_cost' => $vSpec['cost'],
                ];
            }
        }

        if (! PurchaseReceipt::where('receipt_number', 'PR-SEED-2026-002')->exists() && count($expandedReceiptItems) > 0) {
            $expandedDraft = $inventoryService->createDraftPurchaseReceipt([
                'supplier_id' => $supplierKorea->id,
                'receipt_number' => 'PR-SEED-2026-002',
                'reference_invoice' => 'INV-MULTI-2026B',
                'received_date' => now()->toDateString(),
                'currency' => 'USD',
                'notes' => 'Expanded multi-brand skincare catalog batch receipt',
                'items' => $expandedReceiptItems,
            ], $inventoryStaff);

            $inventoryService->confirmPurchaseReceipt($expandedDraft, $inventoryStaff);
        }

        // 6C. Complete All-Skin-Type & All-Category Coverage (Dry, Oily, Sensitive, Combination, Acne-Prone, Normal)
        $allSkinCategorySpecs = [
            [
                'slug' => 'cosrx-aloe-soothing-sun-cream-spf50',
                'brand_slug' => 'cosrx',
                'category_id' => $sunscreen->id,
                'name' => 'Aloe Soothing Sun Cream SPF50+ [Dev Seed]',
                'sku' => 'NT-COSRX-ALOESPF',
                'short_description' => 'Lightweight daily hydrating sun cream with aloe leaf extract.',
                'description' => '[DEVELOPMENT SEED DATA] Comforting UV defense sunscreen formulated without white cast for dry, sensitive, normal, and combination skin.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'COSRX Inc.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['dry', 'normal', 'sensitive', 'combination'],
                    'skin_concerns' => ['uv_protection', 'dehydration', 'dryness'],
                    'benefits' => ['SPF50+ PA+++ UV defense', 'Soothing Aloe hydration', 'Zero white cast'],
                    'ingredients' => 'Water, Ethylhexyl Methoxycinnamate, Glycerin, Propylene Glycol, Aloe Arborescens Leaf Extract.',
                    'how_to_use' => 'Apply generously 15 minutes before sun exposure as the final morning skincare step.',
                    'precautions' => 'Reapply every 2–3 hours during prolonged outdoor activity.',
                ],
                'variants' => [
                    ['sku' => 'NT-COSRX-ALOE-50ML', 'barcode' => '8809416470054', 'name' => '50ml Sun Cream', 'attrs' => ['size' => '50ml'], 'cost' => '7.50', 'price' => '14.50', 'sale' => '12.90', 'qty' => 40, 'batch' => 'BATCH-COSRX-AS50'],
                ],
            ],
            [
                'slug' => 'cosrx-oil-free-ultra-moisturizing-lotion',
                'brand_slug' => 'cosrx',
                'category_id' => $moisturizers->id,
                'name' => 'Oil-Free Ultra-Moisturizing Lotion [Dev Seed]',
                'sku' => 'NT-COSRX-OF-LOTION',
                'short_description' => '70.8% Birch Sap weightless calming lotion for oily and acne-prone skin.',
                'description' => '[DEVELOPMENT SEED DATA] Breathable non-comedogenic daily lotion that hydrates cleanly without clogging pores.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'COSRX Inc.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1556228852-80b6e5eeff06?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'acne-prone', 'normal', 'sensitive'],
                    'skin_concerns' => ['oiliness', 'acne', 'dehydration'],
                    'benefits' => ['70% Birch Sap calm hydration', 'Oil-free breathable finish', 'Balances oily & BHA-treated skin'],
                    'ingredients' => 'Betula Platyphylla Japonica Juice, Butylene Glycol, Glycerin, Dimethicone, Panthenol, Allantoin.',
                    'how_to_use' => 'Press 1–2 pumps over cleansed face and neck morning and night.',
                    'precautions' => 'Store tightly capped away from heat.',
                ],
                'variants' => [
                    ['sku' => 'NT-COSRX-OF-100ML', 'barcode' => '8809416470061', 'name' => '100ml Pump Bottle', 'attrs' => ['size' => '100ml'], 'cost' => '9.00', 'price' => '17.50', 'sale' => '15.50', 'qty' => 35, 'batch' => 'BATCH-COSRX-OF100'],
                ],
            ],
            [
                'slug' => 'cosrx-aha-bha-clarifying-treatment-toner',
                'brand_slug' => 'cosrx',
                'category_id' => $cleansers->id,
                'name' => 'AHA/BHA Clarifying Treatment Toner [Dev Seed]',
                'sku' => 'NT-COSRX-AHABHA',
                'short_description' => 'Mineral-water mist toner to sweep away flakes and refine pores.',
                'description' => '[DEVELOPMENT SEED DATA] Daily low-concentration glycolic and betaine salicylate toner preparing clean skin for serums.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'COSRX Inc.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'acne-prone', 'normal', 'dry'],
                    'skin_concerns' => ['pores', 'uneven_tone', 'dullness'],
                    'benefits' => ['Prevents whiteheads & blackheads', 'Alcohol-free botanical mist', 'Preps pH balance'],
                    'ingredients' => 'Water, Salix Alba Bark Water, Pyrus Malus Fruit Water, Glycolic Acid, Betaine Salicylate.',
                    'how_to_use' => 'Mist onto a cotton pad and sweep across face after cleansing morning and night.',
                    'precautions' => 'Always pair with daily SPF.',
                ],
                'variants' => [
                    ['sku' => 'NT-COSRX-ABT-150ML', 'barcode' => '8809416470078', 'name' => '150ml Mist Bottle', 'attrs' => ['size' => '150ml'], 'cost' => '6.50', 'price' => '13.00', 'sale' => '11.50', 'qty' => 40, 'batch' => 'BATCH-COSRX-AB150'],
                ],
            ],
            [
                'slug' => 'la-roche-posay-toleriane-hydrating-gentle-cleanser',
                'brand_slug' => 'la-roche-posay',
                'category_id' => $cleansers->id,
                'name' => 'Toleriane Hydrating Gentle Cleanser [Dev Seed]',
                'sku' => 'NT-LRP-TOLERIANE',
                'short_description' => 'Ceramide-3 and Niacinamide creamy wash for dry and sensitive skin.',
                'description' => '[DEVELOPMENT SEED DATA] Soap-free, sulfate-free dermatological milk cleanser keeping healthy lipid moisture intact.',
                'country_of_origin' => 'France',
                'manufacturer' => 'La Roche-Posay Laboratoire Dermatologique',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['dry', 'sensitive', 'normal', 'combination'],
                    'skin_concerns' => ['dryness', 'redness', 'dehydration'],
                    'benefits' => ['Ceramide-3 & Niacinamide wash', 'Zero tightness after rinsing', 'Fragrance & sulfate free'],
                    'ingredients' => 'Aqua, Glycerin, Pentaerythrityl Tetraethylhexanoate, Niacinamide, Ceramide NP, Panthenol.',
                    'how_to_use' => 'Gently massage onto damp face with warm water and rinse clean.',
                    'precautions' => 'Safe for daily reactive skin care.',
                ],
                'variants' => [
                    ['sku' => 'NT-LRP-TOL-200ML', 'barcode' => '3337875571289', 'name' => '200ml Pump Cleanser', 'attrs' => ['size' => '200ml'], 'cost' => '9.20', 'price' => '18.00', 'sale' => '15.90', 'qty' => 28, 'batch' => 'BATCH-LRP-TOL2'],
                ],
            ],
            [
                'slug' => 'the-ordinary-natural-moisturizing-factors-ha',
                'brand_slug' => 'the-ordinary',
                'category_id' => $moisturizers->id,
                'name' => 'Natural Moisturizing Factors + HA [Dev Seed]',
                'sku' => 'NT-ORD-NMF-HA',
                'short_description' => 'Amino acids, ceramides and hyaluronic acid daily surface cream.',
                'description' => '[DEVELOPMENT SEED DATA] Universal non-greasy barrier moisturizer suited to every skin type from dry to acne-prone.',
                'country_of_origin' => 'Canada',
                'manufacturer' => 'DECIEM Inc.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['normal', 'dry', 'combination', 'oily', 'sensitive', 'acne-prone'],
                    'skin_concerns' => ['dehydration', 'dryness', 'redness'],
                    'benefits' => ['Non-greasy universal moisture', 'Amino acid & ceramide shield', 'Silicone & alcohol free'],
                    'ingredients' => 'Aqua, Caprylic/Capric Triglyceride, Cetyl Alcohol, Propanediol, Sodium Hyaluronate, Arginine, Glycine.',
                    'how_to_use' => 'Apply after water-based serums for lasting surface hydration.',
                    'precautions' => 'External use only.',
                ],
                'variants' => [
                    ['sku' => 'NT-ORD-NMF-100ML', 'barcode' => '769915190755', 'name' => '100ml Tube', 'attrs' => ['size' => '100ml'], 'cost' => '5.40', 'price' => '11.00', 'sale' => '9.80', 'qty' => 50, 'batch' => 'BATCH-ORD-NMF100'],
                ],
            ],
            [
                'slug' => 'the-ordinary-ascorbyl-glucoside-12-vitamin-c',
                'brand_slug' => 'the-ordinary',
                'category_id' => $serums->id,
                'name' => 'Ascorbyl Glucoside Solution 12% Vitamin C [Dev Seed]',
                'sku' => 'NT-ORD-VITC12',
                'short_description' => 'Stabilized water-soluble Vitamin C brightening serum for radiant tone.',
                'description' => '[DEVELOPMENT SEED DATA] Gentle daily antioxidant serum targeting dullness, dark spots, and uneven complexion.',
                'country_of_origin' => 'Canada',
                'manufacturer' => 'DECIEM Inc.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['normal', 'combination', 'oily', 'dry', 'sensitive'],
                    'skin_concerns' => ['dullness', 'uneven_tone', 'fine_lines'],
                    'benefits' => ['12% stabilized Vitamin C', 'Brightens uneven skin tone', 'Gentle non-stinging formula'],
                    'ingredients' => 'Aqua, Ascorbyl Glucoside, Propanediol, Aminomethyl Propanol, Triethanolamine.',
                    'how_to_use' => 'Smooth 2–3 drops across cleansed face morning and night.',
                    'precautions' => 'Avoid pairing directly with strong acids in the same routine.',
                ],
                'variants' => [
                    ['sku' => 'NT-ORD-VC12-30ML', 'barcode' => '769915190373', 'name' => '30ml Dropper Bottle', 'attrs' => ['size' => '30ml'], 'cost' => '7.00', 'price' => '14.90', 'sale' => '12.90', 'qty' => 36, 'batch' => 'BATCH-ORD-VC12'],
                ],
            ],
            [
                'slug' => 'shiseido-urban-environment-oil-free-spf42',
                'brand_slug' => 'shiseido',
                'category_id' => $sunscreen->id,
                'name' => 'Urban Environment Oil-Free UV Protector SPF42 [Dev Seed]',
                'sku' => 'NT-SHI-UV-OF42',
                'short_description' => 'Matte hyaluronic UV veil protecting oily and combination skin daily.',
                'description' => '[DEVELOPMENT SEED DATA] Shine-control Japanese mineral sunscreen doubles as an invisible primer under daily makeup.',
                'country_of_origin' => 'Japan',
                'manufacturer' => 'Shiseido Co., Ltd.',
                'is_featured' => true,
                'image' => 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'acne-prone', 'sensitive', 'normal'],
                    'skin_concerns' => ['uv_protection', 'oiliness', 'pores'],
                    'benefits' => ['Oil-free matte SPF42 filter', 'Prevents midday shine', 'Smooth primer texture'],
                    'ingredients' => 'Water, Dimethicone, Zinc Oxide, Ethylhexyl Methoxycinnamate, Sodium Hyaluronate.',
                    'how_to_use' => 'Shake well before use and apply evenly every morning.',
                    'precautions' => 'Remove thoroughly with cleanser each evening.',
                ],
                'variants' => [
                    ['sku' => 'NT-SHI-UV42-30ML', 'barcode' => '729238184511', 'name' => '30ml Matte UV Fluid', 'attrs' => ['size' => '30ml'], 'cost' => '21.00', 'price' => '38.00', 'sale' => '34.00', 'qty' => 22, 'batch' => 'BATCH-SHI-UV42'],
                ],
            ],
            [
                'slug' => 'romand-nu-zero-cushion-spf24',
                'brand_slug' => 'romand',
                'category_id' => $makeup->id,
                'name' => 'Nu Zero Cushion SPF24 PA++ [Dev Seed]',
                'sku' => 'NT-ROM-NUZERO',
                'short_description' => 'Featherlight semi-matte skin cushion for seamless pore-blurring wear.',
                'description' => '[DEVELOPMENT SEED DATA] Clean breathable cushion compact suited to all skin types in humid Cambodian weather.',
                'country_of_origin' => 'South Korea',
                'manufacturer' => 'iFamilySC Co., Ltd.',
                'is_featured' => false,
                'image' => 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85',
                'details' => [
                    'skin_types' => ['oily', 'combination', 'normal', 'acne-prone', 'sensitive', 'dry'],
                    'skin_concerns' => ['uneven_tone', 'pores', 'oiliness'],
                    'benefits' => ['Transfer-resistant semi-matte', 'Buildable sheer-to-medium fit', 'Contains Niacinamide care'],
                    'ingredients' => 'Water, Cyclopentasiloxane, Titanium Dioxide, Ethylhexyl Methoxycinnamate, Niacinamide, Adenosine.',
                    'how_to_use' => 'Press puff gently into cushion sponge and tap evenly across cheeks, T-zone, and chin.',
                    'precautions' => 'Keep inner compact lid sealed tightly after use.',
                ],
                'variants' => [
                    ['sku' => 'NT-ROM-NZ-03NAT', 'barcode' => '8809625245115', 'name' => '#03 Natural 21 (15g)', 'attrs' => ['shade' => '#03 Natural 21', 'size' => '15g'], 'cost' => '10.00', 'price' => '18.90', 'sale' => '16.50', 'qty' => 26, 'batch' => 'BATCH-ROM-NZ21'],
                    ['sku' => 'NT-ROM-NZ-04BEIGE', 'barcode' => '8809625245122', 'name' => '#04 Beige 23 (15g)', 'attrs' => ['shade' => '#04 Beige 23', 'size' => '15g'], 'cost' => '10.00', 'price' => '18.90', 'sale' => null, 'qty' => 24, 'batch' => 'BATCH-ROM-NZ23'],
                ],
            ],
        ];

        $phase3ReceiptItems = [];
        foreach ($allSkinCategorySpecs as $spec) {
            $prod = Product::updateOrCreate(
                ['slug' => $spec['slug']],
                [
                    'brand_id' => $brands[$spec['brand_slug']]->id,
                    'category_id' => $spec['category_id'],
                    'name' => $spec['name'],
                    'sku' => $spec['sku'],
                    'short_description' => $spec['short_description'],
                    'description' => $spec['description'],
                    'country_of_origin' => $spec['country_of_origin'],
                    'manufacturer' => $spec['manufacturer'],
                    'status' => 'active',
                    'is_featured' => $spec['is_featured'],
                ]
            );
            $prod->details()->updateOrCreate(
                ['product_id' => $prod->id],
                array_merge($spec['details'], [
                    'product_origin' => $spec['country_of_origin'],
                ])
            );
            $prod->images()->firstOrCreate(
                ['path' => $spec['image']],
                ['alt_text' => $spec['name'], 'is_primary' => true, 'sort_order' => 1]
            );

            foreach ($spec['variants'] as $vSpec) {
                $variant = $prod->variants()->updateOrCreate(
                    ['sku' => $vSpec['sku']],
                    [
                        'barcode' => $vSpec['barcode'],
                        'variant_name' => $vSpec['name'],
                        'attributes' => $vSpec['attrs'],
                        'cost_price' => $vSpec['cost'],
                        'selling_price' => $vSpec['price'],
                        'sale_price' => $vSpec['sale'],
                        'low_stock_threshold' => 5,
                        'is_active' => true,
                    ]
                );
                $phase3ReceiptItems[] = [
                    'product_variant_id' => $variant->id,
                    'batch_number' => $vSpec['batch'],
                    'manufacture_date' => now()->subMonths(2)->toDateString(),
                    'expiry_date' => now()->addMonths(15)->toDateString(),
                    'quantity' => $vSpec['qty'],
                    'unit_cost' => $vSpec['cost'],
                ];
            }
        }

        if (! PurchaseReceipt::where('receipt_number', 'PR-SEED-2026-003')->exists() && count($phase3ReceiptItems) > 0) {
            $phase3Draft = $inventoryService->createDraftPurchaseReceipt([
                'supplier_id' => $supplierKorea->id,
                'receipt_number' => 'PR-SEED-2026-003',
                'reference_invoice' => 'INV-SKIN-ALL-2026C',
                'received_date' => now()->toDateString(),
                'currency' => 'USD',
                'notes' => 'All skin types and category coverage batch receipt',
                'items' => $phase3ReceiptItems,
            ], $inventoryStaff);

            $inventoryService->confirmPurchaseReceipt($phase3Draft, $inventoryStaff);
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
