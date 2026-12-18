import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Upload,
  ArrowRight,
  ShieldCheck,
  PackageCheck,
  Download,
  Printer,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { FormField, Input } from '../../components/common/FormControls';
import { ErrorState } from '../../components/feedback/ErrorState';
import { orderApi } from '../../services/order-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useAuthStore } from '../../stores/auth-store';
import { useToastStore } from '../../stores/toast-store';
import { cleanCatalogLabel, handleImageFallback, resolveOrderItemImage } from '../../utils/visuals';
import { recordRecentDeviceOrder } from '../../utils/recentOrders';
import type { OrderRecord } from '../../types/api';

export function OrderSuccessPage() {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>();
  const pushToast = useToastStore((s) => s.pushToast);
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const cachedOrder: OrderRecord | null = (() => {
    try {
      const raw = sessionStorage.getItem(`novatrend_order_${orderNumber}`);
      return raw ? (JSON.parse(raw) as OrderRecord) : null;
    } catch {
      return null;
    }
  })();

  const { data: fetchedOrder, isLoading, isError, error } = useQuery({
    queryKey: ['order-success', orderNumber],
    queryFn: () =>
      orderApi.getOrderByNumber(orderNumber, {
        email: cachedOrder?.customer?.email ?? undefined,
        phone:
          cachedOrder?.customer?.phone ??
          cachedOrder?.shipping_address?.recipient_phone ??
          undefined,
      }),
    initialData: cachedOrder ?? undefined,
    enabled: Boolean(orderNumber),
    refetchInterval: (query) => {
      const status = query.state.data?.order_status?.toLowerCase() ?? '';
      return query.state.data && !['delivered', 'cancelled', 'returned'].includes(status)
        ? 5_000
        : false;
    },
  });

  const order = fetchedOrder ?? cachedOrder;
  const payment = order?.payments?.[0];

  useEffect(() => {
    if (!order) return;
    recordRecentDeviceOrder({
      order_number: order.order_number,
      grand_total: order.financials.grand_total,
      placed_at: order.placed_at,
    });
    if (order.payment_status === 'paid' || order.payment_method === 'cod') {
      sessionStorage.removeItem('novatrend_coupon_code');
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    }
  }, [order, queryClient]);

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [providerReference, setProviderReference] = useState('');
  const [proofUploaded, setProofUploaded] = useState(false);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!proofFile) throw new Error('Please choose a payment slip image or PDF');
      return orderApi.uploadPaymentProof(orderNumber, proofFile, providerReference);
    },
    onSuccess: () => {
      setProofUploaded(true);
      pushToast({
        type: 'success',
        title: 'Payment slip uploaded securely for review',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Upload failed',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault();
    uploadMutation.mutate();
  };

  const handleDownloadReceipt = () => {
    if (!order) return;
    const lines = [
      'NOVATREND SKIN — OFFICIAL RECEIPT',
      `Order Reference: ${order.order_number}`,
      `Date: ${new Date(order.placed_at).toLocaleString()}`,
      `Customer: ${order.customer.name} (${order.shipping_address.recipient_phone})`,
      `Address: ${order.shipping_address.address_line_1}, ${order.shipping_address.city_province}`,
      `Delivery Courier: ${order.delivery_provider?.name ?? order.shipments?.[0]?.provider?.name ?? 'Standard Delivery'} ($${order.financials.shipping_fee})`,
      order.tracking_number || order.shipments?.[0]?.tracking_number
        ? `Tracking #: ${order.tracking_number ?? order.shipments?.[0]?.tracking_number}`
        : '',
      `Payment Method: ${order.payment_method.toUpperCase()} (${order.payment_status.toUpperCase()})`,
      payment?.provider_reference ? `Gateway Ref: ${payment.provider_reference}` : '',
      payment?.payment_instructions?.apv
        ? `Approval Code (APV): ${String(payment.payment_instructions.apv)}`
        : '',
      '--- ITEMS ---',
      ...order.items.map(
        (i) =>
          `${cleanCatalogLabel(i.product_name)} (${cleanCatalogLabel(i.variant_name)}) x${i.quantity} = $${i.line_total}`
      ),
      '--- TOTALS ---',
      `Subtotal: $${order.financials.subtotal}`,
      `Discount: -$${order.financials.discount_total}`,
      `Shipping: $${order.financials.shipping_fee}`,
      `Grand Total: ${order.financials.formatted.formatted_usd} (${order.financials.formatted.formatted_khr})`,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NovaTrend-Receipt-${order.order_number}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ type: 'success', title: 'Receipt downloaded' });
  };

  if (isLoading && !order) {
    return (
      <Container className="py-12">
        <div className="h-64 animate-pulse rounded-2xl border border-[#E7EBE7] bg-white" />
      </Container>
    );
  }

  if ((isError && !order) || !order) {
    return (
      <Container className="py-12">
        <ErrorState message={extractApiErrorMessage(error, 'Order confirmation could not be loaded.')} />
      </Container>
    );
  }

  return (
    <div className="bg-[#FCFDFB] py-6 sm:py-9">
      <PageMeta title={`Order Confirmed ${order.order_number}`} noindex />

      <Container>
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#E7EBE7] bg-white p-6 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7EBE7] pb-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#164A36] text-white">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#164A36]">
                  {order.payment_status === 'paid'
                    ? 'Order Confirmed & Payment Verified'
                    : 'Order Received & Stock Reserved'}
                </span>
                <h1 className="font-display mt-1 text-2xl font-bold tracking-[-0.02em] text-[#171B18]">
                  Thank you, {order.customer.name}
                </h1>
                <p className="mt-1 text-xs text-[#626B64]">
                  Order Number:{' '}
                  <strong className="font-mono text-sm text-[#171B18]">{order.order_number}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7EBE7] bg-[#F7F9F7] px-3.5 text-xs font-medium text-[#171B18] transition-colors hover:border-[#164A36]"
              >
                <Download className="h-3.5 w-3.5 text-[#164A36]" />
                <span>Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7EBE7] bg-white px-3.5 text-xs font-medium text-[#171B18] transition-colors hover:border-[#164A36]"
              >
                <Printer className="h-3.5 w-3.5 text-[#164A36]" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Status Summary Badges */}
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3.5 text-xs">
              <span className="text-[#626B64]">Order Status</span>
              <p className="mt-1 font-semibold uppercase text-[#171B18]">{order.order_status}</p>
            </div>
            <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3.5 text-xs">
              <span className="text-[#626B64]">Payment Status</span>
              <p className="mt-1 font-semibold uppercase text-[#164A36]">{order.payment_status}</p>
            </div>
            <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3.5 text-xs">
              <span className="text-[#626B64]">Payment Method</span>
              <p className="mt-1 font-semibold uppercase text-[#171B18]">
                {order.payment_method.replace('_', ' ')}
              </p>
            </div>
            <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3.5 text-xs">
              <span className="text-[#626B64]">Delivery Courier</span>
              <p className="mt-1 font-semibold text-[#171B18]">
                {order.delivery_provider?.name ??
                  order.shipments?.[0]?.provider?.name ??
                  'Standard Delivery'}
              </p>
              <p className="mt-0.5 text-[11px] tabular-nums text-[#626B64]">
                Fee: ${order.financials.shipping_fee}
              </p>
            </div>
            <div className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-3.5 text-xs">
              <span className="text-[#626B64]">Total Paid / Due</span>
              <p className="mt-1 font-semibold tabular-nums text-[#171B18]">
                {order.financials.formatted.formatted_usd}
              </p>
            </div>
          </div>

          {payment?.payment_instructions && (
            <div className="mt-6 rounded-xl border border-[#164A36]/25 bg-[#F1F6F3] p-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#164A36]">
                Payment Details — {String(payment.payment_instructions.provider ?? order.payment_method)}
              </h2>
              {Boolean(payment.payment_instructions.instructions) && (
                <p className="mt-2 text-xs leading-relaxed text-[#171B18]">
                  {String(payment.payment_instructions.instructions)}
                </p>
              )}

              <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-[#164A36]/15 pt-3 text-xs sm:grid-cols-2">
                {Boolean(payment.payment_instructions.tran_id || payment.provider_reference) && (
                  <div>
                    <dt className="text-[#626B64]">Gateway Reference</dt>
                    <dd className="font-mono font-medium text-[#171B18]">
                      {String(payment.provider_reference ?? payment.payment_instructions.tran_id)}
                    </dd>
                  </div>
                )}
                {Boolean(payment.payment_instructions.apv) && (
                  <div>
                    <dt className="text-[#626B64]">Approval Code (APV)</dt>
                    <dd className="font-mono font-semibold text-[#164A36]">
                      {String(payment.payment_instructions.apv)}
                    </dd>
                  </div>
                )}
              </dl>

              {order.payment_method === 'aba_payway' && order.payment_status !== 'paid' && (
                <div className="mt-4 border-t border-[#164A36]/15 pt-3 print:hidden">
                  <Link
                    to={`/checkout?payway_return=1&order=${encodeURIComponent(order.order_number)}&tran_id=${encodeURIComponent(String(payment.provider_reference ?? payment.payment_instructions.tran_id ?? ''))}`}
                    className="inline-flex h-9 items-center rounded-full bg-[#164A36] px-5 text-xs font-semibold text-white hover:bg-[#103D2D]"
                  >
                    Complete or Verify ABA PayWay Payment
                  </Link>
                </div>
              )}
            </div>
          )}

          {order.payment_method !== 'cod' &&
            order.payment_method !== 'aba_payway' &&
            order.payment_status !== 'paid' && (
              <div className="mt-6 rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-5 print:hidden">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
                  <Upload className="h-4 w-4 text-[#164A36]" />
                  <span>Upload Bank Transfer / Payment Slip</span>
                </h3>
                {proofUploaded || payment?.has_proof_uploaded ? (
                  <p className="mt-2 text-xs font-medium text-[#164A36]">
                    Your payment proof has been uploaded and is pending staff review.
                  </p>
                ) : (
                  <form onSubmit={handleUploadSubmit} className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <FormField label="Bank Reference / Transaction ID" htmlFor="proof-ref">
                        <Input
                          id="proof-ref"
                          value={providerReference}
                          onChange={(e) => setProviderReference(e.target.value)}
                          placeholder="e.g. ABA-TRX-889900"
                        />
                      </FormField>
                      <FormField label="Receipt Image or PDF (Max 5MB)" htmlFor="proof-file" required>
                        <input
                          id="proof-file"
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,.pdf"
                          onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                          className="mt-1 block w-full text-xs text-[#626B64]"
                        />
                      </FormField>
                    </div>
                    <button
                      type="submit"
                      disabled={!proofFile || uploadMutation.isPending}
                      className="rounded-full bg-[#164A36] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D] disabled:opacity-50"
                    >
                      {uploadMutation.isPending ? 'Uploading...' : 'Submit Payment Proof'}
                    </button>
                  </form>
                )}
              </div>
            )}

          {/* Purchased Items & Financial Breakdown */}
          <div className="mt-6 border-t border-[#E7EBE7] pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
              Items Bought ({order.items.length})
            </h2>

            <div className="mt-3 divide-y divide-[#E7EBE7] overflow-hidden rounded-xl border border-[#E7EBE7]">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 p-3.5 text-xs">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={resolveOrderItemImage(item)}
                      alt={cleanCatalogLabel(item.product_name)}
                      onError={handleImageFallback}
                      className="h-12 w-10 shrink-0 rounded-lg border border-[#E7EBE7] bg-[#F7F9F7] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#171B18]">
                        {cleanCatalogLabel(item.product_name)}
                      </p>
                      <p className="truncate text-[#626B64]">
                        {cleanCatalogLabel(item.variant_name)} • Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-[#171B18]">
                    ${item.line_total}
                  </span>
                </div>
              ))}
            </div>

            <dl className="mt-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#626B64]">Subtotal (USD)</dt>
                <dd className="font-medium tabular-nums text-[#171B18]">
                  ${order.financials.subtotal}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#626B64]">Discount (USD)</dt>
                <dd className="font-medium tabular-nums text-[#164A36]">
                  -${order.financials.discount_total}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#626B64]">Shipping Fee (USD)</dt>
                <dd className="font-medium tabular-nums text-[#171B18]">
                  ${order.financials.shipping_fee}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E7EBE7] pt-2 text-sm font-semibold text-[#171B18]">
                <dt>Grand Total (USD)</dt>
                <dd className="tabular-nums">{order.financials.formatted.formatted_usd}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 border-t border-[#E7EBE7] pt-5 text-xs">
            <h3 className="font-semibold uppercase tracking-[0.1em] text-[#171B18]">
              Delivery Destination
            </h3>
            <p className="mt-1 text-[#626B64]">
              {order.shipping_address.recipient_name} ({order.shipping_address.recipient_phone}) —{' '}
              {order.shipping_address.address_line_1}, {order.shipping_address.city_province}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EBE7] pt-6 print:hidden">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/track-order?orderNumber=${encodeURIComponent(order.order_number)}`}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#164A36] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
              >
                <span>Track Order Status</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {user && (
                <Link
                  to="/my-account/orders"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#164A36]/30 bg-[#F1F6F3] px-5 text-xs font-semibold text-[#164A36] transition-colors hover:bg-[#E4EFE9]"
                >
                  <PackageCheck className="h-4 w-4" />
                  <span>My Bought Orders</span>
                </Link>
              )}
            </div>

            <Link
              to="/shop"
              className="inline-flex h-10 items-center rounded-full border border-[#E7EBE7] px-5 text-xs font-semibold text-[#171B18] transition-colors hover:border-[#164A36]"
            >
              Continue Shopping
            </Link>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#626B64]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#164A36]" />
            <span>
              Online payments are marked paid only after cryptographic webhook or staff verification.
            </span>
          </p>
        </div>
      </Container>
    </div>
  );
}
