<?php

namespace Tests\Feature;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_product_listing_search_filters_and_detail_work(): void
    {
        // Root endpoint returns clean API status JSON instead of default Laravel welcome view
        $this->getJson('/')
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'online');

        // Home endpoint
        $this->getJson('/api/v1/home')
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'data' => [
                    'banners',
                    'featured_brands',
                    'categories',
                    'featured_products',
                    'new_arrivals',
                    'currency_info',
                ],
            ]);

        // Filter by skin_type
        $skinTypeResp = $this->getJson('/api/v1/products?skin_type=sensitive');
        $skinTypeResp->assertStatus(200);
        $this->assertGreaterThanOrEqual(2, count($skinTypeResp->json('data')));

        // Filter by skin_concern
        $concernResp = $this->getJson('/api/v1/products?skin_concern=sun_damage');
        $concernResp->assertStatus(200);
        $this->assertCount(1, $concernResp->json('data'));
        $this->assertStringContainsString('Anthelios', $concernResp->json('data.0.name'));

        // Search by keyword
        $searchResp = $this->getJson('/api/v1/products?search=Snail');
        $searchResp->assertStatus(200);
        $this->assertCount(1, $searchResp->json('data'));

        // Filter by price range
        $priceResp = $this->getJson('/api/v1/products?min_price=20&max_price=25');
        $priceResp->assertStatus(200);
        $this->assertCount(1, $priceResp->json('data'));

        // Product detail by slug
        $detailResp = $this->getJson('/api/v1/products/advanced-snail-96-mucin-power-essence-sample');
        $detailResp->assertStatus(200)
            ->assertJsonPath('data.slug', 'advanced-snail-96-mucin-power-essence-sample')
            ->assertJsonCount(2, 'data.variants');
    }

    public function test_inactive_product_is_hidden_from_public_catalog(): void
    {
        $brand = Brand::firstOrFail();
        $category = Category::firstOrFail();

        $inactiveProduct = Product::create([
            'brand_id' => $brand->id,
            'category_id' => $category->id,
            'name' => 'Secret Unreleased Serum',
            'slug' => 'secret-unreleased-serum',
            'country_of_origin' => 'Japan',
            'status' => 'inactive',
            'is_featured' => false,
        ]);

        $this->getJson('/api/v1/products/secret-unreleased-serum')
            ->assertStatus(404);

        $listResp = $this->getJson('/api/v1/products?search=Unreleased');
        $listResp->assertStatus(200);
        $this->assertCount(0, $listResp->json('data'));
    }

    public function test_public_catalog_routes_emit_cloudflare_cdn_cache_headers_and_pulse_disables_caching(): void
    {
        foreach ([
            '/api/v1/home',
            '/api/v1/products',
            '/api/v1/categories',
            '/api/v1/brands',
            '/api/v1/banners',
            '/api/v1/pages',
        ] as $endpoint) {
            $response = $this->getJson($endpoint);
            $response->assertStatus(200);

            $cacheControl = (string) $response->headers->get('Cache-Control');
            $this->assertStringContainsString('public', $cacheControl);
            $this->assertStringContainsString('max-age=60', $cacheControl);
            $this->assertStringContainsString('s-maxage=300', $cacheControl);
            $this->assertStringContainsString('stale-while-revalidate=600', $cacheControl);

            $this->assertStringContainsString('max-age=300', (string) $response->headers->get('CDN-Cache-Control'));
            $this->assertStringContainsString('max-age=300', (string) $response->headers->get('Cloudflare-CDN-Cache-Control'));
        }

        $pulseResp = $this->getJson('/api/v1/catalog/pulse');
        $pulseResp->assertStatus(200);
        $this->assertStringContainsString('no-store', (string) $pulseResp->headers->get('Cache-Control'));
        $this->assertSame('no-store', $pulseResp->headers->get('CDN-Cache-Control'));
    }

    public function test_catalog_and_settings_have_clean_production_labels_without_dev_seed_tags(): void
    {
        foreach (Brand::all() as $brand) {
            $this->assertDoesNotMatchRegularExpression('/dev\s*(seed|sample)/i', $brand->name);
            $this->assertDoesNotMatchRegularExpression('/dev\s*(seed|sample)/i', (string) $brand->description);
        }

        foreach (Product::all() as $product) {
            $this->assertDoesNotMatchRegularExpression('/dev\s*(seed|sample)|development\s*seed/i', $product->name);
            $this->assertDoesNotMatchRegularExpression('/dev\s*(seed|sample)|development\s*seed/i', (string) $product->description);
        }

        $legacyBrand = Brand::firstOrFail();
        $legacyBrand->update(['name' => 'Test Brand (Dev Sample)', 'description' => '[DEV SEED] Description']);
        $legacyProduct = Product::firstOrFail();
        $legacyProduct->update(['name' => 'Test Essence [Dev Seed]', 'description' => '[DEVELOPMENT SEED DATA] Clean']);

        $migration = require database_path('migrations/2026_12_18_000001_clean_dev_seed_labels.php');
        $migration->up();

        $this->assertSame('Test Brand', $legacyBrand->fresh()->name);
        $this->assertSame('Description', $legacyBrand->fresh()->description);
        $this->assertSame('Test Essence', $legacyProduct->fresh()->name);
        $this->assertSame('Clean', $legacyProduct->fresh()->description);
    }
}
