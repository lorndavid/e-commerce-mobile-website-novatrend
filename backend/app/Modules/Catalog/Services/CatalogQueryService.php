<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Product;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;

class CatalogQueryService
{
    public function filterProducts(Request $request, bool $publicOnly = true): LengthAwarePaginator
    {
        $query = Product::query()->with([
            'brand',
            'category',
            'details',
            'images',
            $publicOnly ? 'activeVariants.batches' : 'variants.batches',
        ]);

        if ($publicOnly) {
            $query->where('products.status', 'active')
                ->whereHas('brand', fn ($q) => $q->where('status', 'active'))
                ->whereHas('category', fn ($q) => $q->where('status', 'active'));
        } elseif ($request->filled('status')) {
            $query->where('products.status', $request->string('status'));
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(function ($q) use ($term) {
                $q->where('products.name', 'like', $term)
                    ->orWhere('products.sku', 'like', $term)
                    ->orWhere('products.short_description', 'like', $term)
                    ->orWhere('products.description', 'like', $term)
                    ->orWhereHas('brand', fn ($b) => $b->where('name', 'like', $term))
                    ->orWhereHas('variants', fn ($v) => $v->where('sku', 'like', $term)->orWhere('variant_name', 'like', $term));
            });
        }

        if ($request->filled('category')) {
            $categoryParam = $request->string('category')->toString();
            $query->whereHas('category', function ($q) use ($categoryParam) {
                $q->where('slug', $categoryParam)
                    ->orWhere('id', $categoryParam)
                    ->orWhereHas('parent', fn ($parentQuery) => $parentQuery->where('slug', $categoryParam)->orWhere('id', $categoryParam));
            });
        }

        if ($request->filled('brand')) {
            $brandParam = $request->string('brand')->toString();
            $query->whereHas('brand', function ($q) use ($brandParam) {
                $q->where('slug', $brandParam)->orWhere('id', $brandParam);
            });
        }

        if ($request->filled('is_featured')) {
            $query->where('products.is_featured', filter_var($request->input('is_featured'), FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->filled('skin_type')) {
            $skinType = strtolower(trim($request->string('skin_type')->toString()));
            $query->whereHas('details', function ($q) use ($skinType) {
                $q->whereJsonContains('skin_types', $skinType);
            });
        }

        if ($request->filled('skin_concern')) {
            $skinConcern = strtolower(trim($request->string('skin_concern')->toString()));
            $query->whereHas('details', function ($q) use ($skinConcern) {
                $q->whereJsonContains('skin_concerns', $skinConcern);
            });
        }

        if ($request->boolean('in_stock')) {
            $today = now()->toDateString();
            $query->whereHas('activeVariants.batches', function ($q) use ($today) {
                $q->where('status', 'active')
                    ->whereDate('expiry_date', '>', $today)
                    ->whereRaw('(remaining_quantity - reserved_quantity) > 0');
            });
        }

        if ($request->filled('min_price') || $request->filled('max_price')) {
            $minPrice = $request->input('min_price');
            $maxPrice = $request->input('max_price');

            $query->whereHas('variants', function ($q) use ($minPrice, $maxPrice, $publicOnly) {
                if ($publicOnly) {
                    $q->where('is_active', true);
                }
                if ($minPrice !== null && is_numeric($minPrice)) {
                    $q->whereRaw('COALESCE(NULLIF(sale_price, 0), selling_price) >= ?', [(float) $minPrice]);
                }
                if ($maxPrice !== null && is_numeric($maxPrice)) {
                    $q->whereRaw('COALESCE(NULLIF(sale_price, 0), selling_price) <= ?', [(float) $maxPrice]);
                }
            });
        }

        $sort = $request->string('sort', 'newest')->toString();
        switch ($sort) {
            case 'price_asc':
                $query->withMin('activeVariants as min_variant_price', 'selling_price')
                    ->orderBy('min_variant_price', 'asc');
                break;
            case 'price_desc':
                $query->withMax('activeVariants as max_variant_price', 'selling_price')
                    ->orderBy('max_variant_price', 'desc');
                break;
            case 'name_asc':
                $query->orderBy('products.name', 'asc');
                break;
            case 'name_desc':
                $query->orderBy('products.name', 'desc');
                break;
            case 'featured':
                $query->orderByDesc('products.is_featured')->orderByDesc('products.id');
                break;
            case 'newest':
            default:
                $query->orderByDesc('products.created_at')->orderByDesc('products.id');
                break;
        }

        $perPage = min(max($request->integer('per_page', 12), 1), 100);

        return $query->paginate($perPage);
    }
}
