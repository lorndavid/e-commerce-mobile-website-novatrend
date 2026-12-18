import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, Globe, ExternalLink } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { ActionMenu } from '../../components/ui/ActionMenu';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { brandApi } from '../../services/brand-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { cleanCatalogLabel } from '../../utils/catalog';
import type { Brand } from '../../types/admin';

export function BrandsManagementPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null);

  const [name, setName] = useState('');
  const [country, setCountry] = useState('South Korea');
  const [officialWebsite, setOfficialWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-brands', search],
    queryFn: () => brandApi.getBrands({ search: search || undefined }),
  });

  const brands = (data?.brands ?? []).filter((b) =>
    statusFilter ? b.status === statusFilter : true
  );

  const openCreate = () => {
    setEditingBrand(null);
    setName('');
    setCountry('South Korea');
    setOfficialWebsite('');
    setDescription('');
    setLogoUrl('');
    setLogoFile(null);
    setLogoPreviewUrl('');
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (brand: Brand) => {
    setEditingBrand(brand);
    setName(cleanCatalogLabel(brand.name));
    setCountry(brand.country);
    setOfficialWebsite(brand.official_website ?? '');
    setDescription(cleanCatalogLabel(brand.description));
    setLogoUrl(brand.logo ?? '');
    setLogoFile(null);
    setLogoPreviewUrl(brand.logo ?? '');
    setStatus(brand.status);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        country: country.trim(),
        official_website: officialWebsite.trim() || undefined,
        description: description.trim() || undefined,
        logo: !logoFile && logoUrl.trim() ? logoUrl.trim() : undefined,
        logo_file: logoFile ?? undefined,
        status,
      };
      if (editingBrand) {
        return brandApi.updateBrand(editingBrand.id, payload);
      }
      return brandApi.createBrand(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] });
      queryClient.invalidateQueries({ queryKey: ['admin-brands-all'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingBrand ? 'Brand updated' : 'Brand created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Brand save failed',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => brandApi.deleteBrand(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] });
      setDeleteTarget(null);
      pushToast({ type: 'info', title: 'Brand deleted' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Cannot delete brand',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const columns: DataColumn<Brand>[] = [
    {
      key: 'brand',
      header: 'Brand',
      render: (brand) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-[#E5E9E5] bg-[#F1F6F3] text-xs font-semibold uppercase text-[#164A36]">
            {brand.logo ? (
              <img src={brand.logo} alt={cleanCatalogLabel(brand.name)} className="h-full w-full object-contain" />
            ) : (
              cleanCatalogLabel(brand.name).slice(0, 2)
            )}
          </div>
          <div>
            <p className="font-medium text-[#111111]">{cleanCatalogLabel(brand.name)}</p>
            <p className="font-mono text-[11px] text-[#858B85]">{brand.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'country',
      header: 'Country',
      render: (brand) => (
        <span className="inline-flex items-center gap-1.5 text-[#111111]">
          <Globe className="h-3.5 w-3.5 text-[#164A36]" />
          <span>{brand.country}</span>
        </span>
      ),
    },
    {
      key: 'website',
      header: 'Official Website',
      render: (brand) =>
        brand.official_website ? (
          <a
            href={brand.official_website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#164A36] hover:underline"
          >
            <span className="max-w-[200px] truncate">{brand.official_website}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        ) : (
          <span className="text-[#858B85]">—</span>
        ),
    },
    {
      key: 'products',
      header: 'Products',
      render: (brand) => (
        <span className="tabular-nums font-medium text-[#111111]">{brand.products_count ?? 0}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (brand) => <StatusBadge status={brand.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (brand) => (
        <ActionMenu
          label={`Actions for ${brand.name}`}
          items={[
            {
              label: 'Edit Brand',
              icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
              onClick: () => openEdit(brand),
            },
            {
              label: 'Delete Brand',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              tone: 'danger',
              onClick: () => setDeleteTarget(brand),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brands"
        subtitle="Manage international beauty brand directory, country of origin, and catalog status."
        actions={
          <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
            Add Brand
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-2">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search brand name or country..."
          aria-label="Search brand name"
        />
        <SelectInput
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by brand status"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectInput>
      </div>

      <DataTable
        data={brands}
        columns={columns}
        keyExtractor={(b) => b.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No brands found"
        emptyDescription="Add an international beauty brand or adjust your search."
        mobileCardRender={(brand) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E9E5] bg-[#F1F6F3] font-semibold text-[#164A36]">
                  {cleanCatalogLabel(brand.name).slice(0, 2)}
                </div>
                <div>
                  <p className="font-medium text-[#111111]">{cleanCatalogLabel(brand.name)}</p>
                  <p className="text-[11px] text-[#606760]">{brand.country}</p>
                </div>
              </div>
              <ActionMenu
                items={[
                  {
                    label: 'Edit Brand',
                    icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                    onClick: () => openEdit(brand),
                  },
                  {
                    label: 'Delete Brand',
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    tone: 'danger',
                    onClick: () => setDeleteTarget(brand),
                  },
                ]}
              />
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="tabular-nums text-[#606760]">
                {brand.products_count ?? 0} product(s)
              </span>
              <StatusBadge status={brand.status} />
            </div>
          </div>
        )}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBrand ? `Edit Brand: ${editingBrand.name}` : 'Create International Brand'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Brand Name" htmlFor="br-name" required>
              <TextInput
                id="br-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
            <FormField label="Country of Origin" htmlFor="br-country" required>
              <TextInput
                id="br-country"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Official Website URL" htmlFor="br-web">
              <TextInput
                id="br-web"
                type="url"
                value={officialWebsite}
                onChange={(e) => setOfficialWebsite(e.target.value)}
                placeholder="https://..."
              />
            </FormField>
            <FormField label="Status" htmlFor="br-status">
              <SelectInput
                id="br-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </SelectInput>
            </FormField>
          </div>

          <FormField label="Description" htmlFor="br-desc">
            <TextareaInput
              id="br-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <div className="space-y-2">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <FormField label="Brand Logo URL" htmlFor="br-logo">
                  <TextInput
                    id="br-logo"
                    value={logoUrl}
                    onChange={(e) => {
                      setLogoUrl(e.target.value);
                      if (!logoFile) setLogoPreviewUrl(e.target.value);
                    }}
                    placeholder="https://... (or upload logo below)"
                  />
                </FormField>
              </div>
              {(logoPreviewUrl || logoUrl) && (
                <div className="h-10 w-10 shrink-0 overflow-hidden border border-[#E5E9E5] bg-white p-1">
                  <img
                    src={logoPreviewUrl || logoUrl}
                    alt="Logo preview"
                    className="h-full w-full object-contain"
                  />
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#606760]">
              <label
                htmlFor="br-logo-file"
                className="cursor-pointer border border-[#D4DBD4] bg-[#F7F8F7] px-2.5 py-1 font-medium text-[#111111] transition-colors hover:border-[#164A36]"
              >
                {logoFile ? `Selected: ${logoFile.name}` : 'Upload Logo File (JPG/PNG/WebP)'}
              </label>
              <input
                id="br-logo-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setLogoFile(file);
                  setLogoPreviewUrl(file ? URL.createObjectURL(file) : logoUrl);
                }}
              />
              {logoFile && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoFile(null);
                    setLogoPreviewUrl(logoUrl);
                  }}
                  className="text-red-700 hover:underline"
                >
                  Clear upload
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              Save Brand
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Brand"
        description={`Confirm deletion of brand "${deleteTarget?.name ?? ''}".`}
        confirmLabel="Delete Brand"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
