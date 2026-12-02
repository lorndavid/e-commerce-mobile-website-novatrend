import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  CreditCard,
  Banknote,
  Lock,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import { EmptyState } from '../../components/feedback/EmptyState';
import { PayWayHostedPanel, type PayWayUiStage } from '../../components/checkout/PayWayHostedPanel';
import { cartApi } from '../../services/cart-api';
import { checkoutApi, type CheckoutSubmissionPayload } from '../../services/checkout-api';
import { orderApi } from '../../services/order-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useAuthStore } from '../../stores/auth-store';
import { usePreferencesStore } from '../../stores/preferences-store';
import { useToastStore } from '../../stores/toast-store';
import { useCurrency } from '../../hooks/useCurrency';
import { useTranslation } from '../../hooks/useTranslation';
import { usePayWayPlugin } from '../../hooks/usePayWayPlugin';
import { cleanCatalogLabel } from '../../utils/visuals';
import type {
  OrderRecord,
  PaymentMethodType,
  PayWayCheckoutInstructions,
  PayWayVerificationResult,
} from '../../types/api';

const CAMBODIA_PROVINCES = [
  'Phnom Penh',
  'Siem Reap',
  'Preah Sihanouk',
  'Battambang',
  'Kampong Cham',
  'Kandal',
  'Kampot',
  'Kep',
  'Banteay Meanchey',
  'Kampong Chhnang',
  'Kampong Speu',
  'Kampong Thom',
  'Koh Kong',
  'Kratie',
  'Mondulkiri',
  'Oddar Meanchey',
  'Pailin',
  'Preah Vihear',
  'Prey Veng',
  'Pursat',
  'Ratanakiri',
  'Stung Treng',
  'Svay Rieng',
  'Takeo',
  'Tboung Khmum',
];

const checkoutSchema = z
  .object({
    customer_name: z.string().min(2, 'Full name is required'),
    customer_email: z.string().email('Enter a valid email').optional().or(z.literal('')),
    customer_phone: z.string().optional().or(z.literal('')),
    use_saved_address_id: z.string().optional(),
    recipient_name: z.string().optional(),
    recipient_phone: z.string().optional(),
    city_province: z.string().optional(),
    district: z.string().optional(),
    commune: z.string().optional(),
    address_line_1: z.string().optional(),
    address_line_2: z.string().optional(),
    delivery_notes: z.string().optional(),
    payment_method: z.enum(['aba_payway', 'cod']),
    coupon_code: z.string().optional(),
    customer_notes: z.string().optional(),
  })
  .refine((data) => Boolean(data.customer_email?.trim() || data.customer_phone?.trim()), {
    message: 'At least an email address or phone number is required',
    path: ['customer_phone'],
  })
  .superRefine((data, ctx) => {
    if (!data.use_saved_address_id || data.use_saved_address_id === 'new') {
      if (!data.recipient_name?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Recipient name is required',
          path: ['recipient_name'],
        });
      }
      if (!data.recipient_phone?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Recipient phone number is required',
          path: ['recipient_phone'],
        });
      }
      if (!data.address_line_1?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Street & house address is required',
          path: ['address_line_1'],
        });
      }
      if (!data.city_province?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'City / Province is required',
          path: ['city_province'],
        });
      }
    }
  });

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

function extractPayWayInstructions(
  order: OrderRecord | null | undefined
): PayWayCheckoutInstructions | null {
  const raw = order?.payments?.[0]?.payment_instructions;
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as unknown as Partial<PayWayCheckoutInstructions>;
  if (
    typeof candidate.purchase_url === 'string' &&
    candidate.form_fields &&
    typeof candidate.form_fields === 'object'
  ) {
    return candidate as PayWayCheckoutInstructions;
  }
  return null;
}

/**
 * Removes sensitive/signed gateway form fields (such as merchant_id) before caching order summaries
 * in sessionStorage so credentials never live in browser storage.
 */
function sanitizeOrderForStorage(order: OrderRecord): OrderRecord {
  return {
    ...order,
    payments: (order.payments ?? []).map((p) => {
      if (!p.payment_instructions || typeof p.payment_instructions !== 'object') {
        return p;
      }
      const { form_fields: _omitted, ...safeInstructions } = p.payment_instructions as Record<
        string,
        unknown
      >;
      return {
        ...p,
        payment_instructions: safeInstructions,
      };
    }),
  };
}

