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

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percentage'>('percentage');
  const [discountValue, setDiscountValue] = useState('10.00');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('15.00');
  const [minOrderAmount, setMinOrderAmount] = useState('20.00');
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
      pushToast({ type: 'info', title: 'Coupon deleted' });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotions & Discount Coupons"
        subtitle="Configure server-validated fixed and percentage coupons with minimum order thresholds and usage caps."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Plus className="h-4 w-4" />
            <span>Create Coupon</span>
          </button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : coupons.length === 0 ? (
        <EmptyState
          title="No promotional coupons created"
          description="Create a discount coupon for customer checkout."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Coupon Code</th>
                  <th className="px-4 py-3">Campaign Name</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Min Order</th>
                  <th className="px-4 py-3">Usage / Limits</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-bold text-[#164A36]">
                      {c.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">{c.name}</td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {c.discount_type === 'percentage'
                        ? `${c.discount_value}%${
                            c.max_discount_amount ? ` (Max $${c.max_discount_amount})` : ''
                          }`
                        : formatMoney(c.discount_value)}
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatMoney(c.min_order_amount)}
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      <strong>{c.used_count}</strong> / {c.usage_limit ?? '∞'} (
                      {c.per_customer_limit ?? 1} per customer)
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatPhnomPenhDate(c.ends_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.is_active ? 'active' : 'inactive'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label={`Edit ${c.code}`}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(c.id)}
                          aria-label={`Delete ${c.code}`}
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
        title={editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create Promotional Coupon'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Minimum Order Subtotal ($)" htmlFor="cp-min">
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

          <FormField label="Description" htmlFor="cp-desc">
            <TextareaInput
              id="cp-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#171A17]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#164A36]"
            />
            <span>Active & Redeemable at Checkout</span>
          </label>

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
              Save Coupon
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
