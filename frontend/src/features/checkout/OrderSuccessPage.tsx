import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Upload, ArrowRight, ShieldCheck } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { FormField, Input } from '../../components/common/FormControls';
import { ErrorState } from '../../components/feedback/ErrorState';
import { orderApi } from '../../services/order-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useToastStore } from '../../stores/toast-store';
import type { OrderRecord } from '../../types/api';

export function OrderSuccessPage() {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>();
  const pushToast = useToastStore((s) => s.pushToast);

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
        phone: cachedOrder?.customer?.phone ?? undefined,
      }),
    initialData: cachedOrder ?? undefined,
    enabled: Boolean(orderNumber && !cachedOrder),
  });

  const order = fetchedOrder ?? cachedOrder;
  const payment = order?.payments?.[0];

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

  if (isLoading && !order) {
    return (
      <Container className="py-12">
        <div className="h-64 animate-pulse bg-[#F8F8F4]" />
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
    <div className="py-10 sm:py-14">
      <PageMeta title={`Order Confirmed ${order.order_number}`} />

      <Container>
        <div className="mx-auto max-w-3xl border border-[#E8EAE5] bg-white p-6 sm:p-10">
          <div className="flex items-start gap-4 border-b border-[#E8EAE5] pb-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#164A36] text-white">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-[#164A36]">
                ORDER RECEIVED & STOCK RESERVED
              </span>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#171A17]">
                Thank you, {order.customer.name}
              </h1>
              <p className="mt-1 text-xs text-[#686E68]">
                Order Number:{' '}
                <strong className="font-mono text-sm text-[#171A17]">{order.order_number}</strong>
              </p>
            </div>
          </div>

          {/* Status Summary Badges */}
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-3.5 text-xs">
              <span className="text-[#686E68]">Order Status</span>
              <p className="mt-1 font-semibold uppercase text-[#171A17]">{order.order_status}</p>
            </div>
            <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-3.5 text-xs">
              <span className="text-[#686E68]">Payment Status</span>
              <p className="mt-1 font-semibold uppercase text-[#164A36]">{order.payment_status}</p>
            </div>
            <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-3.5 text-xs">
              <span className="text-[#686E68]">Payment Method</span>
              <p className="mt-1 font-semibold uppercase text-[#171A17]">
                {order.payment_method.replace('_', ' ')}
              </p>
            </div>
            <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-3.5 text-xs">
              <span className="text-[#686E68]">Authoritative Total</span>
              <p className="mt-1 font-semibold text-[#171A17]">
                {order.financials.formatted.formatted_usd} (
                {order.financials.formatted.formatted_khr})
              </p>
            </div>
          </div>

          {/* Server Payment Instructions */}
          {payment?.payment_instructions && (
            <div className="mt-6 border border-[#164A36]/30 bg-[#F4F1E9] p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#164A36]">
                Payment Instructions — {String(payment.payment_instructions.provider ?? order.payment_method)}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#171A17]">
                {String(payment.payment_instructions.instructions ?? '')}
              </p>

              <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-[#164A36]/15 pt-3 text-xs sm:grid-cols-2">
                {payment.payment_instructions.bakong_account_id && (
                  <div>
                    <dt className="text-[#686E68]">Bakong KHQR Account</dt>
                    <dd className="font-mono font-semibold text-[#171A17]">
                      {String(payment.payment_instructions.bakong_account_id)}
                    </dd>
                  </div>
                )}
                {payment.payment_instructions.account_name && (
                  <div>
                    <dt className="text-[#686E68]">Beneficiary Account</dt>
                    <dd className="font-semibold text-[#171A17]">
                      {String(payment.payment_instructions.account_name)}
                    </dd>
                  </div>
                )}
                {payment.payment_instructions.tran_id && (
                  <div>
                    <dt className="text-[#686E68]">Transaction Reference</dt>
                    <dd className="font-mono font-semibold text-[#171A17]">
                      {String(payment.payment_instructions.tran_id)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Optional Private Payment Proof Upload for Bank Transfer / KHQR */}
          {order.payment_method !== 'cod' && order.payment_status !== 'paid' && (
            <div className="mt-6 border border-[#E8EAE5] bg-[#F8F8F4] p-5">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#171A17]">
                <Upload className="h-4 w-4 text-[#164A36]" />
                <span>Upload Bank Transfer / Payment Slip (Private Verification)</span>
              </h3>

              {proofUploaded || payment?.has_proof_uploaded ? (
                <p className="mt-2 text-xs font-medium text-[#164A36]">
                  Your payment proof has been uploaded to private storage and is pending staff review.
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
                        className="mt-1 block w-full text-xs text-[#686E68]"
                      />
                    </FormField>
                  </div>
                  <button
                    type="submit"
                    disabled={!proofFile || uploadMutation.isPending}
                    className="bg-[#164A36] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-50"
                  >
                    {uploadMutation.isPending ? 'Uploading...' : 'Submit Payment Proof'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Purchased Items & Financial Breakdown */}
          <div className="mt-6 border-t border-[#E8EAE5] pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
              Order Summary & Snapshots
            </h2>

            <div className="mt-3 divide-y divide-[#E8EAE5] border border-[#E8EAE5]">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#171A17]">{item.product_name}</p>
                    <p className="text-[#686E68]">
                      {item.variant_name} • SKU: {item.sku} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-[#171A17]">${item.line_total}</span>
                </div>
              ))}
            </div>

            <dl className="mt-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#686E68]">Subtotal (USD)</dt>
                <dd className="font-medium">${order.financials.subtotal}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#686E68]">Discount (USD)</dt>
                <dd className="font-medium text-[#164A36]">-${order.financials.discount_total}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#686E68]">Shipping Fee (USD)</dt>
                <dd className="font-medium">${order.financials.shipping_fee}</dd>
              </div>
              <div className="flex justify-between border-t border-[#E8EAE5] pt-2 text-sm font-semibold text-[#171A17]">
                <dt>Grand Total (Exchange rate: {order.financials.exchange_rate})</dt>
                <dd>
                  {order.financials.formatted.formatted_usd} /{' '}
                  {order.financials.formatted.formatted_khr}
                </dd>
              </div>
            </dl>
          </div>

          {/* Delivery Destination */}
          <div className="mt-6 border-t border-[#E8EAE5] pt-5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[#171A17]">
              Delivery Destination
            </h3>
            <p className="mt-1 text-[#686E68]">
              {order.shipping_address.recipient_name} ({order.shipping_address.recipient_phone}) —{' '}
              {order.shipping_address.address_line_1}, {order.shipping_address.city_province}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E8EAE5] pt-6">
            <Link
              to={`/track-order?orderNumber=${encodeURIComponent(order.order_number)}`}
              className="inline-flex h-11 items-center gap-2 bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
            >
              <span>Track Order Status</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to="/shop"
              className="inline-flex h-11 items-center border border-[#E8EAE5] px-6 text-xs font-semibold uppercase tracking-wider text-[#171A17] hover:border-[#164A36]"
            >
              Continue Shopping
            </Link>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#686E68]">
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
