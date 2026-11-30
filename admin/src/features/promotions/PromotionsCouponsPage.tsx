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
import { promotionApi } from '../../services/promotion-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDate } from '../../utils/date';
import type { Coupon } from '../../types/admin';

export function PromotionsCouponsPage() {
  const { formatMoney } = useAdminCurrency();
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percentage'>('percentage');
  const [discountValue, setDiscountValue] = useState('10.00');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('15.00');
  const [minOrderAmount, setMinOrderAmount] = useState('20.00');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [usageLimit, setUsageLimit] = useState('500');
  const [perCustomerLimit, setPerCustomerLimit] = useState('1');
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => promotionApi.getCoupons(),
  });

  const coupons = data?.coupons ?? [];

  const openCreate = () => {
    setEditingCoupon(null);
    setCode('');
    setName('');
    setDescription('');
    setDiscountType('percentage');
    setDiscountValue('10.00');
    setMaxDiscountAmount('15.00');
    setMinOrderAmount('20.00');
    setStartsAt('');
    setEndsAt('');
    setUsageLimit('200');
    setPerCustomerLimit('1');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditingCoupon(c);
    setCode(c.code);
    setName(c.name);
    setDescription(c.description ?? '');
    setDiscountType(c.discount_type);
    setDiscountValue(c.discount_value);
    setMaxDiscountAmount(c.max_discount_amount ?? '');
    setMinOrderAmount(c.min_order_amount);
    setStartsAt(c.starts_at ? c.starts_at.slice(0, 10) : '');
    setEndsAt(c.ends_at ? c.ends_at.slice(0, 10) : '');
    setUsageLimit(c.usage_limit ? String(c.usage_limit) : '');
    setPerCustomerLimit(c.per_customer_limit ? String(c.per_customer_limit) : '1');
    setIsActive(c.is_active);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        discount_type: discountType,
        discount_value: discountValue,
        max_discount_amount: maxDiscountAmount.trim() ? maxDiscountAmount.trim() : null,
        min_order_amount: minOrderAmount || '0.00',
        starts_at: startsAt.trim() ? startsAt.trim() : null,
        ends_at: endsAt.trim() ? endsAt.trim() : null,
        usage_limit: usageLimit.trim() ? Number(usageLimit) : null,
        per_customer_limit: perCustomerLimit.trim() ? Number(perCustomerLimit) : 1,
        is_active: isActive,
      };
      if (editingCoupon) {
        return promotionApi.updateCoupon(editingCoupon.id, payload);
      }
      return promotionApi.createCoupon(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingCoupon ? 'Coupon updated' : 'Coupon created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Coupon save failed',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => promotionApi.deleteCoupon(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
      setDeleteTarget(null);
      pushToast({ type: 'info', title: 'Coupon deleted' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Cannot delete coupon',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const columns: DataColumn<Coupon>[] = [
    {
      key: 'code',
      header: 'Coupon Code',
      render: (c) => <span className="font-mono font-semibold text-[#164A36]">{c.code}</span>,
    },
    {
      key: 'name',
      header: 'Campaign',
      render: (c) => <span className="font-medium text-[#111111]">{c.name}</span>,
    },
    {
      key: 'discount',
      header: 'Discount',
      render: (c) => (
        <span className="tabular-nums font-medium text-[#111111]">
          {c.discount_type === 'percentage'
            ? `${c.discount_value}%${
                c.max_discount_amount ? ` (Cap $${c.max_discount_amount})` : ''
              }`
            : formatMoney(c.discount_value)}
        </span>
      ),
    },
    {
      key: 'min_order',
      header: 'Min Order',
      render: (c) => (
        <span className="tabular-nums text-[#606760]">{formatMoney(c.min_order_amount)}</span>
      ),
    },
    {
      key: 'usage',
      header: 'Usage / Limits',
      render: (c) => (
        <span className="tabular-nums text-[#606760]">
          <strong className="font-medium text-[#111111]">{c.used_count}</strong> /{' '}
          {c.usage_limit ?? '∞'} ({c.per_customer_limit ?? 1}/cust)
        </span>
      ),
    },
    {
      key: 'validity',
      header: 'Valid Until',
      render: (c) => (
        <span className="text-[#606760]">
          {c.ends_at ? formatPhnomPenhDate(c.ends_at) : 'No expiry'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusBadge status={c.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <ActionMenu
          label={`Actions for ${c.code}`}
          items={[
            {
              label: 'Edit Coupon',
              icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
              onClick: () => openEdit(c),
            },
            {
              label: 'Delete Coupon',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              tone: 'danger',
              onClick: () => setDeleteTarget(c),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotions & Coupons"
        subtitle="Configure server-validated fixed and percentage coupons with minimum order thresholds and usage caps."
        actions={
          <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
            Create Coupon
          </Button>
        }
      />

      <DataTable
        data={coupons}
        columns={columns}
        keyExtractor={(c) => c.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No promotional coupons created"
        emptyDescription="Create a discount coupon for customer checkout."
        mobileCardRender={(c) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono font-semibold text-[#164A36]">{c.code}</p>
                <p className="font-medium text-[#111111]">{c.name}</p>
              </div>
              <ActionMenu
                items={[
                  {
                    label: 'Edit Coupon',
                    icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                    onClick: () => openEdit(c),
                  },
                  {
                    label: 'Delete Coupon',
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    tone: 'danger',
                    onClick: () => setDeleteTarget(c),
                  },
                ]}
              />
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="tabular-nums text-[#606760]">
                {c.used_count} / {c.usage_limit ?? '∞'} uses
              </span>
              <StatusBadge status={c.is_active ? 'active' : 'inactive'} />
            </div>
          </div>
        )}
      />

      {/* Grouped Coupon Modal: Basic Info, Discount, Validity, Usage Limits, Status */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create Promotional Coupon'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Basic Information */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
              1. Basic Information
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Coupon Code" htmlFor="cp-code" required>
                <TextInput
                  id="cp-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="WELCOME10"
                  className="font-mono uppercase"
                />
              </FormField>
              <FormField label="Campaign Name" htmlFor="cp-name" required>
                <TextInput
                  id="cp-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Welcome 10% Off"
                />
              </FormField>
            </div>
            <FormField label="Description" htmlFor="cp-desc">
              <TextareaInput
                id="cp-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>
          </div>

          {/* 2. Discount Configuration */}
          <div className="space-y-3 border-t border-[#E5E9E5] pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
              2. Discount Configuration
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Discount Type" htmlFor="cp-type" required>
                <SelectInput
                  id="cp-type"
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as 'fixed' | 'percentage')
                  }
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount ($ USD)</option>
                </SelectInput>
              </FormField>
              <FormField label="Discount Value" htmlFor="cp-val" required>
                <TextInput
                  id="cp-val"
                  type="number"
                  step="0.01"
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </FormField>
              <FormField label="Max Discount Cap ($)" htmlFor="cp-max">
                <TextInput
                  id="cp-max"
                  type="number"
                  step="0.01"
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          {/* 3. Validity */}
          <div className="space-y-3 border-t border-[#E5E9E5] pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
              3. Validity Window
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Start Date (Optional)" htmlFor="cp-start">
                <TextInput
                  id="cp-start"
                  type="date"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </FormField>
              <FormField label="End Date (Optional)" htmlFor="cp-end">
                <TextInput
                  id="cp-end"
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          {/* 4. Usage Limits */}
          <div className="space-y-3 border-t border-[#E5E9E5] pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
              4. Usage Limits
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Min Order Subtotal ($)" htmlFor="cp-min">
                <TextInput
                  id="cp-min"
                  type="number"
                  step="0.01"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                />
              </FormField>
              <FormField label="Global Usage Limit" htmlFor="cp-limit">
                <TextInput
                  id="cp-limit"
                  type="number"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                />
              </FormField>
              <FormField label="Per-Customer Limit" htmlFor="cp-cust">
                <TextInput
                  id="cp-cust"
                  type="number"
                  value={perCustomerLimit}
                  onChange={(e) => setPerCustomerLimit(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          {/* 5. Status */}
          <div className="border-t border-[#E5E9E5] pt-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111111]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#164A36]"
              />
              <span>Active & Redeemable at Checkout</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              Save Coupon
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Coupon"
        description={`Confirm deletion of coupon "${deleteTarget?.code ?? ''}".`}
        confirmLabel="Delete Coupon"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
