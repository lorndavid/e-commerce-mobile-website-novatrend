<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Resources\BrandResource;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminBrandController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Brand::query()->withCount('products');

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('country', 'like', $term));
        }

        $brands = $query->orderBy('name')->paginate($request->integer('per_page', 20));

        return ApiResponse::success(BrandResource::collection($brands), 'Brands retrieved successfully');
    }

    public function show(Brand $brand): JsonResponse
    {
        return ApiResponse::success(new BrandResource($brand->loadCount('products')), 'Brand retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:160', 'unique:brands,slug'],
            'country' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'official_website' => ['nullable', 'url', 'max:255'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
            'logo_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'logo' => ['nullable', 'string', 'max:255'],
        ]);

        $slug = $validated['slug'] ?? Str::slug($validated['name']);
        if (Brand::withTrashed()->where('slug', $slug)->exists()) {
            $slug .= '-'.Str::lower(Str::random(4));
        }

        $logoPath = $validated['logo'] ?? null;
        if ($request->hasFile('logo_file')) {
            $file = $request->file('logo_file');
            $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
            $logoPath = $file->storeAs('brands', $filename, 'public');
        }

        $brand = Brand::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'logo' => $logoPath,
            'country' => $validated['country'],
            'description' => $validated['description'] ?? null,
            'official_website' => $validated['official_website'] ?? null,
            'status' => $validated['status'] ?? 'active',
        ]);

        AuditLogger::log('brand.created', "Created brand {$brand->name}", $brand, null, $brand->toArray());

        return ApiResponse::created(new BrandResource($brand), 'Brand created successfully');
    }

    public function update(Request $request, Brand $brand): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'slug' => ['sometimes', 'string', 'max:160', Rule::unique('brands', 'slug')->ignore($brand->id)],
            'country' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'official_website' => ['nullable', 'url', 'max:255'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
            'logo_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'logo' => ['nullable', 'string', 'max:255'],
        ]);

        $old = $brand->toArray();

        if ($request->hasFile('logo_file')) {
            $file = $request->file('logo_file');
            $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
            $validated['logo'] = $file->storeAs('brands', $filename, 'public');
        }

        unset($validated['logo_file']);
        $brand->update($validated);

        AuditLogger::log('brand.updated', "Updated brand {$brand->name}", $brand, $old, $brand->toArray());

        return ApiResponse::success(new BrandResource($brand), 'Brand updated successfully');
    }

    public function destroy(Brand $brand): JsonResponse
    {
        if ($brand->products()->exists()) {
            return ApiResponse::error('Cannot delete a brand that has associated products.', 422);
        }

        AuditLogger::log('brand.deleted', "Deleted brand {$brand->name}", $brand, $brand->toArray(), null);
        $brand->delete();

        return ApiResponse::success(null, 'Brand deleted successfully');
    }
}
