<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\Banner;
use App\Modules\Catalog\Models\MediaAsset;
use App\Modules\Catalog\Resources\BannerResource;
use App\Modules\Settings\Models\Setting;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class AdminBannerController extends Controller
{
    private const CMS_KEYS = [
        'announcement_text' => [
            'max' => 255,
            'description' => 'Storefront top announcement bar text (English)',
        ],
        'announcement_text_km' => [
            'max' => 255,
            'description' => 'Storefront top announcement bar text (Khmer)',
        ],
        'closing_tag' => [
            'max' => 120,
            'description' => 'Editorial closing banner eyebrow tag',
        ],
        'closing_headline' => [
            'max' => 220,
            'description' => 'Editorial closing banner headline',
        ],
    ];

    /**
     * Ordered default blocks rendered on Web and Mobile home screens.
     *
     * @return array<int, array{key: string, label: string, visible: bool, title: string, subtitle: string}>
     */
    public static function defaultHomeSections(): array
    {
        return [
            ['key' => 'hero', 'label' => 'Single-Image Hero Stage', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'promise', 'label' => 'Clinical Authenticity Strip', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'routine_rail', 'label' => 'Explore Your Routine Rail', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'best_sellers', 'label' => 'Customer Favorites', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'product_types', 'label' => 'Shop by Product Type', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'skin_concerns', 'label' => 'Shop by Skin Concern', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'ingredients', 'label' => 'Shop by Active Ingredient', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'new_arrivals', 'label' => 'New Arrivals', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'brands', 'label' => 'Featured Brands', 'visible' => true, 'title' => '', 'subtitle' => ''],
            ['key' => 'recently_viewed', 'label' => 'Recently Viewed', 'visible' => true, 'title' => '', 'subtitle' => ''],
        ];
    }

    /**
     * Merges stored home_sections setting with defaults so new sections remain available.
     *
     * @return array<int, array{key: string, label: string, visible: bool, title: string, subtitle: string}>
     */
    public static function resolveHomeSections(): array
    {
        $defaults = self::defaultHomeSections();
        $defaultByKey = [];
        foreach ($defaults as $item) {
            $defaultByKey[$item['key']] = $item;
        }

        $saved = Setting::getValue('home_sections', null);
        if (! is_array($saved) || count($saved) === 0) {
            return $defaults;
        }

        $ordered = [];
        $seen = [];
        foreach ($saved as $entry) {
            if (! is_array($entry)) {
                continue;
            }
            $key = (string) ($entry['key'] ?? '');
            if ($key === '' || ! isset($defaultByKey[$key]) || isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $base = $defaultByKey[$key];
            $ordered[] = [
                'key' => $key,
                'label' => $base['label'],
                'visible' => array_key_exists('visible', $entry) ? (bool) $entry['visible'] : true,
                'title' => trim((string) ($entry['title'] ?? '')),
                'subtitle' => trim((string) ($entry['subtitle'] ?? '')),
            ];
        }

        foreach ($defaults as $base) {
            if (! isset($seen[$base['key']])) {
                $ordered[] = $base;
            }
        }

        return $ordered;
    }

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
            $query->where(fn ($q) => $q
                ->where('title', 'like', $term)
                ->orWhere('subtitle', 'like', $term)
                ->orWhere('badge_text', 'like', $term));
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
            'title' => ['nullable', 'string', 'max:180'],
            'badge_text' => ['nullable', 'string', 'max:120'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'highlight_text' => ['nullable', 'string', 'max:180'],
            'image_path' => ['required_without:image_file', 'nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'link_url' => ['nullable', 'string', 'max:255'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'secondary_cta_label' => ['nullable', 'string', 'max:80'],
            'secondary_cta_url' => ['nullable', 'string', 'max:255'],
            'text_alignment' => ['nullable', 'string', 'in:left,center,image_only'],
            'show_text_overlay' => ['nullable', 'boolean'],
            'overlay_opacity' => ['nullable', 'integer', 'min:0', 'max:85'],
            'position' => ['nullable', 'string', 'max:60'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $imagePath = $validated['image_path'] ?? '';
        if ($request->hasFile('image_file')) {
            $imagePath = $this->storeUploadedBannerMedia($request);
        }

        $textAlignment = $validated['text_alignment'] ?? 'left';
        $showOverlay = array_key_exists('show_text_overlay', $validated)
            ? (bool) $validated['show_text_overlay']
            : ($textAlignment !== 'image_only');

        $banner = Banner::create([
            'title' => $validated['title'] ?? null,
            'badge_text' => $validated['badge_text'] ?? null,
            'subtitle' => $validated['subtitle'] ?? null,
            'highlight_text' => $validated['highlight_text'] ?? null,
            'image_path' => $imagePath,
            'link_url' => $validated['link_url'] ?? '/shop',
            'cta_label' => $validated['cta_label'] ?? null,
            'secondary_cta_label' => $validated['secondary_cta_label'] ?? null,
            'secondary_cta_url' => $validated['secondary_cta_url'] ?? null,
            'text_alignment' => $textAlignment,
            'show_text_overlay' => $showOverlay,
            'overlay_opacity' => $validated['overlay_opacity'] ?? 45,
            'position' => $validated['position'] ?? 'home_hero',
            'sort_order' => $validated['sort_order'] ?? 0,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
            'starts_at' => $validated['starts_at'] ?? null,
            'ends_at' => $validated['ends_at'] ?? null,
        ]);

        $label = $banner->title ?: "#{$banner->id}";
        AuditLogger::log('banner.created', "Created storefront banner {$label}", $banner, null, $banner->toArray());

        return ApiResponse::created(new BannerResource($banner), 'Banner created successfully');
    }

    public function update(Request $request, Banner $banner): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:180'],
            'badge_text' => ['nullable', 'string', 'max:120'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'highlight_text' => ['nullable', 'string', 'max:180'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'link_url' => ['nullable', 'string', 'max:255'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'secondary_cta_label' => ['nullable', 'string', 'max:80'],
            'secondary_cta_url' => ['nullable', 'string', 'max:255'],
            'text_alignment' => ['nullable', 'string', 'in:left,center,image_only'],
            'show_text_overlay' => ['nullable', 'boolean'],
            'overlay_opacity' => ['nullable', 'integer', 'min:0', 'max:85'],
            'position' => ['nullable', 'string', 'max:60'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);

        $old = $banner->toArray();

        if ($request->hasFile('image_file')) {
            $validated['image_path'] = $this->storeUploadedBannerMedia($request);
        }

        if (($validated['text_alignment'] ?? null) === 'image_only' && ! array_key_exists('show_text_overlay', $validated)) {
            $validated['show_text_overlay'] = false;
        }

        unset($validated['image_file']);
        $banner->update($validated);

        $label = $banner->title ?: "#{$banner->id}";
        AuditLogger::log('banner.updated', "Updated storefront banner {$label}", $banner, $old, $banner->toArray());

        return ApiResponse::success(new BannerResource($banner), 'Banner updated successfully');
    }

    public function destroy(Banner $banner): JsonResponse
    {
        $label = $banner->title ?: "#{$banner->id}";
        AuditLogger::log('banner.deleted', "Deleted storefront banner {$label}", $banner, $banner->toArray(), null);
        $banner->delete();

        return ApiResponse::success(null, 'Banner deleted successfully');
    }

    public function cmsSettings(): JsonResponse
    {
        return ApiResponse::success($this->cmsPayload(), 'CMS settings retrieved successfully');
    }

    public function updateCmsSettings(Request $request): JsonResponse
    {
        $rules = [];
        foreach (self::CMS_KEYS as $key => $meta) {
            $rules[$key] = ['nullable', 'string', 'max:'.$meta['max']];
        }
        $allowedKeys = array_column(self::defaultHomeSections(), 'key');
        $rules['home_sections'] = ['nullable', 'array'];
        $rules['home_sections.*.key'] = ['required_with:home_sections', 'string', 'in:'.implode(',', $allowedKeys)];
        $rules['home_sections.*.visible'] = ['required_with:home_sections', 'boolean'];
        $rules['home_sections.*.title'] = ['nullable', 'string', 'max:140'];
        $rules['home_sections.*.subtitle'] = ['nullable', 'string', 'max:220'];

        $validated = $request->validate($rules);
        $updated = [];

        foreach (array_keys(self::CMS_KEYS) as $key) {
            if (! array_key_exists($key, $validated)) {
                continue;
            }
            $setting = Setting::updateOrCreate(
                ['key' => $key],
                [
                    'value' => trim((string) ($validated[$key] ?? '')),
                    'type' => 'string',
                    'group' => 'cms',
                    'description' => self::CMS_KEYS[$key]['description'],
                    'is_public' => true,
                ]
            );
            $setting->touch();
            Cache::forget("setting:{$key}");
            $updated[$key] = (string) $setting->value;
        }

        if (array_key_exists('home_sections', $validated)) {
            $setting = Setting::updateOrCreate(
                ['key' => 'home_sections'],
                [
                    'value' => json_encode($validated['home_sections'], JSON_UNESCAPED_UNICODE),
                    'type' => 'json',
                    'group' => 'cms',
                    'description' => 'Modular home sections order, visibility, and copy overrides',
                    'is_public' => true,
                ]
            );
            $setting->touch();
            Cache::forget('setting:home_sections');
            $updated['home_sections'] = $validated['home_sections'];
        }

        AuditLogger::log('cms.settings_updated', 'Updated storefront CMS settings', null, null, $updated);

        return ApiResponse::success($this->cmsPayload(), 'CMS settings updated successfully');
    }

    private function storeUploadedBannerMedia(Request $request): string
    {
        $file = $request->file('image_file');
        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $filename = Str::uuid().'.'.$ext;
        $path = $file->storeAs('banners', $filename, 'public');

        $width = null;
        $height = null;
        $realPath = $file->getRealPath();
        if ($realPath) {
            $dims = @getimagesize($realPath);
            if (is_array($dims)) {
                $width = (int) ($dims[0] ?? 0) ?: null;
                $height = (int) ($dims[1] ?? 0) ?: null;
            }
        }

        MediaAsset::firstOrCreate(
            ['path' => $path],
            [
                'filename' => $file->getClientOriginalName(),
                'disk' => 'public',
                'mime_type' => $file->getMimeType() ?: "image/{$ext}",
                'size_bytes' => (int) ($file->getSize() ?? 0),
                'width' => $width,
                'height' => $height,
                'folder' => 'banners',
                'uploaded_by' => $request->user()?->id,
            ]
        );

        return $path;
    }

    private function cmsPayload(): array
    {
        $payload = [];
        foreach (array_keys(self::CMS_KEYS) as $key) {
            $payload[$key] = (string) Setting::getValue($key, '');
        }
        $payload['home_sections'] = self::resolveHomeSections();

        return $payload;
    }
}
