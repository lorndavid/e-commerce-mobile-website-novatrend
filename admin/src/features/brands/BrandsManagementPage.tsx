import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, Globe, ExternalLink } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Overlays';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { brandApi } from '../../services/brand-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { Brand } from '../../types/admin';

export function BrandsManagementPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);

  const [name, setName] = useState('');
  const [country, setCountry] = useState('South Korea');
  const [officialWebsite, setOfficialWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-brands', search],
    queryFn: () => brandApi.getBrands({ search: search || undefined }),
  });

  const brands = data?.brands ?? [];

  const openCreate = () => {
    setEditingBrand(null);
    setName('');
    setCountry('South Korea');
    setOfficialWebsite('');
    setDescription('');
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (brand: Brand) => {
    setEditingBrand(brand);
    setName(brand.name);
    setCountry(brand.country);
    setOfficialWebsite(brand.official_website ?? '');
    setDescription(brand.description ?? '');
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="International Beauty Brands"
        subtitle="Manage international brand directory, country of origin, and catalog status."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Brand</span>
          </button>
        }
      />

      <div className="border border-[#E5E8E3] bg-white p-4">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search brand name..."
          className="max-w-sm"
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : brands.length === 0 ? (
        <EmptyState title="No brands found" description="Add an international beauty brand." />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Brand Name</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Official Website</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {brands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#171A17]">{brand.name}</p>
                      <p className="font-mono text-[11px] text-[#929892]">{brand.slug}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[#171A17]">
                        <Globe className="h-3.5 w-3.5 text-[#164A36]" />
                        <span>{brand.country}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {brand.official_website ? (
                        <a
                          href={brand.official_website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#164A36] hover:underline"
                        >
                          <span>{brand.official_website}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {brand.products_count ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={brand.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(brand)}
                          aria-label={`Edit ${brand.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(brand.id)}
                          aria-label={`Delete ${brand.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-red-700 hover:border-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="border border-[#E5E8E3] px-4 py-2 text-xs font-semibold uppercase"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="bg-[#164A36] px-5 py-2 text-xs font-semibold uppercase text-white"
            >
              Save Brand
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
