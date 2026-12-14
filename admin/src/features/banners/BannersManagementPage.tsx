import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlignCenter,
  AlignLeft,
  CalendarClock,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { bannerApi, type BannerPayload } from '../../services/banner-api';
import { extractApiError } from '../../services/api-client';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { BannerRecord, CmsSettingsData } from '../../types/admin';
import { CmsPagesTab } from './CmsPagesTab';
import { MediaLibraryPanel, MediaPickerModal } from './MediaPickerModal';
import { DEFAULT_HOME_SECTIONS, StorefrontSectionsTab } from './StorefrontSectionsTab';

type ActiveStudioTab = 'banners' | 'cms_copy' | 'pages' | 'media';
type OverlayMode = 'left' | 'center' | 'image_only';
type PreviewDevice = 'desktop' | 'mobile';

interface BannerFormState {
  title: string;
  badge_text: string;
  subtitle: string;
  highlight_text: string;
  image_path: string;
  image_file: File | null;
  link_url: string;
  cta_label: string;
  secondary_cta_label: string;
  secondary_cta_url: string;
  text_alignment: OverlayMode;
  show_text_overlay: boolean;
  overlay_opacity: number;
  position: string;
  sort_order: string;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
}

const DEFAULT_FORM_STATE: BannerFormState = {
  title: '',
  badge_text: 'AUTHENTIC K-BEAUTY & FRENCH DERM',
  subtitle: '',
  highlight_text: 'Panthenol B5 + Centella Barrier Care',
  image_path: '',
  image_file: null,
  link_url: '/shop',
  cta_label: 'Shop Collection',
  secondary_cta_label: 'Explore Brands',
  secondary_cta_url: '/brands',
  text_alignment: 'left',
  show_text_overlay: true,
  overlay_opacity: 45,
  position: 'home_hero',
  sort_order: '0',
  is_active: true,
  starts_at: '',
  ends_at: '',
};

const DEFAULT_CMS_FORM: CmsSettingsData = {
  announcement_text: '',
  announcement_text_km: '',
  closing_tag: '',
  closing_headline: '',
  home_sections: DEFAULT_HOME_SECTIONS,
};

const POSITION_LABELS: Record<string, string> = {
  home_hero: 'Home Hero Stage (1280×500)',
  home_mid: 'Mid Storefront Spotlight',
  promo_strip: 'Editorial Promo Strip',
};

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function getBannerStatus(b: BannerRecord): 'active' | 'scheduled' | 'expired' | 'inactive' {
  if (!b.is_active) return 'inactive';
  const now = Date.now();
  if (b.starts_at && new Date(b.starts_at).getTime() > now) return 'scheduled';
  if (b.ends_at && new Date(b.ends_at).getTime() < now) return 'expired';
  return 'active';
}

