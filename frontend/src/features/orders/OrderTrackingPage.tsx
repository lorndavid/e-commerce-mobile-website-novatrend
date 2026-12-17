import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Truck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  PackageCheck,
  Copy,
  XCircle,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormField, Input } from '../../components/common/FormControls';
import { ErrorState } from '../../components/feedback/ErrorState';
import { orderApi } from '../../services/order-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useCurrency } from '../../hooks/useCurrency';
import { useToastStore } from '../../stores/toast-store';
import { cleanCatalogLabel, handleImageFallback, resolveOrderItemImage } from '../../utils/visuals';
import { getRecentDeviceOrders } from '../../utils/recentOrders';
import { buildBreadcrumbSchema } from '../../utils/seo';
import type { OrderTrackingResponse } from '../../types/api';

const DELIVERY_STAGES = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
] as const;

function resolveActiveStageIndex(status: string): number {
  switch (status.toLowerCase()) {
    case 'confirmed':
    case 'processing':
    case 'packed':
      return 1;
    case 'shipped':
      return 2;
    case 'delivered':
      return 3;
    default:
      return 0;
  }
}

interface TimelineEvent {
  title: string;
  subtitle?: string;
  timestamp?: string | null;
  isHighlight?: boolean;
}

function formatConsumerTimeline(tracking: OrderTrackingResponse): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const step of tracking.order_timeline) {
    const commentLower = (step.comment ?? '').toLowerCase();
    const statusLower = step.to_status.toLowerCase();

    if (
      commentLower.includes('payment verified') ||
      commentLower.includes('aba payway') ||
      commentLower.includes('apv')
    ) {
      events.push({
        title: 'Payment Verified',
        subtitle: step.comment ?? 'Confirmed via ABA PayWay.',
        timestamp: step.timestamp,
        isHighlight: true,
      });
      continue;
    }

    if (statusLower === 'pending') {
      events.push({
        title: 'Order Placed',
        subtitle: 'Your skincare items are reserved and awaiting dispatch.',
        timestamp: step.timestamp,
      });
      continue;
    }

    const friendlyTitle = statusLower.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    events.push({
      title: friendlyTitle,
      subtitle: step.comment ? step.comment.replace(/via FEFO/gi, '').trim() : undefined,
      timestamp: step.timestamp,
      isHighlight: statusLower === 'delivered' || statusLower === 'shipped',
    });
  }

  return events;
}

