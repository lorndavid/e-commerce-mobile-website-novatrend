import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserCog, Shield, Trash2 } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/forms/FormControls';
import { staffApi } from '../../services/staff-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { StaffUser } from '../../types/admin';

const ROLE_DEFINITIONS = [
  {
    slug: 'super-admin',
    name: 'Super Admin',
    scope: 'Full administrative access across all modules, settings, and staff.',
  },
  {
    slug: 'manager',
    name: 'Manager',
    scope: 'Products, categories, brands, inventory, orders, payments, customers, coupons, reports.',
  },
  {
    slug: 'order-staff',
    name: 'Order Staff',
    scope: 'Orders, payment verification review, shipments, customer view.',
  },
  {
    slug: 'inventory-staff',
    name: 'Inventory Staff',
    scope: 'Suppliers, purchase receipts, inventory batches, stock adjustments.',
  },
];

export function StaffRolesPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [roleSlug, setRoleSlug] = useState('order-staff');
  const [status, setStatus] = useState<'active' | 'inactive' | 'suspended'>('active');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-staff-list'],
    queryFn: () => staffApi.getStaffList(),
  });

  const staffList = data?.staff ?? [];

  const openCreate = () => {
    setEditingStaff(null);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setRoleSlug('order-staff');
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (staff: StaffUser) => {
    setEditingStaff(staff);
    setName(staff.name);
    setEmail(staff.email ?? '');
    setPhone(staff.phone ?? '');
    setPassword('');
    setRoleSlug(staff.roles?.[0] ?? 'order-staff');
    setStatus(staff.status);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingStaff) {
        return staffApi.updateStaff(editingStaff.id, {
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          password: password.trim() || undefined,
          status,
          roles: [roleSlug],
        });
      }
      return staffApi.createStaff({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        password,
        user_type: 'staff',
        status,
        roles: [roleSlug],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-staff-list'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingStaff ? 'Staff role & profile updated' : 'Staff account created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Staff operation failed',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => staffApi.deleteStaff(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-staff-list'] });
      setDeleteTarget(null);
      pushToast({ type: 'info', title: 'Staff account removed' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to remove staff account',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const columns: DataColumn<StaffUser>[] = [
    {
      key: 'name',
      header: 'Staff Member',
      render: (s) => <span className="font-medium text-[#111111]">{s.name}</span>,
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
      key: 'role',
      header: 'Assigned Role',
      render: (s) => (
        <span className="border border-[#164A36]/20 bg-[#F1F6F3] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase text-[#164A36]">
          {s.roles?.join(', ') || 'staff'}
        </span>
      ),
    },
    {
      key: 'permissions',
      header: 'Permissions',
      render: (s) => (
        <span className="tabular-nums text-[#606760]">
          {s.permissions?.length ?? 0} permissions
        </span>
      ),
    },
    {
      key: 'last_login',
      header: 'Last Login (ICT)',
      render: (s) => (
        <span className="text-[#606760]">{formatPhnomPenhDateTime(s.last_login_at)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (s) => {
        const isSuperAdmin = s.roles?.includes('super-admin');
        return (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<UserCog className="h-3.5 w-3.5 text-[#164A36]" />}
              onClick={() => openEdit(s)}
            >
              Manage Role
            </Button>
            {!isSuperAdmin && (
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Delete ${s.name}`}
                onClick={() => setDeleteTarget(s)}
              >
                <Trash2 className="h-3.5 w-3.5 text-red-700" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Roles"
        subtitle="Manage NovaTrend staff accounts, assign operational roles, and inspect permission boundaries."
        actions={
          <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
            Add Staff Member
          </Button>
        }
      />

      {/* Role Matrix */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ROLE_DEFINITIONS.map((r) => (
          <div key={r.slug} className="border border-[#E5E9E5] bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-medium uppercase tracking-[0.06em] text-[#164A36]">
              <Shield className="h-4 w-4" />
              <span>{r.name}</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#606760]">{r.scope}</p>
          </div>
        ))}
      </div>

      <DataTable
        data={staffList}
        columns={columns}
        keyExtractor={(s) => s.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No staff members found"
        emptyDescription="Create a staff account."
        mobileCardRender={(s) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-[#111111]">{s.name}</p>
                <p className="text-[11px] text-[#606760]">{s.email ?? s.phone ?? '—'}</p>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => openEdit(s)}>
                  Manage Role
                </Button>
                {!s.roles?.includes('super-admin') && (
                  <Button size="sm" variant="secondary" onClick={() => setDeleteTarget(s)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-700" />
                  </Button>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="font-mono text-[11px] uppercase text-[#164A36]">
                {s.roles?.join(', ') || 'staff'}
              </span>
              <StatusBadge status={s.status} />
            </div>
          </div>
        )}
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaff ? `Edit Staff: ${editingStaff.name}` : 'Create Staff Account'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Full Name" htmlFor="stf-name" required>
            <TextInput
              id="stf-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Email Address" htmlFor="stf-email" required>
              <TextInput
                id="stf-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Phone Number" htmlFor="stf-phone">
              <TextInput
                id="stf-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormField>
          </div>

          <FormField
            label={
              editingStaff
                ? 'Reset Password (Optional, min 8 chars)'
                : 'Initial Password (Min 8 chars)'
            }
            htmlFor="stf-pass"
            required={!editingStaff}
          >
            <TextInput
              id="stf-pass"
              type="password"
              required={!editingStaff}
              placeholder={editingStaff ? 'Leave blank to keep existing password' : ''}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Staff Role" htmlFor="stf-role" required>
              <SelectInput
                id="stf-role"
                value={roleSlug}
                onChange={(e) => setRoleSlug(e.target.value)}
              >
                {ROLE_DEFINITIONS.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Account Status" htmlFor="stf-status">
              <SelectInput
                id="stf-status"
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as 'active' | 'inactive' | 'suspended'
                  )
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </SelectInput>
            </FormField>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              Save Staff Account
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Remove Staff Account"
        description={`Confirm removal of staff member "${deleteTarget?.name ?? ''}"? Their active console tokens will be revoked immediately.`}
        confirmLabel="Remove Staff"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
