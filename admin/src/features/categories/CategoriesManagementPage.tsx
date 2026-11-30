import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, Layers } from 'lucide-react';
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
import { categoryApi } from '../../services/category-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { Category } from '../../types/admin';

export function CategoriesManagementPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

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
      setDeleteTarget(null);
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

  const columns: DataColumn<Category>[] = [
    {
      key: 'category',
      header: 'Category',
      render: (cat) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-[#E5E9E5] bg-[#F7F8F7]">
            {cat.image ? (
              <img src={cat.image} alt={cat.name} className="h-full w-full object-cover" />
            ) : (
              <Layers className="h-4 w-4 text-[#858B85]" />
            )}
          </div>
          <div>
            <p className="font-medium text-[#111111]">
              {cat.parent_id ? `↳ ${cat.name}` : cat.name}
            </p>
            <p className="font-mono text-[11px] text-[#858B85]">{cat.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'parent',
      header: 'Parent Category',
      render: (cat) => {
        const parent = categories.find((p) => p.id === cat.parent_id);
        return <span className="text-[#606760]">{parent ? parent.name : 'Root Category'}</span>;
      },
    },
    {
      key: 'order',
      header: 'Order',
      render: (cat) => <span className="tabular-nums text-[#606760]">{cat.sort_order}</span>,
    },
    {
      key: 'products',
      header: 'Products',
      render: (cat) => (
        <span className="tabular-nums font-medium text-[#111111]">{cat.products_count ?? 0}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (cat) => <StatusBadge status={cat.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (cat) => (
        <ActionMenu
          label={`Actions for ${cat.name}`}
          items={[
            {
              label: 'Edit Category',
              icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
              onClick: () => openEdit(cat),
            },
            {
              label: 'Delete Category',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              tone: 'danger',
              onClick: () => setDeleteTarget(cat),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        subtitle="Organize skincare and cosmetics taxonomy with parent-child relationships."
        actions={
          <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
            Create Category
          </Button>
        }
      />

      <DataTable
        data={categories}
        columns={columns}
        keyExtractor={(c) => c.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No categories configured"
        emptyDescription="Create your first product category."
        mobileCardRender={(cat) => {
          const parent = categories.find((p) => p.id === cat.parent_id);
          return (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-[#111111]">
                    {cat.parent_id ? `↳ ${cat.name}` : cat.name}
                  </p>
                  <p className="text-[11px] text-[#606760]">
                    {parent ? `Under ${parent.name}` : 'Root Category'} • Order {cat.sort_order}
                  </p>
                </div>
                <ActionMenu
                  items={[
                    {
                      label: 'Edit Category',
                      icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                      onClick: () => openEdit(cat),
                    },
                    {
                      label: 'Delete Category',
                      icon: <Trash2 className="h-3.5 w-3.5" />,
                      tone: 'danger',
                      onClick: () => setDeleteTarget(cat),
                    },
                  ]}
                />
              </div>
              <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
                <span className="tabular-nums text-[#606760]">
                  {cat.products_count ?? 0} product(s)
                </span>
                <StatusBadge status={cat.status} />
              </div>
            </div>
          );
        }}
      />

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

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Category"
        description={`Confirm deletion of category "${deleteTarget?.name ?? ''}".`}
        confirmLabel="Delete Category"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
