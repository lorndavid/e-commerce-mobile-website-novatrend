<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Resources\ProductResource;
use App\Modules\Catalog\Services\CatalogQueryService;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminProductController extends Controller
{
    public function index(Request $request, CatalogQueryService $queryService): JsonResponse
    {
        $products = $queryService->filterProducts($request, false);

        return ApiResponse::success(
            ProductResource::collection($products),
            'Admin products retrieved successfully'
        );
    }

    public function show(Product $product): JsonResponse
    {
        $product->load(['brand', 'category', 'details', 'images', 'variants.batches']);

        return ApiResponse::success(new ProductResource($product), 'Product retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'brand_id' => ['required', 'exists:brands,id'],
            'category_id' => ['required', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:200'],
            'slug' => ['nullable', 'string', 'max:220', 'unique:products,slug'],
            'sku' => ['nullable', 'string', 'max:80', 'unique:products,sku'],
            'short_description' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'country_of_origin' => ['required', 'string', 'max:100'],
            'manufacturer' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'string', 'in:active,inactive,draft'],
            'is_featured' => ['nullable', 'boolean'],

            // Beauty-specific product details
            'details' => ['nullable', 'array'],
            'details.skin_types' => ['nullable', 'array'],
            'details.skin_types.*' => ['string', 'max:50'],
            'details.skin_concerns' => ['nullable', 'array'],
            'details.skin_concerns.*' => ['string', 'max:80'],
            'details.benefits' => ['nullable', 'array'],
            'details.benefits.*' => ['string', 'max:120'],
            'details.ingredients' => ['nullable', 'string'],
            'details.how_to_use' => ['nullable', 'string'],
            'details.precautions' => ['nullable', 'string'],
            'details.product_origin' => ['nullable', 'string', 'max:120'],

            // Variants
            'variants' => ['required', 'array', 'min:1'],
            'variants.*.sku' => ['required', 'string', 'max:100', 'distinct', 'unique:product_variants,sku'],
            'variants.*.barcode' => ['nullable', 'string', 'max:100'],
            'variants.*.variant_name' => ['required', 'string', 'max:150'],
            'variants.*.attributes' => ['nullable', 'array'],
            'variants.*.cost_price' => ['required', 'numeric', 'min:0'],
            'variants.*.selling_price' => ['required', 'numeric', 'min:0.01'],
            'variants.*.sale_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.low_stock_threshold' => ['nullable', 'integer', 'min:0'],
            'variants.*.is_active' => ['nullable', 'boolean'],

            // Images
            'images' => ['nullable', 'array'],
            'images.*.path' => ['required_Without:image_files', 'string', 'max:255'],
            'images.*.alt_text' => ['nullable', 'string', 'max:200'],
            'images.*.is_primary' => ['nullable', 'boolean'],
            'images.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'image_files' => ['nullable', 'array'],
            'image_files.*' => ['file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $product = DB::transaction(function () use ($validated, $request) {
            $slug = $validated['slug'] ?? Str::slug($validated['name']);
            if (Product::withTrashed()->where('slug', $slug)->exists()) {
                $slug .= '-'.Str::lower(Str::random(4));
            }

            $product = Product::create([
                'brand_id' => $validated['brand_id'],
                'category_id' => $validated['category_id'],
                'name' => $validated['name'],
                'slug' => $slug,
                'sku' => $validated['sku'] ?? null,
                'short_description' => $validated['short_description'] ?? null,
                'description' => $validated['description'] ?? null,
                'country_of_origin' => $validated['country_of_origin'],
                'manufacturer' => $validated['manufacturer'] ?? null,
                'status' => $validated['status'] ?? 'active',
                'is_featured' => (bool) ($validated['is_featured'] ?? false),
            ]);

            $details = $validated['details'] ?? [];
            $product->details()->create([
                'skin_types' => $details['skin_types'] ?? [],
                'skin_concerns' => $details['skin_concerns'] ?? [],
                'benefits' => $details['benefits'] ?? [],
                'ingredients' => $details['ingredients'] ?? null,
                'how_to_use' => $details['how_to_use'] ?? null,
                'precautions' => $details['precautions'] ?? null,
                'product_origin' => $details['product_origin'] ?? $validated['country_of_origin'],
            ]);

            foreach ($validated['variants'] as $variantData) {
                $product->variants()->create([
                    'sku' => $variantData['sku'],
                    'barcode' => $variantData['barcode'] ?? null,
                    'variant_name' => $variantData['variant_name'],
                    'attributes' => $variantData['attributes'] ?? [],
                    'cost_price' => $variantData['cost_price'],
                    'selling_price' => $variantData['selling_price'],
                    'sale_price' => $variantData['sale_price'] ?? null,
                    'low_stock_threshold' => $variantData['low_stock_threshold'] ?? 5,
                    'is_active' => $variantData['is_active'] ?? true,
                ]);
            }

            $this->persistProductImages($request, $product, $validated);

            AuditLogger::log('product.created', "Created product {$product->name}", $product, null, [
                'product' => $product->toArray(),
                'variants_count' => count($validated['variants']),
            ]);

            return $product->load(['brand', 'category', 'details', 'images', 'variants.batches']);
        });

        return ApiResponse::created(new ProductResource($product), 'Product created successfully');
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'brand_id' => ['sometimes', 'exists:brands,id'],
            'category_id' => ['sometimes', 'exists:categories,id'],
            'name' => ['sometimes', 'string', 'max:200'],
            'slug' => ['sometimes', 'string', 'max:220', Rule::unique('products', 'slug')->ignore($product->id)],
            'sku' => ['nullable', 'string', 'max:80', Rule::unique('products', 'sku')->ignore($product->id)],
            'short_description' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'country_of_origin' => ['sometimes', 'string', 'max:100'],
            'manufacturer' => ['nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'string', 'in:active,inactive,draft'],
            'is_featured' => ['nullable', 'boolean'],

            'details' => ['nullable', 'array'],
            'details.skin_types' => ['nullable', 'array'],
            'details.skin_concerns' => ['nullable', 'array'],
            'details.benefits' => ['nullable', 'array'],
            'details.ingredients' => ['nullable', 'string'],
            'details.how_to_use' => ['nullable', 'string'],
            'details.precautions' => ['nullable', 'string'],
            'details.product_origin' => ['nullable', 'string', 'max:120'],

            'variants' => ['nullable', 'array'],
            'variants.*.id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'variants.*.sku' => ['required_with:variants', 'string', 'max:100'],
            'variants.*.barcode' => ['nullable', 'string', 'max:100'],
            'variants.*.variant_name' => ['required_with:variants', 'string', 'max:150'],
            'variants.*.attributes' => ['nullable', 'array'],
            'variants.*.cost_price' => ['required_with:variants', 'numeric', 'min:0'],
            'variants.*.selling_price' => ['required_with:variants', 'numeric', 'min:0.01'],
            'variants.*.sale_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.low_stock_threshold' => ['nullable', 'integer', 'min:0'],
            'variants.*.is_active' => ['nullable', 'boolean'],
            'sync_variants' => ['nullable', 'boolean'],

            'replace_images' => ['nullable', 'boolean'],
            'remove_image_ids' => ['nullable', 'array'],
            'remove_image_ids.*' => ['integer', 'exists:product_images,id'],
            'images' => ['nullable', 'array'],
            'images.*.path' => ['required_without:image_files', 'string', 'max:255'],
            'images.*.alt_text' => ['nullable', 'string', 'max:200'],
            'images.*.is_primary' => ['nullable', 'boolean'],
            'images.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'image_files' => ['nullable', 'array'],
            'image_files.*' => ['file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        DB::transaction(function () use ($product, $validated, $request) {
            $oldProduct = $product->toArray();

            $productFields = collect($validated)
                ->except(['details', 'variants', 'sync_variants', 'images', 'image_files', 'replace_images', 'remove_image_ids'])
                ->toArray();
            if (! empty($productFields)) {
                $product->update($productFields);
            }

            if (isset($validated['details'])) {
                $product->details()->updateOrCreate(
                    ['product_id' => $product->id],
                    $validated['details']
                );
            }

            if (isset($validated['variants'])) {
                $keptVariantIds = [];
                foreach ($validated['variants'] as $variantData) {
                    if (! empty($variantData['id'])) {
                        $variant = ProductVariant::where('product_id', $product->id)
                            ->where('id', $variantData['id'])
                            ->firstOrFail();

                        $oldPrice = [
                            'cost_price' => $variant->cost_price,
                            'selling_price' => $variant->selling_price,
                            'sale_price' => $variant->sale_price,
                        ];

                        $variant->update($variantData);
                        $keptVariantIds[] = $variant->id;

                        if (
                            $oldPrice['selling_price'] != $variant->selling_price ||
                            $oldPrice['sale_price'] != $variant->sale_price
                        ) {
                            AuditLogger::log(
                                'product.price_changed',
                                "Updated pricing for variant {$variant->sku}",
                                $variant,
                                $oldPrice,
                                [
                                    'cost_price' => $variant->cost_price,
                                    'selling_price' => $variant->selling_price,
                                    'sale_price' => $variant->sale_price,
                                ]
                            );
                        }
                    } else {
                        $created = $product->variants()->create($variantData);
                        $keptVariantIds[] = $created->id;
                    }
                }

                if (! empty($validated['sync_variants']) && count($keptVariantIds) > 0) {
                    $omittedVariants = $product->variants()->whereNotIn('id', $keptVariantIds)->get();
                    foreach ($omittedVariants as $omitted) {
                        $hasOrders = DB::table('order_items')->where('product_variant_id', $omitted->id)->exists();
                        if ($hasOrders) {
                            $omitted->update(['is_active' => false]);
                        } else {
                            $omitted->delete();
                        }
                    }
                }
            }

            if (! empty($validated['remove_image_ids'])) {
                $product->images()->whereIn('id', $validated['remove_image_ids'])->delete();
            }

            if (! empty($validated['replace_images']) && empty($validated['images']) && ! $request->hasFile('image_files')) {
                $product->images()->delete();
            }

            if (! empty($validated['images']) || $request->hasFile('image_files')) {
                if (! empty($validated['replace_images'])) {
                    $product->images()->delete();
                } elseif (! empty($validated['images'][0]['is_primary']) || $request->hasFile('image_files')) {
                    $product->images()->update(['is_primary' => false]);
                }
                $this->persistProductImages($request, $product, $validated);
            }

            AuditLogger::log('product.updated', "Updated product {$product->name}", $product, $oldProduct, $product->fresh()->toArray());
        });

        $product->load(['brand', 'category', 'details', 'images', 'variants.batches']);

        return ApiResponse::success(new ProductResource($product), 'Product updated successfully');
    }

    /**
     * Persist external URL or uploaded image files for a product cleanly.
     */
    private function persistProductImages(Request $request, Product $product, array $validated): void
    {
        if (! empty($validated['images'])) {
            foreach ($validated['images'] as $index => $imageData) {
                $product->images()->create([
                    'path' => $imageData['path'],
                    'alt_text' => $imageData['alt_text'] ?? $product->name,
                    'is_primary' => $imageData['is_primary'] ?? ($index === 0),
                    'sort_order' => $imageData['sort_order'] ?? $index,
                ]);
            }
        }

        if ($request->hasFile('image_files')) {
            foreach ($request->file('image_files') as $index => $file) {
                $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
                $storedPath = $file->storeAs('products', $filename, 'public');
                $product->images()->create([
                    'path' => $storedPath,
                    'alt_text' => $product->name,
                    'is_primary' => $index === 0 && empty($validated['images']),
                    'sort_order' => $index,
                ]);
            }
        }
    }

    public function destroy(Product $product): JsonResponse
    {
        AuditLogger::log('product.deleted', "Soft-deleted product {$product->name}", $product, $product->toArray(), null);
        $product->delete();

        return ApiResponse::success(null, 'Product deleted successfully');
    }
}
