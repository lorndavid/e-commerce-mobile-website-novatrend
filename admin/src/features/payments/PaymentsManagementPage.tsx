import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, FileCheck, Eye, RefreshCw, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { paymentApi } from '../../services/payment-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import type { AdminPaymentRecord } from '../../types/admin';

function extractPaymentApv(p: AdminPaymentRecord): string | null {
  const fromInstr =
    p.payment_instructions && typeof p.payment_instructions.apv === 'string'
      ? p.payment_instructions.apv
      : null;
  if (fromInstr) return fromInstr;
  const succeededTx = p.transactions?.find(
    (tx) => tx.status === 'succeeded' && tx.provider_transaction_id
  );
  return succeededTx?.provider_transaction_id ?? null;
}

export function PaymentsManagementPage() {
  const { formatMoney } = useAdminCurrency();
  const { hasPermission } = usePermissions();
  const canVerify = hasPermission('payments.verify');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') ?? '');
  const [methodFilter, setMethodFilter] = useState(() => searchParams.get('method') ?? '');
  const [page, setPage] = useState(1);

  const [selectedPayment, setSelectedPayment] = useState<AdminPaymentRecord | null>(null);
  const [decision, setDecision] = useState<'paid' | 'failed' | 'refunded'>('paid');
  const [providerReference, setProviderReference] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', { statusFilter, methodFilter, page }],
    queryFn: () =>
      paymentApi.getPayments({
        status: statusFilter || undefined,
        payment_method: methodFilter || undefined,
        page,
      }),
    refetchInterval: 8_000,
  });

  const syncPayWayMutation = useMutation({
    mutationFn: (paymentId: number) => paymentApi.syncPayWay(paymentId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      if (selectedPayment && selectedPayment.id === res.payment.id) {
        setSelectedPayment(res.payment);
        setProviderReference(res.payment.provider_reference ?? '');
      }
      pushToast({
        type: res.verification.state === 'approved' ? 'success' : 'info',
        title:
          res.verification.state === 'approved'
            ? `ABA PayWay Verified PAID${res.verification.apv ? ` (APV: ${res.verification.apv})` : ''}`
            : `ABA PayWay Status: ${res.verification.state.toUpperCase()}`,
        description: res.verification.message,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'ABA PayWay sync failed',
        description: extractApiError(err),
      });
    },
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
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setConfirmOpen(false);
      setSelectedPayment(null);
      pushToast({
        type: 'success',
        title: `Payment verification recorded as ${decision.toUpperCase()}`,
      });
    },
    onError: (err) => {
      setConfirmOpen(false);
      pushToast({
        type: 'error',
        title: 'Verification rejected',
        description: extractApiError(err),
      });
    },
  });

  const handleRequestConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (decision === 'failed' && !notes.trim()) {
      pushToast({
        type: 'error',
        title: 'Rejection reason required',
        description: 'Enter a clear rejection reason before rejecting payment.',
      });
      return;
    }
    setConfirmOpen(true);
  };

  const openReview = (p: AdminPaymentRecord) => {
    setSelectedPayment(p);
    setDecision('paid');
    setProviderReference(p.provider_reference ?? '');
    setNotes(p.notes ?? '');
  };

  const payments = data?.payments ?? [];

  const columns: DataColumn<AdminPaymentRecord>[] = [
    {
      key: 'order',
      header: 'Order #',
      render: (p) => (
        <span className="font-mono font-medium text-[#164A36]">
          {p.order?.order_number ?? `Order #${p.order_id}`}
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (p) => (
        <span className="font-medium text-[#111111]">
          {p.order?.customer_name ?? '—'}
        </span>
      ),
    },
    {
      key: 'method',
      header: 'Method / Gateway',
      render: (p) =>
        p.payment_method === 'aba_payway' ? (
          <div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center rounded bg-[#004466] px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.06em] text-white">
                ABA<span className="text-[#E1232E]">&apos;</span>
                <span className="ml-0.5 text-[#00B2E3]">PAYWAY</span>
              </span>
              <span className="inline-flex items-center rounded bg-[#E1232E] px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.08em] text-white">
                KHQR
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#606760]">Hosted Checkout v1</p>
          </div>
        ) : (
          <div>
            <p className="font-medium uppercase text-[#111111]">
              {p.payment_method.replace('_', ' ')}
            </p>
            <p className="text-[11px] text-[#606760]">{p.provider}</p>
          </div>
        ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (p) => (
        <span className="tabular-nums font-semibold text-[#111111]">{formatMoney(p.amount)}</span>
      ),
    },
    {
      key: 'reference',
      header: 'Tran ID / APV',
      render: (p) => {
        const apv = extractPaymentApv(p);
        return (
          <div>
            <p className="font-mono text-[#111111]">{p.provider_reference ?? '—'}</p>
            {apv && (
              <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#164A36]">
                <CheckCircle2 className="h-3 w-3" />
                <span>APV: {apv}</span>
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'proof',
      header: 'Verification',
      render: (p) =>
        p.payment_method === 'aba_payway' ? (
          <span className="text-[11px] font-medium text-[#004466]">
            {p.status === 'paid' ? 'HMAC + API Verified' : 'Live PayWay Verification'}
          </span>
        ) : p.proof_file_path || p.has_proof_uploaded ? (
          <span className="inline-flex items-center gap-1 font-medium text-[#164A36]">
            <FileCheck className="h-3.5 w-3.5" />
            <span>Slip Attached</span>
          </span>
        ) : (
          <span className="text-[#858B85]">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'date',
      header: 'Date (ICT)',
      render: (p) => (
        <span className="text-[#606760]">
          {p.paid_at
            ? formatPhnomPenhDateTime(p.paid_at)
            : p.created_at
              ? formatPhnomPenhDateTime(p.created_at)
              : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1.5">
          {p.payment_method === 'aba_payway' && p.status !== 'paid' && (
            <Button
              size="sm"
              variant="secondary"
              disabled={syncPayWayMutation.isPending}
              leftIcon={
                <RefreshCw
                  className={`h-3 w-3 text-[#004466] ${
                    syncPayWayMutation.isPending && syncPayWayMutation.variables === p.id
                      ? 'animate-spin'
                      : ''
                  }`}
                />
              }
              onClick={() => syncPayWayMutation.mutate(p.id)}
            >
              Sync ABA
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Eye className="h-3.5 w-3.5 text-[#164A36]" />}
            onClick={() => openReview(p)}
          >
            {canVerify ? 'Review' : 'Inspect'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        subtitle="Monitor real-time ABA PayWay hosted checkout transactions, query live check-transaction-2 status, and confirm COD cash collection."
        actions={
          <span className="inline-flex items-center gap-2 border border-[#164A36]/25 bg-[#F1F6F3] px-3 py-1.5 text-xs font-medium text-[#164A36]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#164A36] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#164A36]" />
            </span>
            <span>Live ABA PayWay Sync (8s)</span>
          </span>
        }
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-3">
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
          <option value="pending">Pending Scan / Verification</option>
          <option value="paid">Paid & Verified</option>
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
          <option value="cod">Cash on Delivery (COD)</option>
        </SelectInput>

        <div className="flex items-center gap-2 text-xs text-[#606760]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#164A36]" />
          <span>Every ABA PayWay callback & staff action is recorded in the audit trail.</span>
        </div>
      </div>

      <DataTable
        data={payments}
        columns={columns}
        keyExtractor={(p) => p.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No payment records found"
        emptyDescription="Try clearing your payment method or status filters."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(p) => (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono font-medium text-[#164A36]">
                  {p.order?.order_number ?? `Order #${p.order_id}`}
                </p>
                <p className="mt-0.5 font-medium text-[#111111]">
                  {p.order?.customer_name ?? '—'} • {p.payment_method.replace('_', ' ')}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openReview(p)}>
                {canVerify ? 'Review' : 'Inspect'}
              </Button>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E9E5] pt-2">
              <span className="tabular-nums font-semibold text-[#111111]">
                {formatMoney(p.amount)}
              </span>
              <StatusBadge status={p.status} />
            </div>
          </div>
        )}
      />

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
            <div className="grid grid-cols-2 gap-3 border border-[#E5E9E5] bg-[#F7F8F7] p-4">
              <div>
                <span className="text-[#606760]">Order Reference</span>
                <p className="mt-0.5 font-mono font-semibold text-[#111111]">
                  {selectedPayment.order?.order_number}
                </p>
              </div>
              <div>
                <span className="text-[#606760]">Authoritative Amount</span>
                <p className="tabular-nums mt-0.5 font-semibold text-[#164A36]">
                  ${selectedPayment.amount} ({selectedPayment.currency})
                </p>
              </div>
              <div>
                <span className="text-[#606760]">Payment Method</span>
                <p className="mt-0.5 font-medium uppercase text-[#111111]">
                  {selectedPayment.payment_method.replace('_', ' ')}
                </p>
              </div>
              <div>
                <span className="text-[#606760]">ABA Tran ID / APV</span>
                <p className="mt-0.5 font-mono text-[#111111]">
                  {selectedPayment.provider_reference ?? '—'}
                  {extractPaymentApv(selectedPayment)
                    ? ` • APV ${extractPaymentApv(selectedPayment)}`
                    : ''}
                </p>
              </div>
            </div>

            {/* Live ABA PayWay Gateway Sync Action inside Modal */}
            {selectedPayment.payment_method === 'aba_payway' && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#004466]/25 bg-[#004466]/5 p-3.5">
                <div>
                  <p className="font-semibold text-[#004466]">
                    ABA PayWay Check-Transaction v2
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#606760]">
                    {selectedPayment.status === 'paid'
                      ? 'Verified PAID against ABA PayWay server.'
                      : 'Query ABA PayWay sandbox/production server right now to verify customer KHQR payment.'}
                  </p>
                </div>
                {selectedPayment.status !== 'paid' && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={syncPayWayMutation.isPending}
                    leftIcon={
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          syncPayWayMutation.isPending ? 'animate-spin' : ''
                        }`}
                      />
                    }
                    onClick={() => syncPayWayMutation.mutate(selectedPayment.id)}
                  >
                    {syncPayWayMutation.isPending ? 'Querying ABA...' : 'Sync Live with ABA'}
                  </Button>
                )}
              </div>
            )}

            {selectedPayment.transactions && selectedPayment.transactions.length > 0 && (
              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Payment Transaction Attempts & Webhooks
                </h3>
                <div className="divide-y divide-[#E5E9E5] border border-[#E5E9E5]">
                  {selectedPayment.transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-2.5">
                      <div>
                        <p className="font-medium uppercase text-[#111111]">
                          {tx.transaction_type} • {tx.status}
                        </p>
                        <p className="font-mono text-[11px] text-[#606760]">
                          Ref: {tx.provider_transaction_id ?? '—'} •{' '}
                          {formatPhnomPenhDateTime(tx.created_at)}
                        </p>
                      </div>
                      <span className="tabular-nums font-medium">${tx.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {canVerify && (
              <form
                onSubmit={handleRequestConfirm}
                className="space-y-4 border-t border-[#E5E9E5] pt-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Manual Override / COD Decision" htmlFor="pay-decision" required>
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
                    placeholder="Verified against ABA merchant portal or COD courier remittance..."
                  />
                </FormField>

                <div className="flex justify-end gap-2.5">
                  <Button variant="secondary" onClick={() => setSelectedPayment(null)}>
                    Close
                  </Button>
                  <Button
                    type="submit"
                    variant={decision === 'failed' ? 'danger' : 'primary'}
                    disabled={verifyMutation.isPending}
                  >
                    Review & Submit {decision.toUpperCase()}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => verifyMutation.mutate()}
        title={`Confirm Payment Decision: ${decision.toUpperCase()}`}
        description={`Confirm recording payment #${selectedPayment?.id ?? ''} (${selectedPayment?.order?.order_number ?? ''}) for $${selectedPayment?.amount ?? '0.00'} as ${decision.toUpperCase()}.`}
        confirmLabel={`Confirm ${decision.toUpperCase()}`}
        tone={decision === 'failed' ? 'danger' : 'primary'}
        isPending={verifyMutation.isPending}
      />
    </div>
  );
}