export function OrderTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { formatPrice } = useCurrency();
  const pushToast = useToastStore((s) => s.pushToast);
  const initialOrderNumber = searchParams.get('orderNumber') ?? '';

  const [orderNumberInput, setOrderNumberInput] = useState(initialOrderNumber);
  const [submittedOrderNumber, setSubmittedOrderNumber] = useState(initialOrderNumber);
  const recentOrders = getRecentDeviceOrders();

  const { data: tracking, isLoading, isError, error } = useQuery({
    queryKey: ['track-order', submittedOrderNumber],
    queryFn: () => orderApi.trackOrder(submittedOrderNumber),
    enabled: Boolean(submittedOrderNumber.trim()),
    retry: false,
    refetchInterval: (query) => {
      const status = query.state.data?.order_status?.toLowerCase() ?? '';
      return query.state.data && !['delivered', 'cancelled', 'returned'].includes(status)
        ? 4_000
        : false;
    },
  });

  const selectOrderNumber = (orderNum: string) => {
    const clean = orderNum.trim().toUpperCase();
    if (!clean) return;
    setOrderNumberInput(clean);
    setSubmittedOrderNumber(clean);
    setSearchParams({ orderNumber: clean });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    selectOrderNumber(orderNumberInput);
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard?.writeText(ref);
      pushToast({ type: 'success', title: 'Order reference copied' });
    } catch {
      // ignore clipboard restrictions
    }
  };

  const isCancelledOrReturned = tracking
    ? ['cancelled', 'returned'].includes(tracking.order_status.toLowerCase())
    : false;
  const activeStageIndex = tracking ? resolveActiveStageIndex(tracking.order_status) : 0;
  const consumerTimeline = tracking ? formatConsumerTimeline(tracking) : [];

  return (
    <div className="bg-[#FCFDFB] py-5 sm:py-8">
      <PageMeta
        title="Track Your Order"
        description="Track your NovaTrend beauty order status, J&T Express or Vireak Buntham courier waybill, and ABA PayWay confirmation live."
        canonicalPath="/track-order"
        keywords="NovaTrend track order, J&T Express Cambodia, Vireak Buntham parcel tracking"
        jsonLd={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Track Order', path: '/track-order' },
        ])}
      />

      <Container>
        <Breadcrumbs items={[{ label: 'Track Order' }]} />

        <div className="mx-auto max-w-2xl">
          <div className="rounded-2xl border border-[#E7EBE7] bg-white p-4 sm:p-6">
            <h1 className="font-display text-xl font-bold tracking-[-0.02em] text-[#171B18] sm:text-2xl">
              Track Your NovaTrend Order
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#626B64] sm:text-xs">
              Enter your order reference number (e.g., NT-20261214-XXXXXX) to inspect your live delivery stepper and purchased items.
            </p>

            <form
              onSubmit={handleSubmit}
              className="mt-4 flex flex-col gap-3 sm:mt-5 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <FormField label="Order Number" htmlFor="track-order-input" required>
                  <Input
                    id="track-order-input"
                    value={orderNumberInput}
                    onChange={(e) => setOrderNumberInput(e.target.value)}
                    placeholder="NT-20261214-ABCDEF"
                    className="font-mono uppercase"
                  />
                </FormField>
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#164A36] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#103D2D] sm:h-10 sm:min-h-[40px] sm:rounded-full sm:text-xs"
              >
                <Search className="h-4 w-4" />
                <span>Track Order</span>
              </button>
            </form>

            {recentOrders.length > 0 && (
              <div className="mt-4 border-t border-[#E7EBE7] pt-3.5">
                <p className="text-xs font-medium text-[#626B64] sm:text-[11px]">Recent on this device</p>
                <div className="scrollbar-hide mt-2 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  {recentOrders.map((rec) => (
                    <button
                      key={rec.order_number}
                      type="button"
                      onClick={() => selectOrderNumber(rec.order_number)}
                      className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        submittedOrderNumber === rec.order_number
                          ? 'border-[#164A36] bg-[#F1F6F3] text-[#164A36]'
                          : 'border-[#E7EBE7] bg-[#F7F9F7] text-[#171B18] hover:border-[#164A36]'
                      }`}
                    >
                      <span className="font-mono font-semibold text-[#164A36]">
                        {rec.order_number}
                      </span>
                      <span className="tabular-nums text-[#626B64]">${rec.grand_total}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {isLoading && (
            <div className="mt-6 h-48 animate-pulse rounded-2xl border border-[#E7EBE7] bg-white" />
          )}

          {isError && (
            <div className="mt-6">
              <ErrorState
                title="Order tracking unavailable"
                message={extractApiErrorMessage(
                  error,
                  'Could not find an order matching that reference number.'
                )}
              />
            </div>
          )}

          {tracking && (
            <div className="mt-5 space-y-5 rounded-2xl border border-[#E7EBE7] bg-white p-4 sm:mt-6 sm:space-y-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EBE7] pb-4 sm:gap-4 sm:pb-5">
                <div className="min-w-0">
                  <span className="text-xs uppercase tracking-[0.08em] text-[#626B64] sm:text-[11px]">
                    Order Reference
                  </span>
                  <div className="mt-0.5 flex items-center gap-2">
                    <h2 className="break-all font-mono text-lg font-bold text-[#171B18] sm:text-xl">
                      {tracking.order_number}
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleCopyRef(tracking.order_number)}
                      aria-label="Copy order number"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#626B64] hover:bg-[#F7F9F7] hover:text-[#164A36]"
                    >
                      <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#E9F5EE] px-3 py-1 text-xs font-semibold capitalize text-[#164A36]">
                    ● {tracking.payment_status}
                  </span>
                  <span className="rounded-full border border-[#E7EBE7] bg-[#F7F9F7] px-3 py-1 text-xs font-semibold capitalize text-[#171B18]">
                    ● {tracking.order_status}
                  </span>
                </div>
              </div>

              {/* Mobile-Matching Visual 4-Stage Delivery Stepper */}
              {isCancelledOrReturned ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span className="font-medium capitalize">
                    This order is marked as {tracking.order_status}.
                  </span>
                </div>
              ) : (
                <div aria-label="Delivery progress" className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4">
                  <div className="grid grid-cols-4 gap-2">
                    {DELIVERY_STAGES.map((stage, idx) => {
                      const done = idx <= activeStageIndex;
                      return (
                        <div key={stage.key} className="flex flex-col items-center text-center">
                          <div className="flex w-full items-center">
                            <div
                              className={`h-0.5 flex-1 ${
                                idx === 0
                                  ? 'bg-transparent'
                                  : idx <= activeStageIndex
                                  ? 'bg-[#164A36]'
                                  : 'bg-[#D7DED8]'
                              }`}
                            />
                            <div
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                done
                                  ? 'bg-[#164A36] text-white'
                                  : 'border border-[#D7DED8] bg-white text-[#929A93]'
                              }`}
                            >
                              {done ? '✓' : idx + 1}
                            </div>
                            <div
                              className={`h-0.5 flex-1 ${
                                idx === DELIVERY_STAGES.length - 1
                                  ? 'bg-transparent'
                                  : idx < activeStageIndex
                                  ? 'bg-[#164A36]'
                                  : 'bg-[#D7DED8]'
                              }`}
                            />
                          </div>
                          <span
                            className={`mt-2 text-[11px] font-semibold ${
                              done ? 'text-[#164A36]' : 'text-[#929A93]'
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Purchased Items Preview */}
              {tracking.items && tracking.items.length > 0 && (
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
                      <PackageCheck className="h-4 w-4 text-[#164A36]" />
                      <span>Items Bought ({tracking.items.length})</span>
                    </h3>
                    {tracking.financials && (
                      <span className="text-sm font-bold tabular-nums text-[#171B18]">
                        {formatPrice(tracking.financials.formatted ?? tracking.financials.grand_total)}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 divide-y divide-[#E7EBE7] overflow-hidden rounded-xl border border-[#E7EBE7]">
                    {tracking.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={resolveOrderItemImage(item)}
                            alt={cleanCatalogLabel(item.product_name)}
                            onError={handleImageFallback}
                            className="h-11 w-10 shrink-0 rounded-lg border border-[#E7EBE7] bg-[#F7F9F7] object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#171B18]">
                              {cleanCatalogLabel(item.product_name)}
                            </p>
                            <p className="truncate text-[#626B64]">
                              {cleanCatalogLabel(item.variant_name)} × {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-[#171B18]">
                          {formatPrice(item.line_total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Courier Shipments & Chosen Delivery Partner */}
              {((tracking.shipments && tracking.shipments.length > 0) ||
                tracking.delivery_provider) && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
                    Delivery Courier Tracking
                  </h3>
                  {tracking.shipments && tracking.shipments.length > 0 ? (
                    tracking.shipments.map((shipment) => (
                      <div
                        key={shipment.id}
                        className="rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4 text-xs sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Truck className="h-4 w-4 text-[#164A36]" />
                            <span className="font-semibold text-[#171B18]">
                              {shipment.provider_name ??
                                tracking.delivery_provider?.name ??
                                'Cambodia Courier Partner'}
                            </span>
                            {shipment.tracking_number && (
                              <span className="font-mono text-[#164A36]">
                                • #{shipment.tracking_number}
                              </span>
                            )}
                          </div>
                          <span className="rounded-full border border-[#E7EBE7] bg-white px-2.5 py-0.5 font-semibold capitalize">
                            {shipment.status.replace(/_/g, ' ')}
                          </span>
                        </div>

                        {shipment.tracking_url && (
                          <a
                            href={shipment.tracking_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 font-semibold text-[#164A36] hover:underline"
                          >
                            <span>Open Courier Tracking Portal</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}

                        {shipment.histories && shipment.histories.length > 0 && (
                          <ol className="mt-4 space-y-2.5 border-t border-[#E7EBE7] pt-3">
                            {shipment.histories.map((h, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#164A36]" />
                                <div>
                                  <p className="font-medium capitalize text-[#171B18]">
                                    {h.to_status.replace(/_/g, ' ')}
                                    {h.location ? ` — ${h.location}` : ''}
                                  </p>
                                  {h.notes && <p className="text-[#626B64]">{h.notes}</p>}
                                  {h.timestamp && (
                                    <p className="text-[11px] text-[#929A93]">
                                      {new Date(h.timestamp).toLocaleString()}
                                    </p>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    ))
                  ) : (
                    tracking.delivery_provider && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4 text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#164A36] text-white">
                            <Truck className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="font-semibold text-[#171B18]">
                              {tracking.delivery_provider.name}
                            </p>
                            <p className="mt-0.5 text-[#626B64]">
                              {tracking.delivery_provider.estimated_days ?? '1–3 business days'} ·
                              Delivery fee ${tracking.delivery_provider.shipping_fee ?? '1.50'}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full border border-[#E7EBE7] bg-white px-3 py-1 font-semibold text-[#171B18]">
                          {tracking.tracking_number
                            ? `Waybill #${tracking.tracking_number}`
                            : 'Preparing Waybill'}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Smart Consolidated Fulfillment Timeline */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#171B18]">
                  Activity Timeline
                </h3>
                <ol className="mt-4 space-y-4 border-l-2 border-[#164A36]/30 pl-4 text-xs">
                  {consumerTimeline.map((evt, idx) => (
                    <li key={idx} className="relative">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-semibold text-[#171B18]">
                          {evt.isHighlight ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#164A36]" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 text-[#626B64]" />
                          )}
                          <span>{evt.title}</span>
                        </span>
                        {evt.timestamp && (
                          <span className="text-[11px] text-[#929A93]">
                            {new Date(evt.timestamp).toLocaleString()}
                          </span>
                        )}
                      </div>
                      {evt.subtitle && (
                        <p className="mt-0.5 text-[#626B64]">{evt.subtitle}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}
