import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Truck, CheckCircle2, Clock, ExternalLink, Search } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormField, Input } from '../../components/common/FormControls';
import { ErrorState } from '../../components/feedback/ErrorState';
import { orderApi } from '../../services/order-api';
import { extractApiErrorMessage } from '../../services/api-client';

export function OrderTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialOrderNumber = searchParams.get('orderNumber') ?? '';

  const [orderNumberInput, setOrderNumberInput] = useState(initialOrderNumber);
  const [submittedOrderNumber, setSubmittedOrderNumber] = useState(initialOrderNumber);

  const { data: tracking, isLoading, isError, error } = useQuery({
    queryKey: ['track-order', submittedOrderNumber],
    queryFn: () => orderApi.trackOrder(submittedOrderNumber),
    enabled: Boolean(submittedOrderNumber.trim()),
    retry: false,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = orderNumberInput.trim().toUpperCase();
    if (!clean) return;
    setSubmittedOrderNumber(clean);
    setSearchParams({ orderNumber: clean });
  };

  return (
    <div className="bg-white py-8 sm:py-12">
      <PageMeta
        title="Track Your Order"
        description="Track your NovaTrend Cambodia beauty order and courier shipment timeline."
      />

      <Container>
        <Breadcrumbs items={[{ label: 'Track Order' }]} />

        <div className="mx-auto max-w-3xl">
          <div className="border border-[#E7EAE7] bg-white p-6 sm:p-8">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#111111]">
              Track Your NovaTrend Order
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">
              Enter your unique order reference number (e.g., NT-20261130-XXXXXX) to view real-time fulfillment and courier status without exposing private customer contact details.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <FormField label="Order Number" htmlFor="track-order-input" required>
                  <Input
                    id="track-order-input"
                    value={orderNumberInput}
                    onChange={(e) => setOrderNumberInput(e.target.value)}
                    placeholder="NT-20261130-ABCDEF"
                    className="font-mono uppercase"
                  />
                </FormField>
              </div>
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 bg-[#164A36] px-7 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
              >
                <Search className="h-4 w-4" />
                <span>Track Order</span>
              </button>
            </form>
          </div>

          {isLoading && (
            <div className="mt-6 h-48 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA]" />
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
            <div className="mt-6 space-y-6 border border-[#E7EAE7] bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7EAE7] pb-5">
                <div>
                  <span className="text-[11px] uppercase tracking-[0.12em] text-[#5F665F]">
                    Order Reference
                  </span>
                  <h2 className="font-mono text-xl font-medium text-[#111111]">
                    {tracking.order_number}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="bg-[#164A36] px-3 py-1 text-xs font-medium uppercase text-white">
                    Order: {tracking.order_status}
                  </span>
                  <span className="border border-[#164A36]/25 bg-[#F1F6F3] px-3 py-1 text-xs font-medium uppercase text-[#164A36]">
                    Payment: {tracking.payment_status}
                  </span>
                </div>
              </div>

              {/* Courier Shipments */}
              {tracking.shipments && tracking.shipments.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
                    Courier Shipment Details
                  </h3>
                  {tracking.shipments.map((shipment) => (
                    <div
                      key={shipment.id}
                      className="border border-[#E7EAE7] bg-[#FAFBFA] p-5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Truck className="h-4 w-4 text-[#164A36]" />
                          <span className="font-medium text-[#111111]">
                            {shipment.provider_name ?? 'Cambodia Courier Partner'}
                          </span>
                          {shipment.tracking_number && (
                            <span className="font-mono text-[#164A36]">
                              • #{shipment.tracking_number}
                            </span>
                          )}
                        </div>
                        <span className="border border-[#E7EAE7] bg-white px-2.5 py-0.5 font-medium uppercase">
                          {shipment.status}
                        </span>
                      </div>

                      {shipment.tracking_url && (
                        <a
                          href={shipment.tracking_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 font-medium text-[#164A36] hover:underline"
                        >
                          <span>Open Courier Tracking Portal</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}

                      {shipment.histories && shipment.histories.length > 0 && (
                        <ol className="mt-4 space-y-2.5 border-t border-[#E7EAE7] pt-3">
                          {shipment.histories.map((h, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#164A36]" />
                              <div>
                                <p className="font-medium uppercase text-[#111111]">
                                  {h.to_status}
                                  {h.location ? ` — ${h.location}` : ''}
                                </p>
                                {h.notes && <p className="text-[#5F665F]">{h.notes}</p>}
                                {h.timestamp && (
                                  <p className="text-[11px] text-[#858B85]">
                                    {new Date(h.timestamp).toLocaleString()}
                                  </p>
                                )}
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Order Status Timeline */}
              <div>
                <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
                  Fulfillment Timeline
                </h3>
                <ol className="mt-4 space-y-4 border-l-2 border-[#164A36] pl-4 text-xs">
                  {tracking.order_timeline.map((step, idx) => (
                    <li key={idx} className="relative">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-[#164A36]" />
                        <span className="font-medium uppercase text-[#111111]">
                          {step.to_status}
                        </span>
                        {step.timestamp && (
                          <span className="text-[11px] text-[#858B85]">
                            • {new Date(step.timestamp).toLocaleString()}
                          </span>
                        )}
                      </div>
                      {step.comment && <p className="mt-0.5 text-[#5F665F]">{step.comment}</p>}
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
