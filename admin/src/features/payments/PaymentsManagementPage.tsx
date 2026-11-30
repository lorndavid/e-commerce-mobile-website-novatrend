import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, FileCheck, Eye } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Overlays';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { Pagination } from '../../components/tables/Pagination';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { paymentApi } from '../../services/payment-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { AdminPaymentRecord } from '../../types/admin';

export function PaymentsManagementPage() {
  const { formatMoney } = useAdminCurrency();
  const { hasPermission } = usePermissions();
  const canVerify = hasPermission('payments.verify');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [page, setPage] = useState(1);

  const [selectedPayment, setSelectedPayment] = useState<AdminPaymentRecord | null>(null);
  const [decision, setDecision] = useState<'paid' | 'failed' | 'refunded'>('paid');
  const [providerReference, setProviderReference] = useState('');
  const [notes, setNotes] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', { statusFilter, methodFilter, page }],
    queryFn: () =>
      paymentApi.getPayments({
        status: statusFilter || undefined,
        payment_method: methodFilter || undefined,
        page,
      }),
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPayment) return;
      if (decision === 'failed' && !notes.trim()) {
        throw new Error('A rejection reason is required when marking a payment as failed.');
      }
      if (
        decision === 'paid' &&
        ['aba_payway', 'bakong_khqr'].includes(selectedPayment.payment_method) &&
        !providerReference.trim() &&
        !selectedPayment.provider_reference
      ) {
        throw new Error(
          'Online gateway payments require a verified provider transaction reference ID.'
        );
      }
      return paymentApi.verifyPayment(selectedPayment.id, {
        status: decision,
        provider_reference: providerReference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      setSelectedPayment(null);
      pushToast({
        type: 'success',
        title: `Payment verification recorded as ${decision.toUpperCase()}`,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Verification rejected',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    verifyMutation.mutate();
  };

  const payments = data?.payments ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Verification & Transaction Audit"
        subtitle="Verify manual bank transfers, confirm COD cash collection, and inspect HMAC-signed ABA PayWay & Bakong KHQR transactions."
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E8E3] bg-white p-4 sm:grid-cols-3">
        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by payment status"
        >
          <option value="">All Payment Statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="pending">Pending Verification</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed / Rejected</option>
          <option value="refunded">Refunded</option>
        </SelectInput>

        <SelectInput
          value={methodFilter}
          onChange={(e) => {
            setMethodFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by payment method"
        >
          <option value="">All Payment Methods</option>
          <option value="aba_payway">ABA PayWay</option>
          <option value="bakong_khqr">Bakong KHQR</option>
          <option value="bank_transfer">Manual Bank Transfer</option>
          <option value="cod">Cash on Delivery (COD)</option>
        </SelectInput>

        <div className="flex items-center gap-2 text-xs text-[#666E67]">
          <ShieldCheck className="h-4 w-4 text-[#164A36]" />
          <span>Every manual verification is logged in the audit trail.</span>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : payments.length === 0 ? (
        <EmptyState
          title="No payment records found"
          description="Try clearing your payment method or status filters."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method / Provider</th>
                  <th className="px-4 py-3">Expected Amount</th>
                  <th className="px-4 py-3">Provider Reference</th>
                  <th className="px-4 py-3">Private Proof</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                      {p.order?.order_number ?? `Order #${p.order_id}`}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#171A17]">
                      {p.order?.customer_name ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold uppercase text-[#171A17]">
                        {p.payment_method.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {formatMoney(p.amount)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#666E67]">
                      {p.provider_reference ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      {p.proof_file_path || p.has_proof_uploaded ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#164A36]">
                          <FileCheck className="h-3.5 w-3.5" />
                          <span>Private Proof Attached</span>
                        </span>
                      ) : (
                        <span className="text-[#929892]">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPayment(p);
                          setDecision('paid');
                          setProviderReference(p.provider_reference ?? '');
                          setNotes(p.notes ?? '');
                        }}
                        className="inline-flex items-center gap-1 border border-[#E5E8E3] bg-white px-3 py-1.5 font-semibold text-[#171A17] hover:border-[#164A36]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#164A36]" />
                        <span>{canVerify ? 'Review & Verify' : 'Inspect'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={data?.meta?.current_page ?? 1}
            lastPage={data?.meta?.last_page ?? 1}
            total={data?.meta?.total}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Payment Verification Modal */}
      <Modal
        isOpen={selectedPayment !== null}
        onClose={() => setSelectedPayment(null)}
        title={
          selectedPayment
            ? `Review Payment #${selectedPayment.id} (${
                selectedPayment.order?.order_number ?? ''
              })`
            : 'Payment Review'
        }
      >
        {selectedPayment && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 border border-[#E5E8E3] bg-[#F7F8F6] p-4">
              <div>
                <span className="text-[#666E67]">Order Reference</span>
                <p className="font-mono font-bold text-[#171A17]">
                  {selectedPayment.order?.order_number}
                </p>
              </div>
              <div>
                <span className="text-[#666E67]">Expected Amount</span>
                <p className="font-bold text-[#164A36]">
                  ${selectedPayment.amount} ({selectedPayment.currency})
                </p>
              </div>
              <div>
                <span className="text-[#666E67]">Payment Method</span>
                <p className="font-semibold uppercase text-[#171A17]">
                  {selectedPayment.payment_method}
                </p>
              </div>
              <div>
                <span className="text-[#666E67]">Private Proof Document</span>
                <p className="font-mono text-[#171A17]">
                  {selectedPayment.proof_file_path ?? 'No file uploaded'}
                </p>
              </div>
            </div>

            {/* Transaction Ledger */}
            {selectedPayment.transactions && selectedPayment.transactions.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold uppercase tracking-wider text-[#171A17]">
                  Payment Transaction Attempts & Webhooks
                </h3>
                <div className="divide-y divide-[#E5E8E3] border border-[#E5E8E3]">
                  {selectedPayment.transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-2.5">
                      <div>
                        <p className="font-semibold uppercase text-[#171A17]">
                          {tx.transaction_type} • {tx.status}
                        </p>
                        <p className="font-mono text-[11px] text-[#666E67]">
                          Ref: {tx.provider_transaction_id ?? '—'} •{' '}
                          {formatPhnomPenhDateTime(tx.created_at)}
                        </p>
                      </div>
                      <span className="font-semibold">${tx.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {canVerify && (
              <form
                onSubmit={handleSubmit}
                className="space-y-4 border-t border-[#E5E8E3] pt-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Verification Decision" htmlFor="pay-decision" required>
                    <SelectInput
                      id="pay-decision"
                      value={decision}
                      onChange={(e) =>
                        setDecision(e.target.value as 'paid' | 'failed' | 'refunded')
                      }
                    >
                      <option value="paid">Approve & Mark as PAID</option>
                      <option value="failed">Reject & Mark as FAILED</option>
                      <option value="refunded">Mark as REFUNDED</option>
                    </SelectInput>
                  </FormField>

                  <FormField
                    label="Bank / Provider Transaction Reference"
                    htmlFor="pay-ref"
                    required={
                      decision === 'paid' &&
                      ['aba_payway', 'bakong_khqr'].includes(selectedPayment.payment_method)
                    }
                  >
                    <TextInput
                      id="pay-ref"
                      value={providerReference}
                      onChange={(e) => setProviderReference(e.target.value)}
                      placeholder="e.g. ABA-APV-900123"
                    />
                  </FormField>
                </div>

                <FormField
                  label={
                    decision === 'failed'
                      ? 'Mandatory Rejection Reason'
                      : 'Verification Notes'
                  }
                  htmlFor="pay-notes"
                  required={decision === 'failed'}
                >
                  <TextareaInput
                    id="pay-notes"
                    rows={2}
                    required={decision === 'failed'}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Verified against bank statement or COD courier remittance..."
                  />
                </FormField>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPayment(null)}
                    className="border border-[#E5E8E3] px-4 py-2 text-xs font-semibold uppercase"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={verifyMutation.isPending}
                    className={`px-5 py-2 text-xs font-semibold uppercase text-white ${
                      decision === 'failed'
                        ? 'bg-red-700 hover:bg-red-800'
                        : 'bg-[#164A36] hover:bg-[#103D2D]'
                    }`}
                  >
                    {verifyMutation.isPending
                      ? 'Recording...'
                      : `Submit ${decision.toUpperCase()}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
