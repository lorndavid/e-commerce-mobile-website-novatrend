<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Banner;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Page;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Resources\BannerResource;
use App\Modules\Catalog\Resources\BrandResource;
use App\Modules\Catalog\Resources\CategoryResource;
use App\Modules\Catalog\Resources\PageResource;
use App\Modules\Catalog\Resources\ProductResource;
use App\Modules\Catalog\Services\CatalogQueryService;
use App\Modules\Delivery\Models\DeliveryProvider;
use App\Modules\Settings\Models\Setting;
use App\Support\Money\MoneyCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PublicCatalogController extends Controller
{
    public function pulse(): JsonResponse
    {
        $timestamps = [
            Product::withTrashed()->max('updated_at'),
            DB::table('product_variants')->max('updated_at'),
            DB::table('inventory_batches')->max('updated_at'),
            Category::max('updated_at'),
            Brand::max('updated_at'),
            Banner::max('updated_at'),
            Page::max('updated_at'),
            DeliveryProvider::max('updated_at'),
            Setting::max('updated_at'),
        ];
        $activeProducts = Product::where('status', 'active')->count();
        $version = md5(implode('|', array_map(fn ($v) => (string) ($v ?? '0'), $timestamps)).'|'.$activeProducts);

        return ApiResponse::success([
            'catalog_version' => $version,
            'active_products_count' => $activeProducts,
            'usd_to_khr_rate' => Setting::exchangeRate(),
            'server_time' => now()->toIso8601String(),
        ], 'Catalog pulse retrieved');
    }

    public function home(): JsonResponse
    {
        $banners = Banner::active()->get();

        $brands = Brand::where('status', 'active')
            ->withCount(['products' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->take(24)
            ->get();

        $categories = Category::where('status', 'active')
            ->whereNull('parent_id')
            ->with(['children' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('sort_order')
            ->get();

        $featuredProducts = Product::with(['brand', 'category', 'details', 'images', 'activeVariants.batches'])
            ->where('status', 'active')
            ->where('is_featured', true)
            ->latest('id')
            ->take(14)
            ->get();

        $newArrivals = Product::with(['brand', 'category', 'details', 'images', 'activeVariants.batches'])
            ->where('status', 'active')
            ->latest('created_at')
            ->latest('id')
            ->take(14)
            ->get();

        $deliveryProviders = $this->formatActiveDeliveryProviders();

        return ApiResponse::success([
            'banners' => BannerResource::collection($banners),
            'featured_brands' => BrandResource::collection($brands),
            'categories' => CategoryResource::collection($categories),
            'featured_products' => ProductResource::collection($featuredProducts),
            'new_arrivals' => ProductResource::collection($newArrivals),
            'delivery_providers' => $deliveryProviders,
            'currency_info' => [
                'default_currency' => 'USD',
                'display_currencies' => ['USD', 'KHR'],
                'usd_to_khr_rate' => Setting::exchangeRate(),
            ],
            'cms' => [
                'announcement_text' => (string) Setting::getValue('announcement_text', ''),
                'announcement_text_km' => (string) Setting::getValue('announcement_text_km', ''),
                'closing_tag' => (string) Setting::getValue('closing_tag', ''),
                'closing_headline' => (string) Setting::getValue('closing_headline', ''),
                'home_sections' => AdminBannerController::resolveHomeSections(),
            ],
        ], 'Home page data retrieved successfully');
    }

    public function products(Request $request, CatalogQueryService $queryService): JsonResponse
    {
        $products = $queryService->filterProducts($request, true);

        return ApiResponse::success(
            ProductResource::collection($products),
            'Products retrieved successfully'
        );
    }

    public function productShow(string $slug): JsonResponse
    {
        $product = Product::with([
            'brand',
            'category',
            'details',
            'images',
            'activeVariants.batches',
        ])
            ->where('slug', $slug)
            ->where('status', 'active')
            ->firstOrFail();

        return ApiResponse::success(new ProductResource($product), 'Product retrieved successfully');
    }

    public function categories(): JsonResponse
    {
        $categories = Category::where('status', 'active')
            ->whereNull('parent_id')
            ->with(['children' => fn ($q) => $q->where('status', 'active')])
            ->withCount(['products' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('sort_order')
            ->get();

        return ApiResponse::success(
            CategoryResource::collection($categories),
            'Categories retrieved successfully'
        );
    }

    public function categoryShow(Request $request, string $slug, CatalogQueryService $queryService): JsonResponse
    {
        $category = Category::where('slug', $slug)
            ->where('status', 'active')
            ->with(['children' => fn ($q) => $q->where('status', 'active')])
            ->firstOrFail();

        $request->merge(['category' => $category->slug]);
        $products = $queryService->filterProducts($request, true);

        return ApiResponse::success([
            'category' => new CategoryResource($category),
            'products' => ProductResource::collection($products)->resolve(),
        ], 'Category details retrieved successfully', [
            'current_page' => $products->currentPage(),
            'per_page' => $products->perPage(),
            'total' => $products->total(),
            'last_page' => $products->lastPage(),
        ]);
    }

    public function brands(): JsonResponse
    {
        $brands = Brand::where('status', 'active')
            ->withCount(['products' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->get();

        return ApiResponse::success(
            BrandResource::collection($brands),
            'Brands retrieved successfully'
        );
    }

    public function brandShow(Request $request, string $slug, CatalogQueryService $queryService): JsonResponse
    {
        $brand = Brand::where('slug', $slug)
            ->where('status', 'active')
            ->firstOrFail();

        $request->merge(['brand' => $brand->slug]);
        $products = $queryService->filterProducts($request, true);

        return ApiResponse::success([
            'brand' => new BrandResource($brand),
            'products' => ProductResource::collection($products)->resolve(),
        ], 'Brand details retrieved successfully', [
            'current_page' => $products->currentPage(),
            'per_page' => $products->perPage(),
            'total' => $products->total(),
            'last_page' => $products->lastPage(),
        ]);
    }

    public function banners(): JsonResponse
    {
        $banners = Banner::active()->get();

        return ApiResponse::success(
            BannerResource::collection($banners),
            'Banners retrieved successfully'
        );
    }

    public function pages(): JsonResponse
    {
        Page::ensureDefaultsSeeded();

        $pages = Page::query()
            ->where('is_published', true)
            ->orderBy('id')
            ->get();

        return ApiResponse::success(
            PageResource::collection($pages),
            'CMS pages retrieved successfully'
        );
    }

    public function pageShow(string $slug): JsonResponse
    {
        Page::ensureDefaultsSeeded();

        $page = Page::query()
            ->where('slug', $slug)
            ->where('is_published', true)
            ->firstOrFail();

        return ApiResponse::success(
            new PageResource($page),
            'CMS page retrieved successfully'
        );
    }

    public function deliveryProviders(): JsonResponse
    {
        return ApiResponse::success(
            $this->formatActiveDeliveryProviders(),
            'Active delivery couriers retrieved successfully'
        );
    }

    private function formatActiveDeliveryProviders(): array
    {
        return DeliveryProvider::query()
            ->where('is_active', true)
            ->orderByRaw("CASE WHEN code = 'jnt_cambodia' THEN 0 WHEN code = 'vireak_buntham' THEN 1 ELSE 2 END")
            ->orderBy('id')
            ->get()
            ->map(fn (DeliveryProvider $provider) => [
                'id' => $provider->id,
                'name' => $provider->name,
                'code' => $provider->code,
                'contact_phone' => $provider->contact_phone,
                'shipping_fee' => MoneyCalculator::normalize((string) ($provider->shipping_fee ?? Setting::shippingFeeUsd())),
                'estimated_days' => $provider->estimated_days ?? '1–3 business days',
                'description' => $provider->description,
                'tracking_url_template' => $provider->tracking_url_template,
            ])
            ->values()
            ->all();
    }
}
