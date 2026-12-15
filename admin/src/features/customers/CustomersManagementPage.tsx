import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, Edit3, Trash2 } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Drawer, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import { FormField, SelectInput, TextInput } from '../../components/forms/FormControls';
import { TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { customerApi, type CustomerMutationPayload } from '../../services/customer-api';
import { orderApi } from '../../services/order-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { StaffUser } from '../../types/admin';

export function CustomersManagementPage() {
  const { formatMoney } = useAdminCurrency();
  const { hasPermission, hasAnyPermission } = usePermissions();
  const canManage = hasPermission('customers.manage');
  const canViewOrders = hasAnyPermission(['orders.view', 'orders.manage']);
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  // Create / Edit / Delete modal states
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<StaffUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [custStatus, setCustStatus] = useState<'active' | 'inactive' | 'suspended'>('active');
  const [custLang, setCustLang] = useState<'en' | 'km'>('en');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-customers', { search, statusFilter, page }],
    queryFn: () =>
      customerApi.getCustomers({
        search: search || undefined,
        status: statusFilter || undefined,
        page,
      }),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['admin-customer-detail', selectedCustomerId],
    queryFn: () => customerApi.getCustomerDetail(selectedCustomerId!),
    enabled: selectedCustomerId !== null,
  });

  const customerSearchTerm =
    detailData?.customer?.email ?? detailData?.customer?.phone ?? detailData?.customer?.name ?? '';

  const { data: customerOrdersData } = useQuery({
    queryKey: ['admin-customer-orders', detailData?.customer?.id, customerSearchTerm],
    queryFn: () => orderApi.getOrders({ search: customerSearchTerm }),
    enabled: Boolean(canViewOrders && detailData?.customer && customerSearchTerm),
  });

  const openCreateModal = () => {
    setEditingCustomer(null);
    setCustName('');
    setCustEmail('');
    setCustPhone('');
    setCustPassword('');
    setCustStatus('active');
    setCustLang('en');
    setFormModalOpen(true);
  };

  const openEditModal = (c: StaffUser) => {
    setEditingCustomer(c);
    setCustName(c.name);
    setCustEmail(c.email ?? '');
    setCustPhone(c.phone ?? '');
    setCustPassword('');
    setCustStatus(c.status);
    setCustLang(c.preferred_language ?? 'en');
    setFormModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: CustomerMutationPayload = {
        name: custName.trim(),
        email: custEmail.trim() || undefined,
        phone: custPhone.trim() || undefined,
        status: custStatus,
        preferred_language: custLang,
      };
      if (custPassword.trim()) {
        payload.password = custPassword;
      }
      if (editingCustomer) {
        return customerApi.updateCustomer(editingCustomer.id, payload);
      }
      return customerApi.createCustomer(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-customer-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setFormModalOpen(false);
      pushToast({
        type: 'success',
        title: editingCustomer ? 'Customer updated' : 'Customer created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save customer',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => customerApi.deleteCustomer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      if (selectedCustomerId === deleteTarget?.id) {
        setSelectedCustomerId(null);
      }
      setDeleteTarget(null);
      pushToast({ type: 'info', title: 'Customer account removed' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Delete failed',
        description: extractApiError(err),
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: number;
      status: 'active' | 'inactive' | 'suspended';
    }) => customerApi.updateCustomerStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      queryClient.invalidateQueries({
        queryKey: ['admin-customer-detail', selectedCustomerId],
      });
      pushToast({ type: 'success', title: 'Customer account status updated' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: extractApiError(err),
      });
    },
  });

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const customers = data?.customers ?? [];
  const matchingOrders = (customerOrdersData?.orders ?? []).filter(
    (o) => o.user_id === detailData?.customer?.id
  );
  const totalSpent = matchingOrders.reduce(
    (sum, o) => sum + Number(o.financials.grand_total || 0),
    0
  );

  const columns: DataColumn<StaffUser>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (c) => <span className="font-medium text-[#111111]">{c.name}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (c) => <span className="text-[#606760]">{c.email ?? '—'}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (c) => <span className="text-[#606760]">{c.phone ?? '—'}</span>,
    },
    {
      key: 'preferences',
      header: 'Preferences',
      render: (c) => (
        <span className="uppercase text-[#606760]">
          {c.preferred_language} / {c.preferred_currency}
        </span>
      ),
    },
    {
      key: 'last_login',
      header: 'Last Login (ICT)',
      render: (c) => (
        <span className="text-[#606760]">{formatPhnomPenhDateTime(c.last_login_at)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusBadge status={c.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Eye className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={() => setSelectedCustomerId(c.id)}
          >
            Inspect
          </Button>
          {canManage && (
            <>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Edit3 className="h-3.5 w-3.5 text-[#164A36]" />}
                onClick={() => openEditModal(c)}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Delete ${c.name}`}
                leftIcon={<Trash2 className="h-3.5 w-3.5 text-red-700" />}
                onClick={() => setDeleteTarget(c)}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Manage registered customers across Web & Mobile, saved Cambodia delivery addresses, and order history."
        actions={
          canManage && (
            <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
              Add Customer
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
          placeholder="Search customer name, email, or phone..."
          aria-label="Search customers"
        />
        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by customer status"
        >
          <option value="">All Customer Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </SelectInput>
      </div>

      <DataTable
        data={customers}
        columns={columns}
        keyExtractor={(c) => c.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No customers found"
        emptyDescription="No registered retail customers match your current filter."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(c) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-[#111111]">{c.name}</p>
                <p className="text-[11px] text-[#606760]">{c.email ?? c.phone ?? '—'}</p>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setSelectedCustomerId(c.id)}>
                  Inspect
                </Button>
                {canManage && (
                  <Button size="sm" variant="secondary" onClick={() => openEditModal(c)}>
                    Edit
                  </Button>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="uppercase text-[11px] text-[#858B85]">
                {c.preferred_language} / {c.preferred_currency}
              </span>
              <StatusBadge status={c.status} />
            </div>
          </div>
        )}
      />

      <Drawer
        isOpen={selectedCustomerId !== null}
        onClose={() => setSelectedCustomerId(null)}
        title={
          detailData?.customer
            ? `Customer: ${detailData.customer.name}`
            : 'Customer Profile'
        }
        subtitle="Profile, contact, authorized addresses, and purchase summary"
      >
        {detailLoading || !detailData ? (
          <TableSkeleton rows={4} />
        ) : (
          <div className="space-y-6 text-xs">
            <div className="border border-[#E5E9E5] bg-[#F7F8F7] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Profile & Contact
                </h3>
                <StatusBadge status={detailData.customer.status} />
              </div>
              <p className="mt-2 font-medium text-[#111111]">{detailData.customer.name}</p>
              <p className="mt-0.5 text-[#606760]">
                Email: {detailData.customer.email ?? '—'} • Phone:{' '}
                {detailData.customer.phone ?? '—'}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#E5E9E5] pt-3">
                <div>
                  <span className="text-[11px] text-[#606760]">Total Orders</span>
                  <p className="tabular-nums font-semibold text-[#164A36]">
                    {detailData.orders_count}
                  </p>
                </div>
                {canViewOrders && (
                  <div>
                    <span className="text-[11px] text-[#606760]">Recent Order Sum</span>
                    <p className="tabular-nums font-semibold text-[#111111]">
                      {formatMoney(totalSpent.toFixed(2))}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {canManage && (
              <div className="border border-[#E5E9E5] bg-white p-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Account Status Control
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['active', 'inactive', 'suspended'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={detailData.customer.status === st || statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: detailData.customer.id,
                          status: st,
                        })
                      }
                      className={`border px-3 py-1.5 font-medium uppercase transition-colors ${
                        detailData.customer.status === st
                          ? 'border-[#164A36] bg-[#164A36] text-white'
                          : 'border-[#E5E9E5] bg-white text-[#111111] hover:border-[#164A36]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                Delivery Addresses ({detailData.addresses.length})
              </h3>
              {detailData.addresses.length === 0 ? (
                <p className="text-[#606760]">No saved delivery addresses.</p>
              ) : (
                <div className="space-y-2.5">
                  {detailData.addresses.map((addr, i) => (
                    <div key={i} className="border border-[#E5E9E5] bg-[#F7F8F7] p-3.5">
                      <p className="font-medium text-[#111111]">
                        {String(addr.label ?? 'Address')} —{' '}
                        {String(addr.recipient_name ?? '')} (
                        {String(addr.recipient_phone ?? '')})
                      </p>
                      <p className="mt-0.5 text-[#606760]">
                        {String(addr.address_line_1 ?? '')},{' '}
                        {String(addr.city_province ?? '')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {canViewOrders && (
              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Order History ({matchingOrders.length})
                </h3>
                {matchingOrders.length === 0 ? (
                  <p className="text-[#606760]">No orders matched in current listing.</p>
                ) : (
                  <div className="divide-y divide-[#E5E9E5] border border-[#E5E9E5]">
                    {matchingOrders.map((ord) => (
                      <div key={ord.id} className="flex items-center justify-between p-3">
                        <div>
                          <Link
                            to={`/admin/orders?search=${encodeURIComponent(ord.order_number)}`}
                            className="font-mono font-medium text-[#164A36] hover:underline"
                          >
                            {ord.order_number}
                          </Link>
                          <p className="text-[11px] text-[#606760]">
                            {formatPhnomPenhDateTime(ord.placed_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-medium text-[#111111]">
                            {formatMoney(ord.financials.grand_total)}
                          </span>
                          <StatusBadge status={ord.order_status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Create / Edit Customer Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingCustomer ? `Edit Customer: ${editingCustomer.name}` : 'Create Customer Account'}
        subtitle="Customer accounts sync immediately across Web Storefront and Mobile App."
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <FormField label="Full Name" htmlFor="cust-name" required>
            <TextInput
              id="cust-name"
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Email" htmlFor="cust-email">
              <TextInput
                id="cust-email"
                type="email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Phone" htmlFor="cust-phone">
              <TextInput
                id="cust-phone"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="+855..."
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              label={editingCustomer ? 'Reset Password (optional)' : 'Password'}
              htmlFor="cust-pass"
              required={!editingCustomer}
            >
              <TextInput
                id="cust-pass"
                type="password"
                required={!editingCustomer}
                value={custPassword}
                onChange={(e) => setCustPassword(e.target.value)}
              />
            </FormField>
            <FormField label="Status" htmlFor="cust-status">
              <SelectInput
                id="cust-status"
                value={custStatus}
                onChange={(e) =>
                  setCustStatus(e.target.value as 'active' | 'inactive' | 'suspended')
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </SelectInput>
            </FormField>
            <FormField label="Language" htmlFor="cust-lang">
              <SelectInput
                id="cust-lang"
                value={custLang}
                onChange={(e) => setCustLang(e.target.value as 'en' | 'km')}
              >
                <option value="en">English (EN)</option>
                <option value="km">Khmer (ខ្មែរ)</option>
              </SelectInput>
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Customer Account"
        description={`Remove customer account "${deleteTarget?.name ?? ''}"? Past orders remain preserved for accounting.`}
        confirmLabel="Delete Customer"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
