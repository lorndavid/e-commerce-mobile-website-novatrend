import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2 } from 'lucide-react';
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
import { supplierApi } from '../../services/supplier-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { cleanCatalogLabel } from '../../utils/catalog';
import type { Supplier } from '../../types/admin';

export function SuppliersManagementPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('South Korea');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-suppliers', search],
    queryFn: () => supplierApi.getSuppliers({ search: search || undefined }),
  });

  const suppliers = data?.suppliers ?? [];

  const openCreate = () => {
    setEditingSupplier(null);
    setName('');
    setCode(`SUP-${Date.now().toString().slice(-4)}`);
    setContactPerson('');
    setEmail('');
    setPhone('');
    setCountry('South Korea');
    setAddress('');
    setStatus('active');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingSupplier(s);
    setName(cleanCatalogLabel(s.name));
    setCode(s.code);
    setContactPerson(s.contact_person ?? '');
    setEmail(s.email ?? '');
    setPhone(s.phone ?? '');
    setCountry(s.country);
    setAddress(s.address ?? '');
    setStatus(s.status);
    setNotes(s.notes ?? '');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        contact_person: contactPerson.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        country: country.trim(),
        address: address.trim() || undefined,
        status,
        notes: notes.trim() || undefined,
      };
      if (editingSupplier) {
        return supplierApi.updateSupplier(editingSupplier.id, payload);
      }
      return supplierApi.createSupplier(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingSupplier ? 'Supplier updated' : 'Supplier created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Supplier save failed',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => supplierApi.deleteSupplier(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] });
      setDeleteTarget(null);
      pushToast({ type: 'info', title: 'Supplier deleted' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Cannot delete supplier',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const columns: DataColumn<Supplier>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (s) => <span className="font-mono font-medium text-[#164A36]">{s.code}</span>,
    },
    {
      key: 'name',
      header: 'Supplier Name',
      render: (s) => <span className="font-medium text-[#111111]">{cleanCatalogLabel(s.name)}</span>,
    },
    {
      key: 'country',
      header: 'Country',
      render: (s) => s.country,
    },
    {
      key: 'contact_person',
      header: 'Contact Person',
      render: (s) => <span className="text-[#606760]">{s.contact_person ?? '—'}</span>,
    },
    {
      key: 'contact',
      header: 'Email / Phone',
      render: (s) => (
        <span className="text-[#606760]">
          {s.email ?? '—'} {s.phone ? `• ${s.phone}` : ''}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <ActionMenu
          label={`Actions for ${s.name}`}
          items={[
            {
              label: 'Edit Supplier',
              icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
              onClick: () => openEdit(s),
            },
            {
              label: 'Delete Supplier',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              tone: 'danger',
              onClick: () => setDeleteTarget(s),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        subtitle="Manage authorized beauty distributors and suppliers for purchase receipts."
        actions={
          <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
            Add Supplier
          </Button>
        }
      />

      <div className="border border-[#E5E9E5] bg-white p-4">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search supplier name or code..."
          aria-label="Search suppliers"
          className="max-w-sm"
        />
      </div>

      <DataTable
        data={suppliers}
        columns={columns}
        keyExtractor={(s) => s.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No suppliers found"
        emptyDescription="Add an international beauty supplier."
        mobileCardRender={(s) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono font-medium text-[#164A36]">{s.code}</p>
                <p className="font-medium text-[#111111]">{s.name}</p>
                <p className="text-[11px] text-[#606760]">{s.country}</p>
              </div>
              <ActionMenu
                items={[
                  {
                    label: 'Edit Supplier',
                    icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                    onClick: () => openEdit(s),
                  },
                  {
                    label: 'Delete Supplier',
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    tone: 'danger',
                    onClick: () => setDeleteTarget(s),
                  },
                ]}
              />
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="text-[11px] text-[#606760]">{s.email ?? s.phone ?? '—'}</span>
              <StatusBadge status={s.status} />
            </div>
          </div>
        )}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSupplier ? `Edit Supplier: ${editingSupplier.name}` : 'Create Supplier'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Supplier Name" htmlFor="sup-name" required>
              <TextInput
                id="sup-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
            <FormField label="Supplier Code" htmlFor="sup-code" required>
              <TextInput
                id="sup-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Country" htmlFor="sup-country" required>
              <TextInput
                id="sup-country"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </FormField>
            <FormField label="Contact Person" htmlFor="sup-contact">
              <TextInput
                id="sup-contact"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
              />
            </FormField>
            <FormField label="Status" htmlFor="sup-status">
              <SelectInput
                id="sup-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </SelectInput>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Email" htmlFor="sup-email">
              <TextInput
                id="sup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Phone" htmlFor="sup-phone">
              <TextInput
                id="sup-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Address / Notes" htmlFor="sup-notes">
            <TextareaInput
              id="sup-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              Save Supplier
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Supplier"
        description={`Confirm deletion of supplier "${deleteTarget?.name ?? ''}".`}
        confirmLabel="Delete Supplier"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
