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
import { supplierApi } from '../../services/supplier-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { Supplier } from '../../types/admin';

export function SuppliersManagementPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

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
    setName(s.name);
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="International Beauty Suppliers"
        subtitle="Manage authorized beauty distributors and suppliers for purchase receipts."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Supplier</span>
          </button>
        }
      />

      <div className="border border-[#E5E8E3] bg-white p-4">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search supplier name or code..."
          className="max-w-sm"
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : suppliers.length === 0 ? (
        <EmptyState title="No suppliers found" description="Add an international beauty supplier." />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Supplier Name</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Contact Person</th>
                  <th className="px-4 py-3">Email / Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                      {s.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">{s.name}</td>
                    <td className="px-4 py-3 text-[#171A17]">{s.country}</td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {s.contact_person ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {s.email ?? '—'} {s.phone ? `• ${s.phone}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label={`Edit ${s.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(s.id)}
                          aria-label={`Delete ${s.name}`}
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
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