export function CheckoutPage() {
  const { t } = useTranslation();
  const { formatPrice, currency } = useCurrency();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const orderReviewRef = useRef<HTMLDivElement | null>(null);

  const [idempotencyKey] = useState(
    () => `nt-chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const returnOrderNumber = searchParams.get('order') ?? '';
  const returnTranId = searchParams.get('tran_id') ?? '';
  const isPayWayReturn =
    searchParams.get('payway_return') === '1' || searchParams.get('payway_cancel') === '1';

  const [activePayWayOrder, setActivePayWayOrder] = useState<OrderRecord | null>(() => {
    if (!returnOrderNumber) return null;
    try {
      const raw = sessionStorage.getItem(`novatrend_order_${returnOrderNumber}`);
      return raw ? (JSON.parse(raw) as OrderRecord) : null;
    } catch {
      return null;
    }
  });
  const [paywaySession, setPaywaySession] = useState<PayWayCheckoutInstructions | null>(() => {
    if (!returnOrderNumber) return null;
    try {
      const raw = sessionStorage.getItem(`novatrend_order_${returnOrderNumber}`);
      const parsed = raw ? (JSON.parse(raw) as OrderRecord) : null;
      return extractPayWayInstructions(parsed);
    } catch {
      return null;
    }
  });
  const [paywayStage, setPaywayStage] = useState<PayWayUiStage>(() =>
    isPayWayReturn ? 'verifying' : 'ready'
  );
  const [paywayVerification, setPaywayVerification] = useState<PayWayVerificationResult | null>(
    null
  );
  const [paywayErrorMessage, setPaywayErrorMessage] = useState<string | null>(null);
  const [checkoutPrepareError, setCheckoutPrepareError] = useState<string | null>(null);
  const verifiedReturnRef = useRef(false);
  const verifyingInFlightRef = useRef(false);

  const { data: cart, isLoading: cartLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartApi.getCart(),
  });

  const { data: savedAddresses = [] } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: () => checkoutApi.getAddresses(),
    enabled: Boolean(user),
  });

  const defaultAddressId = useMemo(() => {
    const def = savedAddresses.find((a) => a.is_default) ?? savedAddresses[0];
    return def ? String(def.id) : 'new';
  }, [savedAddresses]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customer_name: user?.name ?? activePayWayOrder?.customer.name ?? '',
      customer_email: user?.email ?? activePayWayOrder?.customer.email ?? '',
      customer_phone: user?.phone ?? activePayWayOrder?.customer.phone ?? '',
      use_saved_address_id: 'new',
      recipient_name: user?.name ?? activePayWayOrder?.shipping_address.recipient_name ?? '',
      recipient_phone: user?.phone ?? activePayWayOrder?.shipping_address.recipient_phone ?? '',
      city_province: activePayWayOrder?.shipping_address.city_province ?? 'Phnom Penh',
      address_line_1: activePayWayOrder?.shipping_address.address_line_1 ?? '',
      payment_method: 'aba_payway',
      coupon_code: sessionStorage.getItem('novatrend_coupon_code') || '',
    },
  });

  useEffect(() => {
    if (savedAddresses.length > 0 && !activePayWayOrder) {
      setValue('use_saved_address_id', defaultAddressId);
    }
  }, [savedAddresses, defaultAddressId, setValue, activePayWayOrder]);

  const selectedAddressMode = watch('use_saved_address_id');
  const selectedPaymentMethod = watch('payment_method');

  const { pluginStatus, pluginError, reloadPlugin, invokeCheckout } = usePayWayPlugin(
    selectedPaymentMethod === 'aba_payway' || Boolean(paywaySession)
  );

  const items = cart?.items ?? [];

  const verifyPayWayStatus = useCallback(
    async (
      orderTarget?: OrderRecord | null,
      tranIdTarget?: string,
      options?: { silent?: boolean }
    ) => {
      if (verifyingInFlightRef.current) return;

      const resolvedOrder = orderTarget || activePayWayOrder;
      const targetOrderNum = resolvedOrder?.order_number || returnOrderNumber;
      const targetTran =
        tranIdTarget ||
        paywaySession?.tran_id ||
        returnTranId ||
        resolvedOrder?.payments?.[0]?.provider_reference ||
        undefined;
      if (!targetOrderNum) return;

      verifyingInFlightRef.current = true;
      if (!options?.silent) {
        setPaywayStage('verifying');
        setPaywayErrorMessage(null);
      }

      try {
        const res = await checkoutApi.verifyPayWayPayment({
          order_number: targetOrderNum,
          tran_id: targetTran,
          email: resolvedOrder?.customer?.email || undefined,
          phone: resolvedOrder?.customer?.phone || undefined,
        });
        setPaywayVerification(res);

        if (res.state === 'approved') {
          setPaywayStage('approved');
          if (resolvedOrder) {
            const updatedPayments = (resolvedOrder.payments ?? []).map((p, idx) =>
              idx === 0
                ? {
                    ...p,
                    status: 'paid',
                    provider_reference: res.tran_id || p.provider_reference,
                    payment_instructions: {
                      ...(p.payment_instructions ?? {}),
                      tran_id: res.tran_id,
                      apv: res.apv,
                    },
                  }
                : p
            );
            const updatedOrder: OrderRecord = {
              ...resolvedOrder,
              payment_status: 'paid',
              payments: updatedPayments,
            };
            setActivePayWayOrder(updatedOrder);
            sessionStorage.setItem(
              `novatrend_order_${resolvedOrder.order_number}`,
              JSON.stringify(sanitizeOrderForStorage(updatedOrder))
            );
          }
          pushToast({ type: 'success', title: 'Payment verified and approved' });
        } else if (res.state === 'declined') {
          setPaywayStage('declined');
          setPaywayErrorMessage(res.message);
        } else if (res.state === 'cancelled') {
          setPaywayStage('cancelled');
          setPaywayErrorMessage(res.message);
        } else if (searchParams.get('payway_cancel') === '1' && !options?.silent) {
          setPaywayStage('cancelled');
          setPaywayErrorMessage(
            'Checkout was cancelled before payment completed. You can re-open ABA PayWay or prepare a fresh session.'
          );
        } else {
          setPaywayStage('pending');
        }
      } catch (err) {
        if (!options?.silent) {
          setPaywayStage('error');
          setPaywayErrorMessage(extractApiErrorMessage(err));
        }
      } finally {
        verifyingInFlightRef.current = false;
      }
    },
    [
      activePayWayOrder,
      paywaySession?.tran_id,
      pushToast,
      returnOrderNumber,
      returnTranId,
      searchParams,
    ]
  );

  // Never trust redirect query params alone: always ask Laravel to verify PayWay server-side
  useEffect(() => {
    if (!isPayWayReturn || !returnOrderNumber || verifiedReturnRef.current) return;
    verifiedReturnRef.current = true;

    const verifyReturn = async () => {
      let resolvedOrder = activePayWayOrder;
      if (!resolvedOrder && user) {
        try {
          resolvedOrder = await orderApi.getOrderByNumber(returnOrderNumber);
          setActivePayWayOrder(resolvedOrder);
        } catch {
          // Guest verification authorization handled by verifyPayWayPayment
        }
      }
      await verifyPayWayStatus(resolvedOrder, returnTranId || undefined);
    };

    void verifyReturn();
  }, [activePayWayOrder, isPayWayReturn, returnOrderNumber, returnTranId, user, verifyPayWayStatus]);

  // Background verification polling ONLY while customer has opened ABA PayWay and status is pending
  useEffect(() => {
    if (!activePayWayOrder || !paywaySession || paywayStage !== 'pending') return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void verifyPayWayStatus(activePayWayOrder, paywaySession.tran_id, { silent: true });
    }, 5000);

    return () => window.clearInterval(timer);
  }, [activePayWayOrder, paywaySession, paywayStage, verifyPayWayStatus]);

  const checkoutMutation = useMutation({
    mutationFn: async (values: CheckoutFormValues) => {
      setCheckoutPrepareError(null);
      const useSaved =
        user && values.use_saved_address_id && values.use_saved_address_id !== 'new';

      const payload: CheckoutSubmissionPayload = {
        idempotency_key: idempotencyKey,
        items: items.map((item) => ({
          product_id: item.variant?.product?.id,
          product_variant_id: item.product_variant_id,
          quantity: item.quantity,
        })),
        customer_name: values.customer_name.trim(),
        customer_email: values.customer_email?.trim() || undefined,
        customer_phone: values.customer_phone?.trim() || undefined,
        payment_method: values.payment_method as PaymentMethodType,
        coupon_code: values.coupon_code?.trim().toUpperCase() || undefined,
        display_currency: usePreferencesStore.getState().currency,
        customer_notes: values.customer_notes?.trim() || undefined,
      };

      if (useSaved) {
        payload.address_id = Number(values.use_saved_address_id);
      } else {
        payload.shipping_address = {
          recipient_name: values.recipient_name!.trim(),
          recipient_phone: values.recipient_phone!.trim(),
          recipient_email: values.customer_email?.trim() || undefined,
          address_line_1: values.address_line_1!.trim(),
          address_line_2: values.address_line_2?.trim() || undefined,
          commune: values.commune?.trim() || undefined,
          district: values.district?.trim() || undefined,
          city_province: values.city_province!.trim(),
          country: 'Cambodia',
          delivery_notes: values.delivery_notes?.trim() || undefined,
        };
      }

      return checkoutApi.submitCheckout(payload);
    },
    onSuccess: (createdOrder) => {
      sessionStorage.removeItem('novatrend_coupon_code');
      sessionStorage.setItem(
        `novatrend_order_${createdOrder.order_number}`,
        JSON.stringify(sanitizeOrderForStorage(createdOrder))
      );
      queryClient.invalidateQueries({ queryKey: ['cart'] });

      if (createdOrder.payment_method === 'aba_payway') {
        const instructions = extractPayWayInstructions(createdOrder);

        setActivePayWayOrder(createdOrder);

        if (!instructions?.form_fields?.hash) {
          setPaywayStage('error');
          setPaywayErrorMessage(
            'Laravel did not return signed ABA PayWay checkout fields. Check merchant-profile configuration with ABA PayWay support.'
          );
          return;
        }

        setPaywaySession(instructions);
        setPaywayStage('ready');
        setPaywayErrorMessage(null);
        if (typeof orderReviewRef.current?.scrollIntoView === 'function') {
          orderReviewRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        pushToast({
          type: 'info',
          title: `Order ${createdOrder.order_number} prepared. Click "Open ABA PayWay Checkout" to pay.`,
        });
        return;
      }

      pushToast({
        type: 'success',
        title: `Order ${createdOrder.order_number} confirmed`,
      });
      navigate(`/order-success/${createdOrder.order_number}`);
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err);
      setCheckoutPrepareError(msg);
      pushToast({
        type: 'error',
        title: 'Checkout preparation failed',
        description: msg,
      });
    },
  });

  if (!cartLoading && items.length === 0 && !activePayWayOrder && !returnOrderNumber) {
    return (
      <div className="py-12">
        <PageMeta title={t.checkout.title} />
        <Container>
          <EmptyState
            title={t.cart.emptyTitle}
            description={t.cart.emptyDesc}
            action={
              <Link
                to="/shop"
                className="inline-block rounded-full bg-[#164A36] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
              >
                {t.cart.continueShopping}
              </Link>
            }
          />
        </Container>
      </div>
    );
  }

  const handleLaunchPayWay = () => {
    setPaywayErrorMessage(null);
    const launched = invokeCheckout();
    if (launched) {
      setPaywayStage('pending');
    } else {
      setPaywayStage('error');
      setPaywayErrorMessage(
        pluginError || 'ABA PayWay checkout plugin failed to load. Please retry loading.'
      );
    }
  };

  const handleRetryPrepare = async () => {
    if (!activePayWayOrder) return;
    setPaywayStage('verifying');
    setPaywayErrorMessage(null);
    try {
      const freshSession = await checkoutApi.preparePayWayCheckout({
        order_number: activePayWayOrder.order_number,
        email: activePayWayOrder.customer.email ?? undefined,
        phone: activePayWayOrder.customer.phone ?? undefined,
      });
      setPaywaySession(freshSession);
      setPaywayStage('ready');
    } catch (err) {
      setPaywayStage('error');
      setPaywayErrorMessage(extractApiErrorMessage(err));
    }
  };

  const isInlinePayWayMode = Boolean(paywaySession && activePayWayOrder);

  const reviewSubtotal = activePayWayOrder
    ? formatPrice(activePayWayOrder.financials.subtotal)
    : formatPrice(cart?.pricing ?? cart?.subtotal);
  const reviewDiscount = activePayWayOrder
    ? Number(activePayWayOrder.financials.discount_total)
    : 0;
  const reviewShipping = activePayWayOrder
    ? formatPrice(activePayWayOrder.financials.shipping_fee)
    : formatPrice('2.00');
  const reviewGrandTotal = activePayWayOrder
    ? formatPrice(activePayWayOrder.financials.grand_total)
    : formatPrice((Number(cart?.subtotal ?? 0) + 2).toFixed(2));

  return (
    <div className="bg-white py-5 sm:py-8">
      <PageMeta title={t.checkout.title} />

      <Container>
        <Breadcrumbs
          items={[
            { label: t.cart.title, href: '/cart' },
            { label: t.checkout.title },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EAE7] pb-4">
          <h1 className="text-xl font-medium tracking-[-0.02em] text-[#111111] sm:text-2xl">
            {t.checkout.title}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F6F3] px-3 py-1 text-xs font-medium text-[#164A36]">
            <Lock className="h-3.5 w-3.5" />
            <span>FEFO Transactional Stock Reservation</span>
          </span>
        </div>

        {/* Preparing / Checkout Validation Error Banner */}
        {checkoutMutation.isPending && (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#164A36]/25 bg-[#F1F6F3] px-4 py-3 text-xs font-medium text-[#164A36]"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              Recalculating totals from catalog, reserving stock, and preparing signed checkout...
            </span>
          </div>
        )}

        {checkoutPrepareError && !isInlinePayWayMode && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-xs text-[#111111]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
            <div>
              <p className="font-semibold text-[#B91C1C]">Unable to prepare checkout</p>
              <p className="mt-0.5">{checkoutPrepareError}</p>
            </div>
          </div>
        )}

        {/* Standalone fallback ONLY when returning via external PayWay redirect without cart context */}
        {isPayWayReturn && activePayWayOrder && items.length === 0 && (
          paywaySession ? (
            <PayWayHostedPanel
              order={activePayWayOrder}
              session={paywaySession}
              stage={paywayStage}
              verificationResult={paywayVerification}
              errorMessage={paywayErrorMessage}
              pluginStatus={pluginStatus}
              pluginError={pluginError}
              onLaunchPayWay={handleLaunchPayWay}
              onVerifyStatus={() =>
                void verifyPayWayStatus(activePayWayOrder, paywaySession.tran_id)
              }
              onRetryPrepare={() => void handleRetryPrepare()}
              onReloadPlugin={() => void reloadPlugin()}
            />
          ) : (
            <section
              aria-label="ABA PayWay Verification Status"
              className="mx-auto mt-6 max-w-2xl rounded-xl border border-[#E7EAE7] bg-white p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EAE7] pb-4">
                <div>
                  <h2 className="text-lg font-medium text-[#111111]">
                    Order {activePayWayOrder.order_number}
                  </h2>
                  <p className="mt-0.5 font-mono text-xs text-[#5F665F]">
                    Ref: {returnTranId || activePayWayOrder.payments?.[0]?.provider_reference}
                  </p>
                </div>
                <span className="text-base font-semibold text-[#111111]">
                  ${activePayWayOrder.financials.grand_total} {activePayWayOrder.financials.currency}
                </span>
              </div>

              <div role="status" aria-live="polite" className="mt-4 text-xs text-[#111111]">
                {paywayStage === 'approved' ? (
                  <p className="font-semibold text-[#164A36]">
                    Payment Approved &amp; Verified Server-Side
                  </p>
                ) : paywayStage === 'declined' || paywayStage === 'cancelled' || paywayStage === 'error' ? (
                  <p className="font-semibold text-[#B91C1C]">
                    {paywayErrorMessage || 'Payment verification failed. Check merchant-profile configuration with ABA PayWay support.'}
                  </p>
                ) : (
                  <p className="font-medium text-[#164A36]">
                    {paywayStage === 'verifying'
                      ? 'Verifying payment status with Laravel & ABA PayWay...'
                      : 'Awaiting Payment Completion'}
                  </p>
                )}
              </div>

              {paywayStage !== 'approved' && (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => void verifyPayWayStatus(activePayWayOrder, returnTranId || undefined)}
                    className="inline-flex h-10 items-center rounded-full border border-[#164A36] bg-white px-5 text-xs font-medium uppercase tracking-[0.1em] text-[#164A36] hover:bg-[#F1F6F3]"
                  >
                    Verify Payment Status
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRetryPrepare()}
                    className="inline-flex h-10 items-center rounded-full bg-[#164A36] px-5 text-xs font-medium uppercase tracking-[0.1em] text-white hover:bg-[#103D2D]"
                  >
                    Prepare ABA PayWay Session
                  </button>
                </div>
              )}
            </section>
          )
        )}

        {!(isPayWayReturn && activePayWayOrder && items.length === 0) && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Customer Form (Steps 1 to 4) */}
            <form
              id="novatrend-checkout-form"
              onSubmit={handleSubmit((values) => checkoutMutation.mutate(values))}
              className="space-y-6 lg:col-span-7"
              noValidate
            >
              {activePayWayOrder && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#164A36]/25 bg-[#F1F6F3] px-5 py-3.5 text-xs text-[#164A36]">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      Order <strong className="font-mono">{activePayWayOrder.order_number}</strong>{' '}
                      is reserved. Complete payment inside <strong>5. Order Review</strong>.
                    </span>
                  </div>
                  <span className="hidden rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#164A36] sm:inline-block">
                    Reserved
                  </span>
                </div>
              )}

              <fieldset
                disabled={isInlinePayWayMode || checkoutMutation.isPending}
                className="space-y-6 disabled:opacity-80"
              >
                {/* STEP 1: CUSTOMER CONTACT INFORMATION */}
                <section className="rounded-2xl border border-[#E7EAE7] bg-white p-6 shadow-[0_10px_28px_-24px_rgba(17,17,17,0.2)]">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                    {t.checkout.step1}
                  </h2>
                  <p className="mt-1 text-xs text-[#5F665F]">{t.checkout.contactHint}</p>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <FormField
                        label={t.checkout.fullName}
                        htmlFor="chk-customer-name"
                        required
                        error={errors.customer_name?.message}
                      >
                        <Input
                          id="chk-customer-name"
                          placeholder="Sophea Chan"
                          {...register('customer_name')}
                        />
                      </FormField>
                    </div>

                    <FormField
                      label={t.checkout.phone}
                      htmlFor="chk-customer-phone"
                      error={errors.customer_phone?.message}
                    >
                      <Input
                        id="chk-customer-phone"
                        type="tel"
                        placeholder="+855 12 888 999"
                        {...register('customer_phone')}
                      />
                    </FormField>

                    <FormField
                      label={t.checkout.email}
                      htmlFor="chk-customer-email"
                      error={errors.customer_email?.message}
                    >
                      <Input
                        id="chk-customer-email"
                        type="email"
                        placeholder="sophea@example.com"
                        {...register('customer_email')}
                      />
                    </FormField>
                  </div>
                </section>

                {/* STEP 2: DELIVERY ADDRESS */}
                <section className="rounded-2xl border border-[#E7EAE7] bg-white p-6 shadow-[0_10px_28px_-24px_rgba(17,17,17,0.2)]">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                    {t.checkout.step2}
                  </h2>

                  {user && savedAddresses.length > 0 && (
                    <div className="mt-4 space-y-2.5">
                      <p className="text-xs font-medium text-[#5F665F]">
                        {t.checkout.savedAddresses}
                      </p>
                      {savedAddresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-xs transition-all ${
                            selectedAddressMode === String(addr.id)
                              ? 'border-[#164A36] bg-[#F1F6F3]'
                              : 'border-[#E7EAE7] bg-white hover:border-[#164A36]/50'
                          }`}
                        >
                          <input
                            type="radio"
                            value={String(addr.id)}
                            {...register('use_saved_address_id')}
                            className="mt-0.5 accent-[#164A36]"
                          />
                          <div>
                            <p className="font-medium text-[#111111]">
                              {addr.label} — {addr.recipient_name} ({addr.recipient_phone})
                            </p>
                            <p className="mt-0.5 text-[#5F665F]">
                              {addr.address_line_1}, {addr.commune} {addr.district},{' '}
                              {addr.city_province}
                            </p>
                          </div>
                        </label>
                      ))}

                      <label
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-xs font-medium transition-all ${
                          selectedAddressMode === 'new'
                            ? 'border-[#164A36] bg-[#F1F6F3]'
                            : 'border-[#E7EAE7] bg-white hover:border-[#164A36]/50'
                        }`}
                      >
                        <input
                          type="radio"
                          value="new"
                          {...register('use_saved_address_id')}
                          className="accent-[#164A36]"
                        />
                        <span>{t.checkout.useNewAddress}</span>
                      </label>
                    </div>
                  )}

                  {(!user || savedAddresses.length === 0 || selectedAddressMode === 'new') && (
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        label={t.checkout.recipientName}
                        htmlFor="chk-recipient-name"
                        required
                        error={errors.recipient_name?.message}
                      >
                        <Input
                          id="chk-recipient-name"
                          placeholder="Recipient full name"
                          {...register('recipient_name')}
                        />
                      </FormField>

                      <FormField
                        label={t.checkout.recipientPhone}
                        htmlFor="chk-recipient-phone"
                        required
                        error={errors.recipient_phone?.message}
                      >
                        <Input
                          id="chk-recipient-phone"
                          type="tel"
                          placeholder="+855 12 888 999"
                          {...register('recipient_phone')}
                        />
                      </FormField>

                      <FormField
                        label={t.checkout.cityProvince}
                        htmlFor="chk-province"
                        required
                        error={errors.city_province?.message}
                      >
                        <Select id="chk-province" {...register('city_province')}>
                          {CAMBODIA_PROVINCES.map((prov) => (
                            <option key={prov} value={prov}>
                              {prov}
                            </option>
                          ))}
                        </Select>
                      </FormField>

                      <FormField label={t.checkout.district} htmlFor="chk-district">
                        <Input
                          id="chk-district"
                          placeholder="e.g. Chamkarmon"
                          {...register('district')}
                        />
                      </FormField>

                      <FormField label={t.checkout.commune} htmlFor="chk-commune">
                        <Input
                          id="chk-commune"
                          placeholder="e.g. Boeung Keng Kang 1"
                          {...register('commune')}
                        />
                      </FormField>

                      <FormField
                        label={t.checkout.addressLine1}
                        htmlFor="chk-line1"
                        required
                        error={errors.address_line_1?.message}
                      >
                        <Input
                          id="chk-line1"
                          placeholder="House / Condo #, Street #"
                          {...register('address_line_1')}
                        />
                      </FormField>

                      <div className="sm:col-span-2">
                        <FormField label={t.checkout.addressLine2} htmlFor="chk-line2">
                          <Input
                            id="chk-line2"
                            placeholder="Landmark or building details"
                            {...register('address_line_2')}
                          />
                        </FormField>
                      </div>

                      <div className="sm:col-span-2">
                        <FormField label={t.checkout.deliveryNotes} htmlFor="chk-delivery-notes">
                          <Textarea
                            id="chk-delivery-notes"
                            rows={2}
                            placeholder="Gate code or preferred delivery hours"
                            {...register('delivery_notes')}
                          />
                        </FormField>
                      </div>
                    </div>
                  )}
                </section>

                {/* STEP 3: DELIVERY OPTION */}
                <section className="rounded-2xl border border-[#E7EAE7] bg-white p-6 shadow-[0_10px_28px_-24px_rgba(17,17,17,0.2)]">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                    {t.checkout.step3}
                  </h2>
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-[#164A36] bg-[#F1F6F3] p-4">
                    <div>
                      <p className="text-sm font-medium text-[#111111]">
                        {t.checkout.standardDeliveryTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5F665F]">
                        {t.checkout.standardDeliveryDesc}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-[#164A36]">
                      {formatPrice('2.00')}
                    </span>
                  </div>
                </section>

                {/* STEP 4: PAYMENT METHOD (ABA PayWay & COD Only) */}
                <section className="rounded-2xl border border-[#E7EAE7] bg-white p-6 shadow-[0_10px_28px_-24px_rgba(17,17,17,0.2)]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                      {t.checkout.step4}
                    </h2>
                    <span className="text-[11px] font-medium text-[#5F665F]">
                      Hosted Gateway Checkout
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label
                      className={`group relative flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-all duration-200 ${
                        selectedPaymentMethod === 'aba_payway'
                          ? 'border-[#164A36] bg-[#F1F6F3] shadow-[0_10px_24px_-16px_rgba(22,74,54,0.45)]'
                          : 'border-[#E7EAE7] bg-white hover:border-[#164A36]/50 hover:bg-[#FAFBFA]'
                      }`}
                    >
                      <input
                        type="radio"
                        value="aba_payway"
                        {...register('payment_method')}
                        className="mt-1 accent-[#164A36]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-[#004466]" />
                            <span className="text-xs font-semibold text-[#111111]">
                              {t.checkout.paymentAba}
                            </span>
                          </div>
                          <span
                            aria-hidden="true"
                            className="inline-flex items-center rounded bg-[#004466] px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.06em] text-white"
                          >
                            ABA<span className="text-[#E1232E]">&apos;</span>
                            <span className="ml-0.5 text-[#00B2E3]">PAYWAY</span>
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-[#5F665F]">
                          {t.checkout.paymentAbaDesc}
                        </p>
                      </div>
                    </label>

                    <label
                      className={`group relative flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-all duration-200 ${
                        selectedPaymentMethod === 'cod'
                          ? 'border-[#164A36] bg-[#F1F6F3] shadow-[0_10px_24px_-16px_rgba(22,74,54,0.45)]'
                          : 'border-[#E7EAE7] bg-white hover:border-[#164A36]/50 hover:bg-[#FAFBFA]'
                      }`}
                    >
                      <input
                        type="radio"
                        value="cod"
                        {...register('payment_method')}
                        className="mt-1 accent-[#164A36]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2">
                            <Banknote className="h-4 w-4 text-[#164A36]" />
                            <span className="text-xs font-semibold text-[#111111]">
                              {t.checkout.paymentCod}
                            </span>
                          </div>
                          <span className="rounded bg-[#164A36]/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#164A36]">
                            USD CASH
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-[#5F665F]">
                          {t.checkout.paymentCodDesc}
                        </p>
                      </div>
                    </label>
                  </div>
                </section>
              </fieldset>
            </form>

            {/* Right Column: Step 5 — Order Review & Inline Hosted ABA PayWay Launch */}
            <aside className="lg:col-span-5" ref={orderReviewRef}>
              <div className="sticky top-28 rounded-2xl border border-[#E7EAE7] bg-[#FAFBFA] p-6 shadow-[0_18px_42px_-26px_rgba(17,17,17,0.2)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                    {t.checkout.step5}
                  </h2>
                  {activePayWayOrder ? (
                    <span className="rounded-full bg-[#164A36]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#164A36]">
                      {activePayWayOrder.order_number}
                    </span>
                  ) : (
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#5F665F] ring-1 ring-[#E7EAE7]">
                      {items.length} {items.length === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>

                {(activePayWayOrder ? activePayWayOrder.items.length > 0 : items.length > 0) && (
                  <div className="mt-4 divide-y divide-[#E7EAE7] border-y border-[#E7EAE7] py-2">
                    {activePayWayOrder
                      ? activePayWayOrder.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between py-2.5 text-xs"
                          >
                            <div className="pr-3">
                              <p className="font-medium text-[#111111]">
                                {cleanCatalogLabel(item.product_name)}
                              </p>
                              <p className="mt-0.5 text-[#5F665F]">
                                {cleanCatalogLabel(item.variant_name)} × {item.quantity}
                              </p>
                            </div>
                            <span className="font-semibold text-[#111111]">
                              {formatPrice(item.line_total)}
                            </span>
                          </div>
                        ))
                      : items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between py-2.5 text-xs"
                          >
                            <div className="pr-3">
                              <p className="font-medium text-[#111111]">
                                {cleanCatalogLabel(
                                  item.variant?.product?.name ??
                                    `Variant #${item.product_variant_id}`
                                )}
                              </p>
                              <p className="mt-0.5 text-[#5F665F]">
                                {cleanCatalogLabel(item.variant?.variant_name)} × {item.quantity}
                              </p>
                            </div>
                            <span className="font-semibold text-[#111111]">
                              {formatPrice(item.line_pricing ?? item.line_total)}
                            </span>
                          </div>
                        ))}
                  </div>
                )}

                {!isInlinePayWayMode && (
                  <div className="mt-4">
                    <FormField label={t.cart.couponCode} htmlFor="chk-coupon">
                      <Input
                        id="chk-coupon"
                        form="novatrend-checkout-form"
                        placeholder="WELCOME10"
                        className="uppercase bg-white"
                        {...register('coupon_code')}
                      />
                    </FormField>
                  </div>
                )}

                <dl className="mt-4 space-y-2 border-t border-[#E7EAE7] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#5F665F]">{t.cart.subtotal}</dt>
                    <dd className="font-medium text-[#111111]">{reviewSubtotal}</dd>
                  </div>
                  {reviewDiscount > 0 && activePayWayOrder && (
                    <div className="flex justify-between">
                      <dt className="text-[#5F665F]">Promotional Discount</dt>
                      <dd className="font-medium text-[#164A36]">
                        -{formatPrice(activePayWayOrder.financials.discount_total)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-[#5F665F]">{t.cart.estimatedShipping}</dt>
                    <dd className="font-medium text-[#111111]">{reviewShipping}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E7EAE7] pt-2.5 text-sm font-semibold text-[#111111]">
                    <dt>{activePayWayOrder ? 'Authoritative Total' : 'Estimated Total'}</dt>
                    <dd>{reviewGrandTotal}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5F665F]">Currency</dt>
                    <dd className="font-semibold text-[#164A36]">{currency} ($)</dd>
                  </div>
                </dl>

                {/* Hosted ABA PayWay Plugin Panel rendered directly inside Step 5 (never leaves /checkout) */}
                {isInlinePayWayMode ? (
                  <PayWayHostedPanel
                    compact
                    order={activePayWayOrder!}
                    session={paywaySession!}
                    stage={paywayStage}
                    verificationResult={paywayVerification}
                    errorMessage={paywayErrorMessage}
                    pluginStatus={pluginStatus}
                    pluginError={pluginError}
                    onLaunchPayWay={handleLaunchPayWay}
                    onVerifyStatus={() =>
                      void verifyPayWayStatus(activePayWayOrder, paywaySession?.tran_id)
                    }
                    onRetryPrepare={() => void handleRetryPrepare()}
                    onReloadPlugin={() => void reloadPlugin()}
                  />
                ) : (
                  <button
                    type="submit"
                    form="novatrend-checkout-form"
                    disabled={checkoutMutation.isPending}
                    className="mt-5 flex h-11 w-full items-center justify-center rounded-full bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D] disabled:opacity-60"
                  >
                    {checkoutMutation.isPending ? t.checkout.placingOrder : t.checkout.placeOrder}
                  </button>
                )}

                <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#5F665F]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                  <span>{t.cart.serverRecalcNotice}</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </Container>
    </div>
  );
}
