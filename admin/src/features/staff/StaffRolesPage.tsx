import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserCog, Shield } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Overlays';
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/forms/FormControls';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Accounts & Role-Based Access Control"
        subtitle="Manage NovaTrend staff accounts, assign operational roles, and inspect permission boundaries."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Staff Member</span>
          </button>
        }
      />

      {/* Role Matrix Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ROLE_DEFINITIONS.map((r) => (
          <div key={r.slug} className="border border-[#E5E8E3] bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold uppercase text-[#164A36]">
              <Shield className="h-4 w-4" />
              <span>{r.name}</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#666E67]">{r.scope}</p>
          </div>
        ))}
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : staffList.length === 0 ? (
        <EmptyState title="No staff members found" description="Create a staff account." />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Staff Name</th>
                  <th className="px-4 py-3">Email / Phone</th>
                  <th className="px-4 py-3">Assigned Role</th>
                  <th className="px-4 py-3">Permissions Count</th>
                  <th className="px-4 py-3">Last Login (ICT)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {staffList.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-semibold text-[#171A17]">{s.name}</td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {s.email ?? '—'} {s.phone ? `• ${s.phone}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span className="bg-[#F0F2EE] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase text-[#164A36]">
                        {s.roles?.join(', ') || 'staff'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {s.permissions?.length ?? 0} permissions
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatPhnomPenhDateTime(s.last_login_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="inline-flex items-center gap-1 border border-[#E5E8E3] bg-white px-3 py-1.5 font-semibold text-[#171A17] hover:border-[#164A36]"
                      >
                        <UserCog className="h-3.5 w-3.5 text-[#164A36]" />
                        <span>Manage Role</span>
                      </button>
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

          {!editingStaff && (
            <FormField label="Initial Password (Min 8 chars)" htmlFor="stf-pass" required>
              <TextInput
                id="stf-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>
          )}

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
              Save Staff Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
