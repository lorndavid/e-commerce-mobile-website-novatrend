<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Resources\CategoryResource;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminCategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Category::query()->with('children')->withCount('products');

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $categories = $query->orderBy('sort_order')->orderBy('name')->paginate($request->integer('per_page', 30));

        return ApiResponse::success(CategoryResource::collection($categories), 'Categories retrieved successfully');
    }

    public function show(Category $category): JsonResponse
    {
        return ApiResponse::success(
            new CategoryResource($category->load('children')->loadCount('products')),
            'Category retrieved successfully'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'parent_id' => ['nullable', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:160', 'unique:categories,slug'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
        ]);

        $slug = $validated['slug'] ?? Str::slug($validated['name']);
        if (Category::withTrashed()->where('slug', $slug)->exists()) {
            $slug .= '-'.Str::lower(Str::random(4));
        }

        $imagePath = $validated['image'] ?? null;
        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
            $imagePath = $file->storeAs('categories', $filename, 'public');
        }

        $category = Category::create([
            'parent_id' => $validated['parent_id'] ?? null,
            'name' => $validated['name'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'image' => $imagePath,
            'sort_order' => $validated['sort_order'] ?? 0,
            'status' => $validated['status'] ?? 'active',
        ]);

        AuditLogger::log('category.created', "Created category {$category->name}", $category, null, $category->toArray());

        return ApiResponse::created(new CategoryResource($category), 'Category created successfully');
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'parent_id' => ['nullable', 'exists:categories,id'],
            'name' => ['sometimes', 'string', 'max:150'],
            'slug' => ['sometimes', 'string', 'max:160', Rule::unique('categories', 'slug')->ignore($category->id)],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
        ]);

        if (isset($validated['parent_id']) && (int) $validated['parent_id'] === (int) $category->id) {
            return ApiResponse::error('A category cannot be its own parent.', 422);
        }

        $old = $category->toArray();

        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
            $validated['image'] = $file->storeAs('categories', $filename, 'public');
        }

        unset($validated['image_file']);
        $category->update($validated);

        AuditLogger::log('category.updated', "Updated category {$category->name}", $category, $old, $category->toArray());

        return ApiResponse::success(new CategoryResource($category), 'Category updated successfully');
    }

    public function destroy(Category $category): JsonResponse
    {
        if ($category->products()->exists()) {
            return ApiResponse::error('Cannot delete a category that contains products.', 422);
        }

        AuditLogger::log('category.deleted', "Deleted category {$category->name}", $category, $category->toArray(), null);
        $category->delete();

        return ApiResponse::success(null, 'Category deleted successfully');
    }
}
