<?php

namespace App\Modules\Catalog\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Modules\Catalog\Models\MediaAsset;
use App\Modules\Catalog\Resources\MediaAssetResource;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminMediaController extends Controller
{
    private const ALLOWED_FOLDERS = ['banners', 'products', 'categories', 'brands', 'pages', 'general'];

    public function index(Request $request): JsonResponse
    {
        if ($request->boolean('sync') || ! MediaAsset::query()->exists()) {
            $this->syncPublicStorage();
        }

        $query = MediaAsset::query();

        if ($request->filled('folder') && $request->string('folder')->toString() !== 'all') {
            $query->where('folder', $request->string('folder')->toString());
        }

        if ($request->filled('search')) {
            $term = '%'.$request->string('search')->toString().'%';
            $query->where(fn ($q) => $q
                ->where('filename', 'like', $term)
                ->orWhere('alt_text', 'like', $term)
                ->orWhere('path', 'like', $term));
        }

        $assets = $query->latest('id')->paginate($request->integer('per_page', 36));

        return ApiResponse::success(MediaAssetResource::collection($assets), 'Media library retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,svg', 'max:5120'],
            'folder' => ['nullable', 'string', 'in:'.implode(',', self::ALLOWED_FOLDERS)],
            'alt_text' => ['nullable', 'string', 'max:255'],
        ]);

        $file = $request->file('file');
        $folder = $validated['folder'] ?? 'general';
        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $baseName = Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'asset';
        $storedName = $baseName.'-'.Str::lower(Str::random(6)).'.'.$ext;
        $path = $file->storeAs($folder, $storedName, 'public');

        $width = null;
        $height = null;
        $realPath = $file->getRealPath();
        if ($realPath && $ext !== 'svg') {
            $dims = @getimagesize($realPath);
            if (is_array($dims)) {
                $width = (int) ($dims[0] ?? 0) ?: null;
                $height = (int) ($dims[1] ?? 0) ?: null;
            }
        }

        $asset = MediaAsset::create([
            'filename' => $file->getClientOriginalName(),
            'disk' => 'public',
            'path' => $path,
            'mime_type' => $file->getMimeType() ?: "image/{$ext}",
            'size_bytes' => (int) ($file->getSize() ?? 0),
            'width' => $width,
            'height' => $height,
            'folder' => $folder,
            'alt_text' => $validated['alt_text'] ?? null,
            'uploaded_by' => $request->user()?->id,
        ]);

        AuditLogger::log('media.uploaded', "Uploaded media asset {$asset->filename}", $asset, null, $asset->toArray());

        return ApiResponse::created(new MediaAssetResource($asset), 'Media uploaded successfully');
    }

    public function update(Request $request, MediaAsset $media): JsonResponse
    {
        $validated = $request->validate([
            'alt_text' => ['nullable', 'string', 'max:255'],
            'folder' => ['nullable', 'string', 'in:'.implode(',', self::ALLOWED_FOLDERS)],
        ]);

        $old = $media->toArray();
        $media->update($validated);

        AuditLogger::log('media.updated', "Updated media asset {$media->filename}", $media, $old, $media->toArray());

        return ApiResponse::success(new MediaAssetResource($media), 'Media updated successfully');
    }

    public function destroy(MediaAsset $media): JsonResponse
    {
        AuditLogger::log('media.deleted', "Deleted media asset {$media->filename}", $media, $media->toArray(), null);
        if ($media->path && Storage::disk($media->disk ?: 'public')->exists($media->path)) {
            Storage::disk($media->disk ?: 'public')->delete($media->path);
        }
        $media->delete();

        return ApiResponse::success(null, 'Media deleted successfully');
    }

    private function syncPublicStorage(): void
    {
        try {
            $disk = Storage::disk('public');
            $files = $disk->allFiles();
            foreach ($files as $path) {
                $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
                if (! in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'svg'], true)) {
                    continue;
                }
                if (MediaAsset::query()->where('path', $path)->exists()) {
                    continue;
                }
                $segments = explode('/', $path);
                $folder = count($segments) > 1 && in_array($segments[0], self::ALLOWED_FOLDERS, true)
                    ? $segments[0]
                    : 'general';

                $width = null;
                $height = null;
                $abs = $disk->path($path);
                if (is_file($abs) && $ext !== 'svg') {
                    $dims = @getimagesize($abs);
                    if (is_array($dims)) {
                        $width = (int) ($dims[0] ?? 0) ?: null;
                        $height = (int) ($dims[1] ?? 0) ?: null;
                    }
                }

                MediaAsset::create([
                    'filename' => basename($path),
                    'disk' => 'public',
                    'path' => $path,
                    'mime_type' => $disk->mimeType($path) ?: "image/{$ext}",
                    'size_bytes' => $disk->size($path),
                    'width' => $width,
                    'height' => $height,
                    'folder' => $folder,
                ]);
            }
        } catch (\Throwable) {
            // Storage scan is best-effort when running offline/unit tests
        }
    }
}
