<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\Product;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_admin_can_update_product_images_list_purchase_receipts_and_reset_staff_password(): void
    {
        $admin = User::where('email', 'admin@novatrend.local')->firstOrFail();
        $product = Product::firstOrFail();

        $updateProduct = $this->actingAs($admin)->patchJson("/api/v1/admin/products/{$product->id}", [
            'name' => $product->name,
            'replace_images' => true,
            'images' => [
                [
                    'path' => 'https://cdn.example.com/updated-serum.jpg',
                    'alt_text' => 'Updated Serum Photo',
                    'is_primary' => true,
                ],
            ],
        ]);

        $updateProduct->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.images.0.url', 'https://cdn.example.com/updated-serum.jpg');

        $receiptsIndex = $this->actingAs($admin)->getJson('/api/v1/admin/purchase-receipts');
        $receiptsIndex->assertStatus(200)
            ->assertJsonPath('success', true);

        $staffCreate = $this->actingAs($admin)->postJson('/api/v1/admin/customers', [
            'name' => 'Order Operator',
            'email' => 'operator@novatrend.local',
            'password' => 'InitialPass123!',
            'user_type' => 'staff',
            'status' => 'active',
            'roles' => ['order-staff'],
        ]);

        $staffCreate->assertStatus(201);
        $staffId = $staffCreate->json('data.id');

        $staffUpdate = $this->actingAs($admin)->patchJson("/api/v1/admin/customers/{$staffId}", [
            'name' => 'Order Operator Updated',
            'password' => 'UpdatedPass456!',
            'roles' => ['manager'],
        ]);

        $staffUpdate->assertStatus(200)
            ->assertJsonPath('data.name', 'Order Operator Updated')
            ->assertJsonPath('data.roles.0', 'manager');

        $this->actingAs($admin)
            ->deleteJson("/api/v1/admin/customers/{$staffId}")
            ->assertStatus(200)
            ->assertJsonPath('success', true);
    }

    public function test_admin_banner_crud_variant_sync_and_realtime_pulse_endpoints_work(): void
    {
        $admin = User::where('email', 'admin@novatrend.local')->firstOrFail();

        $bannerCreate = $this->actingAs($admin)->postJson('/api/v1/admin/banners', [
            'title' => 'Glass Skin Serum Launch',
            'badge_text' => 'AUTHENTIC K-BEAUTY',
            'subtitle' => 'Fresh batch arrivals from Seoul & Paris',
            'highlight_text' => 'Panthenol B5 + Centella',
            'image_path' => 'https://cdn.example.com/banner-hero.jpg',
            'link_url' => '/shop?category=serums-essences',
            'cta_label' => 'Shop Serums',
            'secondary_cta_label' => 'Explore Brands',
            'secondary_cta_url' => '/brands',
            'text_alignment' => 'left',
            'show_text_overlay' => true,
            'overlay_opacity' => 50,
            'position' => 'home_hero',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $bannerCreate->assertStatus(201)
            ->assertJsonPath('data.title', 'Glass Skin Serum Launch')
            ->assertJsonPath('data.badge_text', 'AUTHENTIC K-BEAUTY')
            ->assertJsonPath('data.highlight_text', 'Panthenol B5 + Centella')
            ->assertJsonPath('data.cta_label', 'Shop Serums')
            ->assertJsonPath('data.text_alignment', 'left')
            ->assertJsonPath('data.show_text_overlay', true)
            ->assertJsonPath('data.overlay_opacity', 50)
            ->assertJsonPath('data.is_active', true);

        $bannerId = $bannerCreate->json('data.id');

        $this->actingAs($admin)
            ->patchJson("/api/v1/admin/banners/{$bannerId}", [
                'sort_order' => 2,
                'text_alignment' => 'image_only',
                'show_text_overlay' => false,
                'overlay_opacity' => 15,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.sort_order', 2)
            ->assertJsonPath('data.text_alignment', 'image_only')
            ->assertJsonPath('data.show_text_overlay', false)
            ->assertJsonPath('data.overlay_opacity', 15);

        $this->actingAs($admin)
            ->patchJson('/api/v1/admin/cms-settings', [
                'announcement_text' => 'Botanical Week • Free Phnom Penh Delivery over $35',
                'closing_headline' => 'Calm clinical care every day.',
                'home_sections' => [
                    ['key' => 'hero', 'visible' => true, 'title' => '', 'subtitle' => ''],
                    ['key' => 'best_sellers', 'visible' => true, 'title' => 'Top Picks', 'subtitle' => ''],
                    ['key' => 'recently_viewed', 'visible' => false, 'title' => '', 'subtitle' => ''],
                ],
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.announcement_text', 'Botanical Week • Free Phnom Penh Delivery over $35')
            ->assertJsonPath('data.closing_headline', 'Calm clinical care every day.')
            ->assertJsonPath('data.home_sections.1.title', 'Top Picks');

        $this->getJson('/api/v1/home')
            ->assertStatus(200)
            ->assertJsonPath('data.cms.announcement_text', 'Botanical Week • Free Phnom Penh Delivery over $35')
            ->assertJsonPath('data.cms.closing_headline', 'Calm clinical care every day.')
            ->assertJsonPath('data.cms.home_sections.1.title', 'Top Picks');

        $this->actingAs($admin)
            ->deleteJson("/api/v1/admin/banners/{$bannerId}")
            ->assertStatus(200);

        // CMS Pages CRUD + Public lookup (including seeded defaults & custom page)
        $pagesList = $this->actingAs($admin)->getJson('/api/v1/admin/pages');
        $pagesList->assertStatus(200);
        $this->assertGreaterThanOrEqual(5, count($pagesList->json('data')));

        $customPage = $this->actingAs($admin)->postJson('/api/v1/admin/pages', [
            'slug' => 'botanical-authenticity',
            'eyebrow' => 'QUALITY CHARTER',
            'title' => 'Authenticity Charter',
            'title_km' => 'ធម្មនុញ្ញភាពសុទ្ធ',
            'content' => 'Every serum carries a verified batch code.',
            'content_km' => 'ផលិតផលនីមួយៗមានលេខកូដត្រួតពិនិត្យត្រឹមត្រូវ។',
            'is_published' => true,
        ]);
        $customPage->assertStatus(201)->assertJsonPath('data.slug', 'botanical-authenticity');
        $pageId = $customPage->json('data.id');

        $this->getJson('/api/v1/pages/about')
            ->assertStatus(200)
            ->assertJsonPath('data.slug', 'about');
        $this->getJson('/api/v1/pages/botanical-authenticity')
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Authenticity Charter');

        $this->actingAs($admin)
            ->patchJson("/api/v1/admin/pages/{$pageId}", ['title' => 'Updated Authenticity Charter'])
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Updated Authenticity Charter');
        $this->actingAs($admin)
            ->deleteJson("/api/v1/admin/pages/{$pageId}")
            ->assertStatus(200);

        // Media Library upload, dimension detection, alt text update, and delete
        Storage::fake('public');
        $uploadRes = $this->actingAs($admin)->post('/api/v1/admin/media', [
            'file' => UploadedFile::fake()->image('hero-2560x1000.png', 256, 100),
            'folder' => 'banners',
            'alt_text' => 'Botanical Serum Hero',
        ]);
        $uploadRes->assertStatus(201)
            ->assertJsonPath('data.folder', 'banners')
            ->assertJsonPath('data.width', 256)
            ->assertJsonPath('data.height', 100);
        $mediaId = $uploadRes->json('data.id');

        $this->actingAs($admin)
            ->patchJson("/api/v1/admin/media/{$mediaId}", ['alt_text' => 'Updated Alt'])
            ->assertStatus(200)
            ->assertJsonPath('data.alt_text', 'Updated Alt');
        $this->actingAs($admin)
            ->deleteJson("/api/v1/admin/media/{$mediaId}")
            ->assertStatus(200);

        $pulse = $this->getJson('/api/v1/catalog/pulse');
        $pulse->assertStatus(200)
            ->assertJsonStructure(['success', 'data' => ['catalog_version', 'active_products_count', 'usd_to_khr_rate', 'server_time']]);

        $liveSummary = $this->actingAs($admin)->getJson('/api/v1/admin/live-summary');
        $liveSummary->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'pending_orders',
                    'pending_aba_payments',
                    'low_stock_variants_count',
                    'near_expiry_batches_count',
                    'server_time',
                ],
            ]);

        $this->getJson('/api/v1/products?in_stock=true')
            ->assertStatus(200)
            ->assertJsonPath('success', true);
    }
}
