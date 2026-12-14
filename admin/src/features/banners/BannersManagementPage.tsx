import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { ActionMenu } from '../../components/ui/ActionMenu';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import { FormField, SelectInput, TextInput } from '../../components/forms/FormControls';
import { bannerApi, type BannerPayload } from '../../services/banner-api';
import { extractApiError } from '../../services/api-client';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { BannerRecord } from '../../types/admin';

export function BannersManagementPage() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission('banners.manage');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BannerRecord | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [linkUrl, setLinkUrl] = useState('/shop');
  const [position, setPosition] = useState('home_hero');
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-banners', { search, positionFilter, page }],
    queryFn: () =>
      bannerApi.getBanners({
        search: search || undefined,
        position: positionFilter || undefined,
        page,
      }),
  });

  const openCreateModal = () => {
    setEditingBanner(null);
    setTitle('');
    setSubtitle('');
    setImagePath('');
    setImageFile(null);
    setImagePreview('');
    setLinkUrl('/shop');
    setPosition('home_hero');
    setSortOrder(1);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (banner: BannerRecord) => {
    setEditingBanner(banner);
    setTitle(banner.title);
    setSubtitle(banner.subtitle ?? '');
    setImagePath(banner.image_path ?? banner.image_url);
    setImageFile(null);
    setImagePreview(banner.image_url);
    setLinkUrl(banner.link_url ?? '/shop');
    setPosition(banner.position || 'home_hero');
    setSortOrder(banner.sort_order ?? 0);
    setIsActive(banner.is_active);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: BannerPayload = {
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        image_path: imagePath.trim() || undefined,
        link_url: linkUrl.trim() || '/shop',
        position,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      };
      if (imageFile) {
        payload.image_file = imageFile;
      }
      if (editingBanner) {
        return bannerApi.updateBanner(editingBanner.id, payload);
      }
      return bannerApi.createBanner(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingBanner ? 'Banner updated & synced' : 'Banner published to Web & Mobile',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save banner',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => bannerApi.deleteBanner(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      setDeleteTarget(null);
      pushToast({ type: 'info', title: 'Banner removed' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Delete failed',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!editingBanner && !imageFile && !imagePath.trim()) {
      pushToast({
        type: 'error',
        title: 'Image required',
        description: 'Provide a hero banner URL or upload a banner image file.',
      });
      return;
    }
    saveMutation.mutate();
  };

  const banners = data?.banners ?? [];

  const columns: DataColumn<BannerRecord>[] = [
    {
      key: 'preview',
      header: 'Visual & Headline',
      render: (b) => (
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden border border-[#E5E9E5] bg-[#F7F8F7]">
            {b.image_url ? (
              <img src={b.image_url} alt={b.title} className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="h-4 w-4 text-[#858B85]" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-[#111111]">{b.title}</p>
            <p className="max-w-[320px] truncate text-[11px] text-[#606760]">
              {b.subtitle ?? '—'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'position',
      header: 'Placement',
      render: (b) => (
        <span className="border border-[#E5E9E5] bg-[#F7F8F7] px-2 py-0.5 font-mono text-[11px] text-[#111111]">
          {b.position}
        </span>
      ),
    },
    {
      key: 'link',
      header: 'Target Link',
      render: (b) => (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#164A36]">
          <ExternalLink className="h-3 w-3 shrink-0" />
          <span className="max-w-[180px] truncate">{b.link_url ?? '/shop'}</span>
        </span>
      ),
    },
    {
      key: 'sort',
      header: 'Sort',
      render: (b) => <span className="tabular-nums font-medium">{b.sort_order}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <StatusBadge status={b.is_active ? 'active' : 'inactive'} label={b.is_active ? 'Active' : 'Hidden'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (b) =>
        canManage ? (
          <ActionMenu
            label={`Actions for ${b.title}`}
            items={[
              {
                label: 'Edit Banner',
                icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                onClick: () => openEditModal(b),
              },
              {
                label: 'Delete Banner',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                tone: 'danger',
                onClick: () => setDeleteTarget(b),
              },
            ]}
          />
        ) : (
          <span className="text-[11px] text-[#858B85]">Read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banners & Hero Visuals"
        subtitle="Manage promotional hero banners synchronized live across the Website storefront and Mobile app."
        actions={
          canManage && (
            <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
              Add Banner
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-2">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search banner title or subtitle..."
          aria-label="Search banners"
        />
        <SelectInput
          value={positionFilter}
          onChange={(e) => {
            setPositionFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by placement"
        >
          <option value="">All Placements</option>
          <option value="home_hero">Home Hero Carousel</option>
          <option value="shop_banner">Shop Discovery Banner</option>
          <option value="promo_strip">Promotional Strip</option>
        </SelectInput>
      </div>

      <DataTable
        data={banners}
        columns={columns}
        keyExtractor={(b) => b.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No banners created yet"
        emptyDescription="Publish a hero slide to dynamically update Web and Mobile home banners."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBanner ? `Edit Banner: ${editingBanner.title}` : 'Add Storefront Banner'}
        subtitle="Updates sync live via catalog pulse to Web and Mobile clients."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Headline Title" htmlFor="banner-title" required>
            <TextInput
              id="banner-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Your Skin, Naturally Refined."
            />
          </FormField>

          <FormField label="Subtitle Copy" htmlFor="banner-subtitle">
            <TextInput
              id="banner-subtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Batch-verified Korean & French skincare delivered in Cambodia."
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Placement" htmlFor="banner-pos">
              <SelectInput
                id="banner-pos"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
              >
                <option value="home_hero">home_hero</option>
                <option value="shop_banner">shop_banner</option>
                <option value="promo_strip">promo_strip</option>
              </SelectInput>
            </FormField>

            <FormField label="Sort Order" htmlFor="banner-sort">
              <TextInput
                id="banner-sort"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
              />
            </FormField>

            <FormField label="Target Link" htmlFor="banner-link">
              <TextInput
                id="banner-link"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="/shop?category=serums-essences"
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <FormField label="Image URL or Storage Path" htmlFor="banner-img">
                  <TextInput
                    id="banner-img"
                    value={imagePath}
                    onChange={(e) => {
                      setImagePath(e.target.value);
                      if (!imageFile) setImagePreview(e.target.value);
                    }}
                    placeholder="https://... or upload below"
                  />
                </FormField>
              </div>
              {imagePreview && (
                <div className="h-12 w-20 shrink-0 overflow-hidden border border-[#E5E9E5] bg-[#F7F8F7]">
                  <img src={imagePreview} alt="Banner preview" className="h-full w-full object-cover" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#606760]">
              <label
                htmlFor="banner-img-file"
                className="cursor-pointer border border-[#D4DBD4] bg-[#F7F8F7] px-2.5 py-1 font-medium text-[#111111] hover:border-[#164A36]"
              >
                {imageFile ? `Selected: ${imageFile.name}` : 'Upload Banner Image (JPG/PNG/WebP)'}
              </label>
              <input
                id="banner-img-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setImageFile(file);
                  if (file) {
                    setImagePreview(URL.createObjectURL(file));
                  } else {
                    setImagePreview(imagePath);
                  }
                }}
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111111]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#164A36]"
            />
            <span>Active on Live Storefront & Mobile App</span>
          </label>

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Banner'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Storefront Banner"
        description={`Remove "${deleteTarget?.title ?? ''}" from the live home carousel?`}
        confirmLabel="Delete Banner"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
