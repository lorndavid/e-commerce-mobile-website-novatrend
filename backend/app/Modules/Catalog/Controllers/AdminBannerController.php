<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Banner;
use App\Modules\Catalog\Resources\BannerResource;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AdminBannerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Banner::query();

        if ($request->filled('position')) {
            $query->where('position', $request->string('position')->toString());
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(fn ($q) => $q->where('title', 'like', $term)->orWhere('subtitle', 'like', $term));
        }

        $banners = $query->orderBy('sort_order')->orderByDesc('id')->paginate($request->integer('per_page', 30));

        return ApiResponse::success(BannerResource::collection($banners), 'Banners retrieved successfully');
    }

    public function show(Banner $banner): JsonResponse
    {
        return ApiResponse::success(new BannerResource($banner), 'Banner retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'image_path' => ['required_without:image_file', 'nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'link_url' => ['nullable', 'string', 'max:255'],
            'position' => ['nullable', 'string', 'max:60'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $imagePath = $validated['image_path'] ?? '';
        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
            $imagePath = $file->storeAs('banners', $filename, 'public');
        }

        $banner = Banner::create([
            'title' => $validated['title'],
            'subtitle' => $validated['subtitle'] ?? null,
            'image_path' => $imagePath,
            'link_url' => $validated['link_url'] ?? '/products',
            'position' => $validated['position'] ?? 'home_hero',
            'sort_order' => $validated['sort_order'] ?? 0,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
            'starts_at' => $validated['starts_at'] ?? null,
            'ends_at' => $validated['ends_at'] ?? null,
        ]);

        AuditLogger::log('banner.created', "Created storefront banner {$banner->title}", $banner, null, $banner->toArray());

        return ApiResponse::created(new BannerResource($banner), 'Banner created successfully');
    }

    public function update(Request $request, Banner $banner): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:180'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'link_url' => ['nullable', 'string', 'max:255'],
            'position' => ['nullable', 'string', 'max:60'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $old = $banner->toArray();

        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
            $validated['image_path'] = $file->storeAs('banners', $filename, 'public');
        }

        unset($validated['image_file']);
        $banner->update($validated);

        AuditLogger::log('banner.updated', "Updated storefront banner {$banner->title}", $banner, $old, $banner->toArray());

        return ApiResponse::success(new BannerResource($banner), 'Banner updated successfully');
    }

    public function destroy(Banner $banner): JsonResponse
    {
        AuditLogger::log('banner.deleted', "Deleted storefront banner {$banner->title}", $banner, $banner->toArray(), null);
        $banner->delete();

        return ApiResponse::success(null, 'Banner deleted successfully');
    }
}
