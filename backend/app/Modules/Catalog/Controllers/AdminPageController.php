<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Page;
use App\Modules\Catalog\Resources\PageResource;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminPageController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Page::ensureDefaultsSeeded();

        $query = Page::query();

        if ($request->filled('is_published')) {
            $query->where('is_published', filter_var($request->input('is_published'), FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(fn ($q) => $q
                ->where('title', 'like', $term)
                ->orWhere('title_km', 'like', $term)
                ->orWhere('slug', 'like', $term));
        }

        $pages = $query->orderBy('id')->paginate($request->integer('per_page', 30));

        return ApiResponse::success(PageResource::collection($pages), 'CMS pages retrieved successfully');
    }

    public function show(Page $page): JsonResponse
    {
        return ApiResponse::success(new PageResource($page), 'CMS page retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'slug' => ['required', 'string', 'max:180', 'regex:/^[a-z0-9\-]+$/', 'unique:pages,slug'],
            'eyebrow' => ['nullable', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:180'],
            'title_km' => ['nullable', 'string', 'max:180'],
            'meta_description' => ['nullable', 'string', 'max:255'],
            'content' => ['required', 'string'],
            'content_km' => ['nullable', 'string'],
            'is_published' => ['nullable', 'boolean'],
        ]);

        $page = Page::create([
            'slug' => $validated['slug'],
            'eyebrow' => $validated['eyebrow'] ?? null,
            'title' => $validated['title'],
            'title_km' => $validated['title_km'] ?? null,
            'meta_description' => $validated['meta_description'] ?? null,
            'content' => $validated['content'],
            'content_km' => $validated['content_km'] ?? null,
            'locale' => 'en',
            'is_published' => array_key_exists('is_published', $validated) ? (bool) $validated['is_published'] : true,
        ]);

        AuditLogger::log('cms.page_created', "Created CMS page {$page->slug}", $page, null, $page->toArray());

        return ApiResponse::created(new PageResource($page), 'CMS page created successfully');
    }

    public function update(Request $request, Page $page): JsonResponse
    {
        $validated = $request->validate([
            'slug' => ['sometimes', 'string', 'max:180', 'regex:/^[a-z0-9\-]+$/', Rule::unique('pages', 'slug')->ignore($page->id)],
            'eyebrow' => ['nullable', 'string', 'max:120'],
            'title' => ['sometimes', 'string', 'max:180'],
            'title_km' => ['nullable', 'string', 'max:180'],
            'meta_description' => ['nullable', 'string', 'max:255'],
            'content' => ['sometimes', 'string'],
            'content_km' => ['nullable', 'string'],
            'is_published' => ['nullable', 'boolean'],
        ]);

        $old = $page->toArray();
        $page->update($validated);

        AuditLogger::log('cms.page_updated', "Updated CMS page {$page->slug}", $page, $old, $page->toArray());

        return ApiResponse::success(new PageResource($page), 'CMS page updated successfully');
    }

    public function destroy(Page $page): JsonResponse
    {
        AuditLogger::log('cms.page_deleted', "Deleted CMS page {$page->slug}", $page, $page->toArray(), null);
        $page->delete();

        return ApiResponse::success(null, 'CMS page deleted successfully');
    }
}
