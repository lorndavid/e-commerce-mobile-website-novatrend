import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2 } from 'lucide-react';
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
import { categoryApi } from '../../services/category-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { Category } from '../../types/admin';

export function CategoriesManagementPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => categoryApi.getCategories(),
  });

  const categories = data?.categories ?? [];

  const openCreate = () => {
    setEditingCat(null);
    setName('');
    setParentId('');
    setDescription('');
    setSortOrder(0);
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setParentId(cat.parent_id ? String(cat.parent_id) : '');
    setDescription(cat.description ?? '');
    setSortOrder(cat.sort_order ?? 0);
    setStatus(cat.status);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        parent_id: parentId ? Number(parentId) : null,
        description: description.trim() || undefined,
        sort_order: Number(sortOrder) || 0,
        status,
      };
      if (editingCat) {
        return categoryApi.updateCategory(editingCat.id, payload);
      }
      return categoryApi.createCategory(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin-categories-all'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingCat ? 'Category updated' : 'Category created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Category save failed',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => categoryApi.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      pushToast({ type: 'info', title: 'Category deleted' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Cannot delete category',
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
        title="Category Hierarchy Management"
        subtitle="Organize skincare and cosmetics taxonomy with parent-child relationships."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Plus className="h-4 w-4" />
            <span>Create Category</span>
          </button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories configured"
          description="Create your first product category."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Category Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Hierarchy</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {categories.map((cat) => {
                  const parent = categories.find((p) => p.id === cat.parent_id);
                  return (
                    <tr key={cat.id} className="hover:bg-[#F7F8F6]">
                      <td className="px-4 py-3 font-semibold text-[#171A17]">
                        {cat.parent_id ? `↳ ${cat.name}` : cat.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#666E67]">{cat.slug}</td>
                      <td className="px-4 py-3 text-[#666E67]">
                        {parent ? `Subcategory of ${parent.name}` : 'Root Category'}
                      </td>
                      <td className="px-4 py-3">{cat.sort_order}</td>
                      <td className="px-4 py-3 font-semibold text-[#171A17]">
                        {cat.products_count ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={cat.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(cat.id)}
                            aria-label={`Delete ${cat.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-red-700 hover:border-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? `Edit Category: ${editingCat.name}` : 'Create Category'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Category Name" htmlFor="cat-name" required>
            <TextInput
              id="cat-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Parent Category" htmlFor="cat-parent">
              <SelectInput
                id="cat-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
              >
                <option value="">None (Root Category)</option>
                {categories
                  .filter((c) => c.id !== editingCat?.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </SelectInput>
            </FormField>

            <FormField label="Display Order" htmlFor="cat-order">
              <TextInput
                id="cat-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
              />
            </FormField>

            <FormField label="Status" htmlFor="cat-status">
              <SelectInput
                id="cat-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </SelectInput>
            </FormField>
          </div>

          <FormField label="Description" htmlFor="cat-desc">
            <TextareaInput
              id="cat-desc"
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
              Save Category
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
