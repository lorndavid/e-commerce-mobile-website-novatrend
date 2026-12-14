import { useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  FolderOpen,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { SelectInput, TextInput } from '../../components/forms/FormControls';
import { cmsApi } from '../../services/cms-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { MediaAssetRecord } from '../../types/admin';

const FOLDERS = [
  { value: 'all', label: 'All Folders' },
  { value: 'banners', label: 'Banners' },
  { value: 'products', label: 'Products' },
  { value: 'categories', label: 'Categories' },
  { value: 'brands', label: 'Brands' },
  { value: 'pages', label: 'Pages' },
  { value: 'general', label: 'General' },
] as const;

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MediaGalleryProps {
  canManage: boolean;
  defaultFolder?: string;
  onSelect?: (asset: MediaAssetRecord) => void;
  selectedUrl?: string;
}

export function MediaLibraryPanel({
  canManage,
  defaultFolder = 'banners',
  onSelect,
  selectedUrl,
}: MediaGalleryProps) {
  const queryClient = useQueryClient();
  const pushToast = useAdminToastStore((s) => s.pushToast);

  const [folder, setFolder] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [uploadFolder, setUploadFolder] = useState<string>(defaultFolder);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAssetRecord | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-media', folder, search],
    queryFn: () =>
      cmsApi.getMedia({
        folder: folder === 'all' ? undefined : folder,
        search: search.trim() || undefined,
      }),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      cmsApi.uploadMedia({
        file,
        folder: uploadFolder === 'all' ? 'general' : uploadFolder,
      }),
    onSuccess: (asset) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-media'] });
      pushToast({
        type: 'success',
        title: 'Asset uploaded to Media Library',
        description: asset.width && asset.height ? `${asset.width} × ${asset.height} px` : asset.filename,
      });
      if (onSelect) {
        onSelect(asset);
      }
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => cmsApi.deleteMedia(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-media'] });
      pushToast({ type: 'info', title: 'Media asset deleted' });
      setDeleteTarget(null);
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const handleUploadChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadMutation.mutate(file);
    }
    e.target.value = '';
  };

  const handleCopyUrl = async (asset: MediaAssetRecord) => {
    try {
      await navigator.clipboard?.writeText(asset.url);
      setCopiedId(asset.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      pushToast({ type: 'info', title: 'Asset Path', description: asset.path });
    }
  };

  const assets = data?.assets ?? [];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 border border-[#E5E9E5] bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="min-w-[200px] flex-1">
            <TextInput
              placeholder="Search filename or path..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-40">
            <SelectInput value={folder} onChange={(e) => setFolder(e.target.value)}>
              {FOLDERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </SelectInput>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              void cmsApi.getMedia({ sync: true, folder: folder === 'all' ? undefined : folder }).then(() => refetch())
            }
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync Disk</span>
          </Button>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <div className="w-32">
              <SelectInput
                aria-label="Upload folder"
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
              >
                {FOLDERS.filter((f) => f.value !== 'all').map((f) => (
                  <option key={f.value} value={f.value}>
                    → {f.label}
                  </option>
                ))}
              </SelectInput>
            </div>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-[#164A36] px-3.5 text-[11px] font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#103D2D]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadMutation.isPending ? 'Uploading...' : 'Upload Asset'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/svg+xml"
                onChange={handleUploadChange}
                className="hidden"
              />
            </label>
          </div>
        )}
      </div>

      {/* Asset Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-44 animate-pulse border border-[#E5E9E5] bg-[#F7F8F7]" />
          ))}
        </div>
      ) : isError ? (
        <div className="border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {extractApiError(error)}
        </div>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-[#E5E9E5] bg-white px-6 py-12 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center border border-[#E5E9E5] bg-[#F1F6F3] text-[#164A36]">
            <FolderOpen className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-[#111111]">No media assets found</p>
          <p className="mt-1 text-xs text-[#606760]">
            Upload hero banners (2560 × 1000 px), category icons, or skincare product images here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => {
            const isSelected = Boolean(
              selectedUrl && (selectedUrl === asset.url || selectedUrl === asset.path)
            );
            return (
              <div
                key={asset.id}
                className={`group flex flex-col justify-between overflow-hidden border bg-white transition-colors ${
                  isSelected
                    ? 'border-[#164A36] ring-1 ring-[#164A36]'
                    : 'border-[#E5E9E5] hover:border-[#164A36]/50'
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F7F8F7]">
                  {asset.url ? (
                    <img
                      src={asset.url}
                      alt={asset.alt_text || asset.filename}
                      loading="lazy"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#858B85]">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 bg-black/65 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.06em] text-white">
                    {asset.folder}
                  </span>
                  {asset.width && asset.height && (
                    <span className="absolute right-1.5 bottom-1.5 bg-black/65 px-1.5 py-0.5 font-mono text-[9px] text-white tabular-nums">
                      {asset.width}×{asset.height}
                    </span>
                  )}
                </div>

                <div className="space-y-2 p-2.5">
                  <div>
                    <p className="truncate text-[11px] font-semibold text-[#111111]" title={asset.filename}>
                      {asset.filename}
                    </p>
                    <p className="text-[10px] text-[#606760] tabular-nums">
                      {formatBytes(asset.size_bytes)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 border-t border-[#E5E9E5] pt-2">
                    {onSelect ? (
                      <Button
                        variant={isSelected ? 'primary' : 'secondary'}
                        size="sm"
                        className="flex-1"
                        onClick={() => onSelect(asset)}
                      >
                        {isSelected ? <Check className="h-3 w-3" /> : null}
                        <span>{isSelected ? 'Selected' : 'Use Image'}</span>
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => void handleCopyUrl(asset)}
                      >
                        {copiedId === asset.id ? (
                          <Check className="h-3 w-3 text-[#164A36]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedId === asset.id ? 'Copied' : 'Copy URL'}</span>
                      </Button>
                    )}

                    {canManage && !onSelect && (
                      <Button
                        variant="danger"
                        size="sm"
                        aria-label={`Delete ${asset.filename}`}
                        onClick={() => setDeleteTarget(asset)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Media Asset?"
        description={`Permanently delete "${deleteTarget?.filename ?? ''}" from storage? Any banner referencing it will lose its image.`}
        confirmLabel="Delete Asset"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPick: (asset: MediaAssetRecord) => void;
  canManage: boolean;
  defaultFolder?: string;
  selectedUrl?: string;
}

export function MediaPickerModal({
  isOpen,
  onClose,
  onPick,
  canManage,
  defaultFolder = 'banners',
  selectedUrl,
}: MediaPickerModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Select Media Asset"
      subtitle="Pick an existing uploaded asset or upload a new file into the NovaTrend Media Library."
      maxWidthClass="max-w-5xl"
    >
      <MediaLibraryPanel
        canManage={canManage}
        defaultFolder={defaultFolder}
        selectedUrl={selectedUrl}
        onSelect={(asset) => {
          onPick(asset);
          onClose();
        }}
      />
    </Modal>
  );
}