export function BannersManagementPage() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission('banners.manage');
  const queryClient = useQueryClient();
  const pushToast = useAdminToastStore((s) => s.pushToast);

  const [studioTab, setStudioTab] = useState<ActiveStudioTab>('banners');
  const [positionFilter, setPositionFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [editingBanner, setEditingBanner] = useState<BannerRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BannerRecord | null>(null);
  const [form, setForm] = useState<BannerFormState>(DEFAULT_FORM_STATE);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [cmsForm, setCmsForm] = useState<CmsSettingsData>(DEFAULT_CMS_FORM);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  const {
    data: bannersRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-banners', positionFilter, activeFilter, search, page],
    queryFn: () =>
      bannerApi.getBanners({
        position: positionFilter || undefined,
        is_active: activeFilter || undefined,
        search: search.trim() || undefined,
        page,
      }),
  });

  const { data: cmsRes, isLoading: cmsLoading } = useQuery({
    queryKey: ['admin-cms-settings'],
    queryFn: () => bannerApi.getCmsSettings(),
    enabled: studioTab === 'cms_copy',
  });

  useEffect(() => {
    if (cmsRes) {
      setCmsForm({
        announcement_text: cmsRes.announcement_text ?? '',
        announcement_text_km: cmsRes.announcement_text_km ?? '',
        closing_tag: cmsRes.closing_tag ?? '',
        closing_headline: cmsRes.closing_headline ?? '',
        home_sections:
          cmsRes.home_sections && cmsRes.home_sections.length > 0
            ? cmsRes.home_sections
            : DEFAULT_HOME_SECTIONS,
      });
    }
  }, [cmsRes]);

  const invalidateSync = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-cms-settings'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-live-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: BannerPayload) => bannerApi.createBanner(payload),
    onSuccess: () => {
      invalidateSync();
      pushToast({
        type: 'success',
        title: 'Banner created & synced live',
        description: 'Website & Mobile storefronts will auto-refresh on the next catalog pulse.',
      });
      closeModal();
    },
    onError: (err) => setFormError(extractApiError(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: BannerPayload }) =>
      bannerApi.updateBanner(id, payload),
    onSuccess: () => {
      invalidateSync();
      pushToast({
        type: 'success',
        title: 'Banner updated & synced live',
        description: 'Changes are active across Website and Mobile hero carousels.',
      });
      closeModal();
    },
    onError: (err) => setFormError(extractApiError(err)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (banner: BannerRecord) =>
      bannerApi.updateBanner(banner.id, { is_active: !banner.is_active }),
    onSuccess: (updated) => {
      invalidateSync();
      pushToast({
        type: 'info',
        title: updated.is_active ? 'Banner published' : 'Banner unpublished',
        description: updated.title || `Banner #${updated.id}`,
      });
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => bannerApi.deleteBanner(id),
    onSuccess: () => {
      invalidateSync();
      pushToast({ type: 'success', title: 'Banner removed from CMS' });
      setDeleteTarget(null);
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const cmsSaveMutation = useMutation({
    mutationFn: (payload: Partial<CmsSettingsData>) => bannerApi.updateCmsSettings(payload),
    onSuccess: (saved) => {
      setCmsForm((prev) => ({ ...prev, ...saved }));
      invalidateSync();
      pushToast({
        type: 'success',
        title: 'Storefront CMS copy & sections saved',
        description: 'Live updates pushed across Website and Mobile.',
      });
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const closeModal = () => {
    setModalOpen(false);
    setEditingBanner(null);
    setForm(DEFAULT_FORM_STATE);
    setPreviewDevice('desktop');
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      setPreviewObjectUrl(null);
    }
    setFormError(null);
  };

  const openCreate = () => {
    setEditingBanner(null);
    setForm(DEFAULT_FORM_STATE);
    setPreviewDevice('desktop');
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      setPreviewObjectUrl(null);
    }
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (banner: BannerRecord) => {
    setEditingBanner(banner);
    setPreviewDevice('desktop');
    const alignment: OverlayMode =
      banner.text_alignment ?? (banner.show_text_overlay === false ? 'image_only' : 'left');
    setForm({
      title: banner.title ?? '',
      badge_text: banner.badge_text ?? '',
      subtitle: banner.subtitle ?? '',
      highlight_text: banner.highlight_text ?? '',
      image_path: banner.image_url || banner.image_path || '',
      image_file: null,
      link_url: banner.link_url ?? '/shop',
      cta_label: banner.cta_label ?? '',
      secondary_cta_label: banner.secondary_cta_label ?? '',
      secondary_cta_url: banner.secondary_cta_url ?? '',
      text_alignment: alignment,
      show_text_overlay: banner.show_text_overlay ?? alignment !== 'image_only',
      overlay_opacity: banner.overlay_opacity ?? 45,
      position: banner.position || 'home_hero',
      sort_order: String(banner.sort_order ?? 0),
      is_active: banner.is_active,
      starts_at: toDateInputValue(banner.starts_at),
      ends_at: toDateInputValue(banner.ends_at),
    });
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      setPreviewObjectUrl(null);
    }
    setFormError(null);
    setModalOpen(true);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }
    if (file) {
      setPreviewObjectUrl(URL.createObjectURL(file));
      setForm((prev) => ({ ...prev, image_file: file }));
    } else {
      setPreviewObjectUrl(null);
      setForm((prev) => ({ ...prev, image_file: null }));
    }
  };

  const handleOverlayModeChange = (mode: OverlayMode) => {
    setForm((prev) => ({
      ...prev,
      text_alignment: mode,
      show_text_overlay: mode !== 'image_only',
    }));
  };

  const handleSaveBanner = () => {
    setFormError(null);
    const trimmedTitle = form.title.trim();
    const trimmedImage = form.image_path.trim();

    if (form.show_text_overlay && !trimmedTitle) {
      setFormError('Enter a headline title or switch Overlay Mode to Image Only.');
      return;
    }

    if (!editingBanner && !form.image_file && !trimmedImage) {
      setFormError('Provide a banner image URL/path, choose from Media Library, or upload a file.');
      return;
    }

    const payload: BannerPayload = {
      title: trimmedTitle,
      badge_text: form.badge_text.trim(),
      subtitle: form.subtitle.trim(),
      highlight_text: form.highlight_text.trim(),
      link_url: form.link_url.trim() || '/shop',
      cta_label: form.cta_label.trim(),
      secondary_cta_label: form.secondary_cta_label.trim(),
      secondary_cta_url: form.secondary_cta_url.trim(),
      text_alignment: form.text_alignment,
      show_text_overlay: form.show_text_overlay,
      overlay_opacity: Math.max(0, Math.min(85, Number(form.overlay_opacity) || 0)),
      position: form.position,
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
      starts_at: form.starts_at || null,
      ends_at: form.ends_at || null,
    };

    if (form.image_file) {
      payload.image_file = form.image_file;
    } else if (trimmedImage) {
      payload.image_path = trimmedImage;
    }

    if (editingBanner) {
      updateMutation.mutate({ id: editingBanner.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const livePreviewSrc = useMemo(() => {
    if (previewObjectUrl) return previewObjectUrl;
    if (form.image_path.trim()) return form.image_path.trim();
    return editingBanner?.image_url ?? '';
  }, [previewObjectUrl, form.image_path, editingBanner]);

  const banners = bannersRes?.banners ?? [];
  const meta = bannersRes?.meta;

  const columns: DataColumn<BannerRecord>[] = [
    {
      key: 'preview',
      header: 'Single-Image Preview',
      render: (b) => {
        const hasOverlay = b.show_text_overlay !== false && b.text_alignment !== 'image_only';
        return (
          <div className="relative aspect-[1280/500] w-44 overflow-hidden border border-[#E5E9E5] bg-[#103D2D]">
            {b.image_url ? (
              <img
                src={b.image_url}
                alt={b.title || `Banner #${b.id}`}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#8ED6B3]/70">
                <ImageIcon className="h-5 w-5" />
              </div>
            )}
            {hasOverlay && (
              <span className="pointer-events-none absolute right-1.5 bottom-1.5 bg-[#0B2B1E]/80 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.06em] text-white">
                {b.text_alignment === 'center' ? 'Center' : 'Left'}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'content',
      header: 'Headline & CMS Copy',
      render: (b) => (
        <div className="max-w-xs space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#111111]">
              {b.title || `Pure Image Artwork #${b.id}`}
            </span>
            <span className="border border-[#E5E9E5] bg-[#F7F8F7] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#606760]">
              {b.text_alignment === 'image_only' || b.show_text_overlay === false
                ? 'Image Only'
                : b.text_alignment === 'center'
                  ? 'Centered'
                  : 'Left Overlay'}
            </span>
          </div>
          {b.badge_text && (
            <p className="truncate text-[11px] font-medium text-[#164A36]">{b.badge_text}</p>
          )}
          {b.subtitle && <p className="line-clamp-2 text-[11px] text-[#606760]">{b.subtitle}</p>}
          {b.highlight_text && (
            <p className="truncate text-[10px] text-[#2F7655]">✦ {b.highlight_text}</p>
          )}
        </div>
      ),
    },
    {
      key: 'placement',
      header: 'Slot & Order',
      render: (b) => (
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#111111]">
            {POSITION_LABELS[b.position] ?? b.position}
          </p>
          <p className="text-[11px] text-[#606760] tabular-nums">Sort #{b.sort_order}</p>
        </div>
      ),
    },
    {
      key: 'links',
      header: 'CTAs & Route',
      render: (b) => (
        <div className="max-w-[180px] space-y-1">
          <p className="truncate font-mono text-[11px] text-[#111111]">
            {b.cta_label ? `${b.cta_label} → ` : ''}
            {b.link_url || '/shop'}
          </p>
          {b.secondary_cta_label && (
            <p className="truncate text-[11px] text-[#606760]">
              + {b.secondary_cta_label} → {b.secondary_cta_url || '/brands'}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule & Status',
      render: (b) => {
        const status = getBannerStatus(b);
        return (
          <div className="space-y-1.5">
            <StatusBadge
              status={
                status === 'scheduled' ? 'pending' : status === 'expired' ? 'cancelled' : status
              }
              label={status}
            />
            {(b.starts_at || b.ends_at) && (
              <p className="flex items-center gap-1 text-[10px] text-[#606760] tabular-nums">
                <CalendarClock className="h-3 w-3 shrink-0" />
                <span>
                  {b.starts_at ? toDateInputValue(b.starts_at) : 'Now'} –{' '}
                  {b.ends_at ? toDateInputValue(b.ends_at) : '∞'}
                </span>
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (b) => (
        <div className="flex items-center justify-end gap-1.5">
          {canManage && (
            <>
              <Button
                variant="secondary"
                size="sm"
                title={b.is_active ? 'Unpublish banner' : 'Publish banner'}
                onClick={() => toggleActiveMutation.mutate(b)}
              >
                {b.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openEdit(b)}
                aria-label={`Edit ${b.title || `banner ${b.id}`}`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteTarget(b)}
                aria-label={`Delete ${b.title || `banner ${b.id}`}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banners & Storefront CMS Studio"
        subtitle="Manage single-image full-bleed hero banners, home sections, bilingual store pages, and media assets synced live to Web & Mobile."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </Button>
            {canManage && studioTab === 'banners' && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add Banner</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Strapi-Inspired 4-Tab CMS Studio Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E9E5] pb-3">
        <button
          type="button"
          onClick={() => setStudioTab('banners')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors ${
            studioTab === 'banners'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#606760] hover:text-[#111111]'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Hero & Promo Banners</span>
        </button>
        <button
          type="button"
          onClick={() => setStudioTab('cms_copy')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors ${
            studioTab === 'cms_copy'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#606760] hover:text-[#111111]'
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" />
          <span>Storefront Copy CMS</span>
        </button>
        <button
          type="button"
          onClick={() => setStudioTab('pages')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors ${
            studioTab === 'pages'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#606760] hover:text-[#111111]'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Pages & Policies</span>
        </button>
        <button
          type="button"
          onClick={() => setStudioTab('media')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors ${
            studioTab === 'media'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#606760] hover:text-[#111111]'
          }`}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Media Library</span>
        </button>
      </div>

      {studioTab === 'banners' && (
        <>
          <div className="flex flex-col justify-between gap-3 border border-[#164A36]/20 bg-[#F1F6F3] px-4 py-3 sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#164A36]">
                1 Image = 1 Full-Bleed Banner Stage (No Split Seam)
              </p>
              <p className="text-[11px] text-[#355A4A]">
                Desktop container: <strong>1280 × 500 px (2.56:1)</strong> • Recommended 2x export:{' '}
                <strong>2560 × 1000 px</strong> (or <strong>1920 × 750 px</strong>), JPG/WebP/PNG ≤ 5 MB.
                Pick <strong>Image Only</strong> for pre-designed artwork, or{' '}
                <strong>Left / Center Overlay</strong> for live editable CMS typography.
              </p>
            </div>
            <span className="shrink-0 border border-[#164A36]/25 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#164A36] tabular-nums">
              2560 × 1000 px • 2.56:1
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-3">
            <TextInput
              placeholder="Search headline, badge, or subtitle..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <SelectInput
              value={positionFilter}
              onChange={(e) => {
                setPositionFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Placement Positions</option>
              <option value="home_hero">Home Hero Stage (1280×500)</option>
              <option value="home_mid">Mid Storefront Spotlight</option>
              <option value="promo_strip">Editorial Promo Strip</option>
            </SelectInput>
            <SelectInput
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="1">Published Only</option>
              <option value="0">Unpublished Only</option>
            </SelectInput>
          </div>

          <DataTable
            data={banners}
            columns={columns}
            keyExtractor={(b) => b.id}
            isLoading={isLoading}
            isError={isError}
            errorMessage={error ? extractApiError(error) : undefined}
            onRetry={() => void refetch()}
            emptyTitle="No storefront banners configured"
            emptyDescription="Create a 2560 × 1000 px (or 1280 × 500 px) hero banner to feature seasonal launches on Website & Mobile."
            emptyAction={
              canManage ? (
                <Button variant="primary" size="sm" onClick={openCreate}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Banner</span>
                </Button>
              ) : undefined
            }
            pagination={
              meta && meta.last_page && meta.last_page > 1
                ? {
                    currentPage: meta.current_page ?? 1,
                    lastPage: meta.last_page,
                    total: meta.total,
                    onPageChange: setPage,
                  }
                : undefined
            }
          />
        </>
      )}

      {studioTab === 'cms_copy' && (
        <StorefrontSectionsTab
          cmsForm={cmsForm}
          setCmsForm={setCmsForm}
          isLoading={cmsLoading}
          isSaving={cmsSaveMutation.isPending}
          canManage={canManage}
          onSave={() => cmsSaveMutation.mutate(cmsForm)}
        />
      )}

      {studioTab === 'pages' && <CmsPagesTab canManage={canManage} />}

      {studioTab === 'media' && (
        <MediaLibraryPanel canManage={canManage} defaultFolder="banners" />
      )}

      {/* Create / Edit Single-Image Banner Modal with Dual Web/Mobile Preview */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={
          editingBanner ? `Edit Banner #${editingBanner.id}` : 'Create Single-Image Hero Banner'
        }
        subtitle="1 image spans the full banner stage (1280 × 500 px aspect 2.56:1) synced to Website & Mobile."
        maxWidthClass="max-w-4xl"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={isSaving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveBanner} disabled={isSaving}>
              <Save className="h-3.5 w-3.5" />
              <span>{isSaving ? 'Saving Banner...' : 'Save Banner'}</span>
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {formError && (
            <div
              role="alert"
              className="border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {formError}
            </div>
          )}

          {/* Dual Web / Mobile Single-Image Interactive Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#606760]">
              <span className="font-semibold uppercase tracking-[0.08em]">
                {previewDevice === 'desktop'
                  ? 'Desktop Web Preview (1280 × 500 px Single Artwork)'
                  : 'Mobile App Preview (390 px Viewport)'}
              </span>
              <div className="flex items-center gap-2">
                <div className="inline-flex border border-[#E5E9E5] bg-[#F7F8F7] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium ${
                      previewDevice === 'desktop'
                        ? 'bg-white text-[#164A36]'
                        : 'text-[#606760]'
                    }`}
                  >
                    <Monitor className="h-3 w-3" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium ${
                      previewDevice === 'mobile'
                        ? 'bg-white text-[#164A36]'
                        : 'text-[#606760]'
                    }`}
                  >
                    <Smartphone className="h-3 w-3" />
                    <span>Mobile</span>
                  </button>
                </div>
                <span className="font-mono">
                  {form.show_text_overlay
                    ? `${form.text_alignment.toUpperCase()} • ${form.overlay_opacity}%`
                    : 'IMAGE ONLY'}
                </span>
              </div>
            </div>

            <div className="flex justify-center bg-[#F7F8F7] p-3 border border-[#E5E9E5]">
              <div
                className={`relative overflow-hidden rounded-xl border border-[#D7DED8] bg-[#103D2D] ${
                  previewDevice === 'desktop'
                    ? 'aspect-[1280/500] w-full'
                    : 'aspect-[390/440] w-[260px]'
                }`}
              >
                {livePreviewSrc ? (
                  <img
                    src={livePreviewSrc}
                    alt={form.title || 'Banner preview'}
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center text-white/70">
                    <ImageIcon className="h-7 w-7" />
                    <span className="text-xs">
                      Upload 2560 × 1000 px artwork, pick from Media Library, or paste URL
                    </span>
                  </div>
                )}

                {form.show_text_overlay && form.text_alignment !== 'image_only' && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          form.text_alignment === 'center'
                            ? `rgba(11, 43, 30, ${form.overlay_opacity / 100})`
                            : `linear-gradient(90deg, rgba(11, 43, 30, ${Math.min(0.92, (form.overlay_opacity + 22) / 100)}) 0%, rgba(16, 61, 45, ${form.overlay_opacity / 100}) 52%, rgba(16, 61, 45, 0.08) 100%)`,
                      }}
                    />
                    <div
                      className={`relative z-10 flex h-full flex-col justify-center px-6 py-4 text-white ${
                        form.text_alignment === 'center'
                          ? 'mx-auto max-w-xl items-center text-center'
                          : 'max-w-md items-start text-left'
                      }`}
                    >
                      {form.badge_text.trim() && (
                        <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#8ED6B3]">
                          {form.badge_text}
                        </span>
                      )}
                      <h4 className="mt-2 text-lg font-bold leading-tight text-white sm:text-xl">
                        {form.title.trim() || 'Your Skin, Naturally Refined.'}
                      </h4>
                      {form.subtitle.trim() && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-white/90">
                          {form.subtitle}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {form.highlight_text.trim() && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[10px] text-white">
                            <Sparkles className="h-2.5 w-2.5 text-[#8ED6B3]" />
                            {form.highlight_text}
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-white px-3.5 py-1 text-[10px] font-semibold text-[#164A36]">
                          {form.cta_label.trim() || 'Shop Collection'} →
                        </span>
                        {form.secondary_cta_label.trim() && (
                          <span className="rounded-full border border-white/40 bg-white/10 px-3 py-1 text-[10px] font-semibold text-white">
                            {form.secondary_cta_label}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Layout / Overlay Mode Controls */}
          <div className="grid grid-cols-1 gap-4 border border-[#E5E9E5] bg-[#F7F8F7] p-4 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[#606760]">
                Overlay Composition Mode
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleOverlayModeChange('left')}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${
                    form.show_text_overlay && form.text_alignment === 'left'
                      ? 'border-[#164A36] bg-[#164A36] text-white'
                      : 'border-[#E5E9E5] bg-white text-[#606760]'
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                  <span>Left Overlay</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOverlayModeChange('center')}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${
                    form.show_text_overlay && form.text_alignment === 'center'
                      ? 'border-[#164A36] bg-[#164A36] text-white'
                      : 'border-[#E5E9E5] bg-white text-[#606760]'
                  }`}
                >
                  <AlignCenter className="h-3.5 w-3.5" />
                  <span>Center Overlay</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOverlayModeChange('image_only')}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${
                    !form.show_text_overlay || form.text_alignment === 'image_only'
                      ? 'border-[#164A36] bg-[#164A36] text-white'
                      : 'border-[#E5E9E5] bg-white text-[#606760]'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Image Only</span>
                </button>
              </div>
            </div>
            <div className="sm:col-span-5">
              <label
                htmlFor="banner-scrim-opacity"
                className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.08em] text-[#606760]"
              >
                <span>Backdrop Scrim Darkness</span>
                <span className="font-mono text-[#164A36]">{form.overlay_opacity}%</span>
              </label>
              <input
                id="banner-scrim-opacity"
                type="range"
                min={0}
                max={85}
                step={5}
                disabled={!form.show_text_overlay}
                value={form.overlay_opacity}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, overlay_opacity: Number(e.target.value) }))
                }
                className="w-full accent-[#164A36] disabled:opacity-40"
              />
            </div>
          </div>

          {/* Single Image Source + Media Library Picker */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <FormField
                label="Image URL or Storage Path"
                htmlFor="banner-image-path"
                required={!form.image_file && !editingBanner}
                hint="Recommended: 2560 × 1000 px (2x Retina) single wide banner."
              >
                <TextInput
                  id="banner-image-path"
                  value={form.image_path}
                  onChange={(e) => setForm((p) => ({ ...p, image_path: e.target.value }))}
                  placeholder="/images/hero-novatrend-skin.jpg or https://..."
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="Media Library" htmlFor="banner-media-pick">
                <Button
                  id="banner-media-pick"
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => setMediaPickerOpen(true)}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>Choose Asset</span>
                </Button>
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="Upload New File" htmlFor="banner-image-file">
                <label
                  htmlFor="banner-image-file"
                  className="flex h-9 cursor-pointer items-center justify-center gap-1.5 border border-dashed border-[#164A36]/40 bg-[#F1F6F3] px-2.5 text-xs font-medium text-[#164A36] hover:bg-[#E7F0EB]"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {form.image_file ? form.image_file.name : 'Upload File'}
                  </span>
                </label>
                <input
                  id="banner-image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </FormField>
            </div>
          </div>

          {/* CMS Text Overlay Fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Headline Title"
              htmlFor="banner-title"
              required={form.show_text_overlay}
              hint={
                !form.show_text_overlay
                  ? 'Optional internal alt label for Image-Only banner.'
                  : undefined
              }
            >
              <TextInput
                id="banner-title"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Your Skin, Naturally Refined."
              />
            </FormField>

            <FormField label="Eyebrow Badge Text" htmlFor="banner-badge">
              <TextInput
                id="banner-badge"
                value={form.badge_text}
                onChange={(e) => setForm((p) => ({ ...p, badge_text: e.target.value }))}
                placeholder="AUTHENTIC K-BEAUTY & FRENCH DERM"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Subtitle / Description" htmlFor="banner-subtitle">
              <TextareaInput
                id="banner-subtitle"
                rows={2}
                value={form.subtitle}
                onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                placeholder="Authentic Korean and French formulations curated for Cambodia with FEFO batch-verified freshness."
              />
            </FormField>

            <FormField label="Highlight Pill (Sparkle Tag)" htmlFor="banner-highlight">
              <TextInput
                id="banner-highlight"
                value={form.highlight_text}
                onChange={(e) => setForm((p) => ({ ...p, highlight_text: e.target.value }))}
                placeholder="Panthenol B5 + Centella Barrier Care"
              />
            </FormField>
          </div>

          {/* CTAs & Links */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Primary CTA Button Text" htmlFor="banner-cta-label">
              <TextInput
                id="banner-cta-label"
                value={form.cta_label}
                onChange={(e) => setForm((p) => ({ ...p, cta_label: e.target.value }))}
                placeholder="Shop Collection"
              />
            </FormField>
            <FormField label="Primary Link URL (Click Target)" htmlFor="banner-link-url">
              <TextInput
                id="banner-link-url"
                value={form.link_url}
                onChange={(e) => setForm((p) => ({ ...p, link_url: e.target.value }))}
                placeholder="/shop?category=serums-essences"
              />
            </FormField>
            <FormField label="Secondary CTA Button Text" htmlFor="banner-secondary-cta">
              <TextInput
                id="banner-secondary-cta"
                value={form.secondary_cta_label}
                onChange={(e) =>
                  setForm((p) => ({ ...p, secondary_cta_label: e.target.value }))
                }
                placeholder="Explore Brands (optional)"
              />
            </FormField>
            <FormField label="Secondary Link URL" htmlFor="banner-secondary-url">
              <TextInput
                id="banner-secondary-url"
                value={form.secondary_cta_url}
                onChange={(e) =>
                  setForm((p) => ({ ...p, secondary_cta_url: e.target.value }))
                }
                placeholder="/brands"
              />
            </FormField>
          </div>

          {/* Placement & Scheduling */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <FormField label="Position" htmlFor="banner-position">
              <SelectInput
                id="banner-position"
                value={form.position}
                onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
              >
                <option value="home_hero">home_hero (Hero Stage)</option>
                <option value="home_mid">home_mid (Mid Spotlight)</option>
                <option value="promo_strip">promo_strip (Promo Strip)</option>
              </SelectInput>
            </FormField>

            <FormField label="Sort Order" htmlFor="banner-sort-order">
              <TextInput
                id="banner-sort-order"
                type="number"
                min={0}
                value={form.sort_order}
                onChange={(e) => setForm((p) => ({ ...p, sort_order: e.target.value }))}
              />
            </FormField>

            <FormField label="Starts At" htmlFor="banner-starts-at">
              <TextInput
                id="banner-starts-at"
                type="date"
                value={form.starts_at}
                onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))}
              />
            </FormField>

            <FormField label="Ends At" htmlFor="banner-ends-at">
              <TextInput
                id="banner-ends-at"
                type="date"
                value={form.ends_at}
                onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))}
              />
            </FormField>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111111]">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
              className="h-4 w-4 accent-[#164A36]"
            />
            <span>Publish immediately to Website & Mobile storefront</span>
          </label>
        </div>
      </Modal>

      <MediaPickerModal
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        canManage={canManage}
        defaultFolder="banners"
        selectedUrl={form.image_path}
        onPick={(asset) => {
          if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            setPreviewObjectUrl(null);
          }
          setForm((prev) => ({
            ...prev,
            image_file: null,
            image_path: asset.url,
          }));
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Banner?"
        description={`Remove "${deleteTarget?.title || `Banner #${deleteTarget?.id ?? ''}`}" from both Website & Mobile storefronts.`}
        confirmLabel="Delete Banner"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
