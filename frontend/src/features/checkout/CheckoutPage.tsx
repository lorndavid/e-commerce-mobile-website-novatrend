import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CheckCircle2,
  ChevronRight,
  Loader2,
  MapPin,
  AlertCircle,
  Truck,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import { EmptyState } from '../../components/feedback/EmptyState';
import {
  AbaPayWayBadgeIcon,
  CheckoutStepIndicator,
  type CheckoutFlowStep,
} from '../../components/checkout/AbaPayWayTrustBadges';
import { PayWayHostedPanel, type PayWayUiStage } from '../../components/checkout/PayWayHostedPanel';
import { cartApi } from '../../services/cart-api';
import { checkoutApi, type CheckoutSubmissionPayload } from '../../services/checkout-api';
import { orderApi } from '../../services/order-api';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useAuthStore } from '../../stores/auth-store';
import { usePreferencesStore } from '../../stores/preferences-store';
import { useToastStore } from '../../stores/toast-store';
import { useCurrency } from '../../hooks/useCurrency';
import { useTranslation } from '../../hooks/useTranslation';
import { usePayWayPlugin } from '../../hooks/usePayWayPlugin';
import { cleanCatalogLabel } from '../../utils/visuals';
import { recordRecentDeviceOrder } from '../../utils/recentOrders';
import { formatDisplayPrice } from '../../utils/currency';
import type {
  DeliveryProviderOption,
  OrderRecord,
  PaymentMethodType,
  PayWayCheckoutInstructions,
  PayWayVerificationResult,
} from '../../types/api';

const DEFAULT_DELIVERY_PROVIDERS: DeliveryProviderOption[] = [
  {
    id: 0,
    code: 'jnt_cambodia',
    name: 'J&T Express Cambodia',
    shipping_fee: '1.50',
    estimated_days: '1–2 business days',
    description: 'Doorstep parcel delivery across Phnom Penh & 25 provinces.',
  },
  {
    id: 0,
    code: 'vireak_buntham',
    name: 'Vireak Buntham Express',
    shipping_fee: '1.50',
    estimated_days: '1–3 business days',
    description: 'VET express branch pickup & nationwide courier delivery.',
  },
];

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
    customer_phone: z.string().optional().or(z.literal('')),
    customer_email: z.string().email('Enter a valid email').optional().or(z.literal('')),
    use_saved_address_id: z.string().optional(),
    city_province: z.string().optional(),
    address_line_1: z.string().optional(),
    delivery_notes: z.string().optional(),
    delivery_provider_code: z.string().min(1),
    payment_method: z.enum(['aba_payway', 'cod']),
    coupon_code: z.string().optional(),
  })
  .refine((data) => Boolean(data.customer_phone?.trim() || data.customer_email?.trim()), {
    message: 'Phone number or email is required',
    path: ['customer_phone'],
  })
  .superRefine((data, ctx) => {
    if (!data.use_saved_address_id || data.use_saved_address_id === 'new') {
      if (!data.customer_phone?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Phone number is required for delivery',
          path: ['customer_phone'],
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
 * Strips signed gateway form fields (such as merchant_id) before caching in sessionStorage
 * so PayWay credentials never live in browser storage.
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
  const { formatPrice } = useCurrency();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const orderSummaryRef = useRef<HTMLDivElement | null>(null);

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
  const [isClosingPayWay, setIsClosingPayWay] = useState(false);
  const exchangeRate = usePreferencesStore((s) => s.exchangeRate);
  const [showPromoField, setShowPromoField] = useState(() =>
    Boolean(sessionStorage.getItem('novatrend_coupon_code'))
  );
  const [showDeliveryNote, setShowDeliveryNote] = useState(false);

  const verifiedReturnRef = useRef(false);
  const verifyingInFlightRef = useRef(false);
  const recoveryAttemptedRef = useRef(false);
  // Only armed by explicit submit click — never set on initial page load or redirect return
  const pendingClickLaunchRef = useRef(false);
  const approvalRedirectTimerRef = useRef<number | null>(null);

  const { data: cart, isLoading: cartLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartApi.getCart(),
  });

  const { data: savedAddresses = [] } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: () => checkoutApi.getAddresses(),
    enabled: Boolean(user),
  });

  const { data: apiDeliveryProviders } = useQuery({
    queryKey: ['public-delivery-providers'],
    queryFn: async () => {
      if (typeof productApi.getDeliveryProviders !== 'function') {
        return DEFAULT_DELIVERY_PROVIDERS;
      }
      const list = await productApi.getDeliveryProviders();
      return list.length > 0 ? list : DEFAULT_DELIVERY_PROVIDERS;
    },
    staleTime: 60_000,
    retry: false,
  });

  const deliveryProviders =
    apiDeliveryProviders && apiDeliveryProviders.length > 0
      ? apiDeliveryProviders
      : DEFAULT_DELIVERY_PROVIDERS;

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
      customer_phone: user?.phone ?? activePayWayOrder?.customer.phone ?? '',
      customer_email: user?.email ?? activePayWayOrder?.customer.email ?? '',
      use_saved_address_id: 'new',
      city_province: activePayWayOrder?.shipping_address.city_province ?? 'Phnom Penh',
      address_line_1: activePayWayOrder?.shipping_address.address_line_1 ?? '',
      delivery_notes: '',
      delivery_provider_code:
        activePayWayOrder?.delivery_provider?.code ?? 'jnt_cambodia',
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
  const selectedCourierCode = watch('delivery_provider_code');
  const selectedPaymentMethod = watch('payment_method');
  const watchedName = watch('customer_name');
  const watchedPhone = watch('customer_phone');
  const watchedAddress = watch('address_line_1');

  const selectedCourier =
    deliveryProviders.find((p) => p.code === selectedCourierCode) ??
    deliveryProviders[0] ??
    DEFAULT_DELIVERY_PROVIDERS[0];

  const { pluginStatus, pluginError, reloadPlugin, ensurePluginReady, invokeCheckout } =
    usePayWayPlugin(
      selectedPaymentMethod === 'aba_payway' || Boolean(paywaySession) || Boolean(activePayWayOrder)
    );

  const items = cart?.items ?? [];

  useEffect(() => {
    if (selectedPaymentMethod === 'aba_payway' && typeof checkoutApi.getAbaExchangeRate === 'function') {
      void checkoutApi.getAbaExchangeRate().catch(() => {});
    }
  }, [selectedPaymentMethod]);

  useEffect(() => {
    return () => {
      if (approvalRedirectTimerRef.current !== null) {
        window.clearTimeout(approvalRedirectTimerRef.current);
      }
    };
  }, []);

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
          setPaywayErrorMessage(null);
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
          pushToast({ type: 'success', title: 'Payment approved and verified' });
          void queryClient.invalidateQueries({ queryKey: ['cart'] });
          void queryClient.refetchQueries({ queryKey: ['cart'] });
          void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
          void queryClient.invalidateQueries({ queryKey: ['orders'] });
          if (approvalRedirectTimerRef.current === null) {
            approvalRedirectTimerRef.current = window.setTimeout(() => {
              navigate(`/order-success/${targetOrderNum}`, { replace: true });
            }, 650);
          }
        } else if (res.state === 'declined') {
          setPaywayStage('declined');
          setPaywayErrorMessage(res.message);
        } else if (res.state === 'cancelled') {
          setPaywayStage('cancelled');
          setPaywayErrorMessage(res.message);
        } else if (searchParams.get('payway_cancel') === '1' && !options?.silent) {
          setPaywayStage('cancelled');
          setPaywayErrorMessage('Checkout was cancelled before payment completed.');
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
      navigate,
      pushToast,
      queryClient,
      returnOrderNumber,
      returnTranId,
      searchParams,
    ]
  );

  // Never trust redirect query params alone: always verify server-side through Laravel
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

  // Recover pending ABA PayWay order after page reload (when signed form_fields were stripped from sessionStorage)
  useEffect(() => {
    if (
      isPayWayReturn ||
      !returnOrderNumber ||
      paywaySession ||
      paywayStage === 'approved' ||
      recoveryAttemptedRef.current
    ) {
      return;
    }
    recoveryAttemptedRef.current = true;

    const recoverOrder = async () => {
      let resolvedOrder = activePayWayOrder;
      if (!resolvedOrder && user) {
        try {
          resolvedOrder = await orderApi.getOrderByNumber(returnOrderNumber);
          setActivePayWayOrder(resolvedOrder);
        } catch {
          return;
        }
      }
      if (!resolvedOrder || resolvedOrder.payment_method !== 'aba_payway') return;

      const verifyRes = await checkoutApi
        .verifyPayWayPayment({
          order_number: resolvedOrder.order_number,
          tran_id: returnTranId || resolvedOrder.payments?.[0]?.provider_reference || undefined,
          email: resolvedOrder.customer.email ?? undefined,
          phone: resolvedOrder.customer.phone ?? undefined,
        })
        .catch(() => null);

      if (verifyRes?.state === 'approved') {
        setPaywayVerification(verifyRes);
        setPaywayStage('approved');
        return;
      }

      try {
        const freshSession = await checkoutApi.preparePayWayCheckout({
          order_number: resolvedOrder.order_number,
          email: resolvedOrder.customer.email ?? undefined,
          phone: resolvedOrder.customer.phone ?? undefined,
        });
        setPaywaySession(freshSession);
        setPaywayStage(verifyRes?.state === 'cancelled' || verifyRes?.state === 'declined' ? verifyRes.state : 'pending');
      } catch (err) {
        setPaywayErrorMessage(cleanCatalogLabel(extractApiErrorMessage(err)));
      }
    };

    void recoverOrder();
  }, [
    activePayWayOrder,
    isPayWayReturn,
    paywaySession,
    paywayStage,
    returnOrderNumber,
    returnTranId,
    user,
  ]);

  // Background verification polling while payment is pending + immediate verify when returning to tab
  useEffect(() => {
    if (!activePayWayOrder || !paywaySession || paywayStage !== 'pending') return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void verifyPayWayStatus(activePayWayOrder, paywaySession.tran_id, { silent: true });
    }, 3000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void verifyPayWayStatus(activePayWayOrder, paywaySession.tran_id, { silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activePayWayOrder, paywaySession, paywayStage, verifyPayWayStatus]);

  const handleLaunchPayWay = useCallback(() => {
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
  }, [invokeCheckout, pluginError]);

  // When triggered by an explicit submit click and the plugin is loaded (or finishes loading),
  // auto-open ABA PayWay's hosted modal right after #aba_merchant_request commits to the DOM.
  useEffect(() => {
    if (!pendingClickLaunchRef.current) return;
    if (!paywaySession || isPayWayReturn) return;

    if (pluginStatus === 'ready') {
      pendingClickLaunchRef.current = false;
      handleLaunchPayWay();
    } else if (pluginStatus === 'error') {
      pendingClickLaunchRef.current = false;
      setPaywayStage('error');
      setPaywayErrorMessage(
        pluginError || 'ABA PayWay checkout plugin failed to load. Please retry.'
      );
    }
  }, [paywaySession, pluginStatus, pluginError, isPayWayReturn, handleLaunchPayWay]);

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
        delivery_provider_code: values.delivery_provider_code,
        delivery_provider_id:
          selectedCourier && selectedCourier.id > 0 ? selectedCourier.id : undefined,
        payment_method: values.payment_method as PaymentMethodType,
        coupon_code: values.coupon_code?.trim().toUpperCase() || undefined,
        display_currency: usePreferencesStore.getState().currency,
      };

      if (useSaved) {
        payload.address_id = Number(values.use_saved_address_id);
      } else {
        payload.shipping_address = {
          recipient_name: values.customer_name.trim(),
          recipient_phone: values.customer_phone!.trim(),
          recipient_email: values.customer_email?.trim() || undefined,
          address_line_1: values.address_line_1!.trim(),
          city_province: values.city_province!.trim(),
          country: 'Cambodia',
          delivery_notes: values.delivery_notes?.trim() || undefined,
        };
      }

      return checkoutApi.submitCheckout(payload);
    },
    onSuccess: (createdOrder, submittedValues) => {
      sessionStorage.removeItem('novatrend_coupon_code');
      sessionStorage.setItem(
        `novatrend_order_${createdOrder.order_number}`,
        JSON.stringify(sanitizeOrderForStorage(createdOrder))
      );
      recordRecentDeviceOrder({
        order_number: createdOrder.order_number,
        grand_total: createdOrder.financials.grand_total,
        placed_at: createdOrder.placed_at,
      });
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });

      if (createdOrder.payment_method === 'aba_payway') {
        const instructions = extractPayWayInstructions(createdOrder);
        setActivePayWayOrder(createdOrder);

        if (!instructions?.form_fields?.hash) {
          pendingClickLaunchRef.current = false;
          setPaywayStage('error');
          setPaywayErrorMessage(
            'Laravel did not return signed ABA PayWay checkout fields. Check merchant-profile configuration with ABA PayWay support.'
          );
          return;
        }

        setSearchParams(
          {
            order: createdOrder.order_number,
            ...(instructions.tran_id ? { tran_id: instructions.tran_id } : {}),
          },
          { replace: true }
        );
        pendingClickLaunchRef.current = submittedValues.payment_method === 'aba_payway';
        setPaywaySession(instructions);
        setPaywayStage('ready');
        setPaywayErrorMessage(null);
        return;
      }

      pendingClickLaunchRef.current = false;
      pushToast({
        type: 'success',
        title: `Order ${createdOrder.order_number} confirmed`,
      });
      navigate(`/order-success/${createdOrder.order_number}`);
    },
    onError: (err) => {
      pendingClickLaunchRef.current = false;
      const msg = cleanCatalogLabel(extractApiErrorMessage(err));
      setCheckoutPrepareError(msg);
      pushToast({
        type: 'error',
        title: 'Unable to prepare checkout',
        description: msg,
      });
    },
  });

  if (!cartLoading && items.length === 0 && !activePayWayOrder && !returnOrderNumber) {
    return (
      <div className="py-12">
        <PageMeta title={t.checkout.title} noindex canonicalPath="/checkout" />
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

  const handleRetryPrepare = async () => {
    if (!activePayWayOrder) return;
    setPaywayStage('verifying');
    setPaywayErrorMessage(null);
    try {
      if (pluginStatus === 'error' || pluginStatus === 'idle') {
        void reloadPlugin();
      }
      pendingClickLaunchRef.current = true;
      const freshSession = await checkoutApi.preparePayWayCheckout({
        order_number: activePayWayOrder.order_number,
        email: activePayWayOrder.customer.email ?? undefined,
        phone: activePayWayOrder.customer.phone ?? undefined,
      });
      setPaywaySession(freshSession);
      setPaywayStage('ready');
    } catch (err) {
      pendingClickLaunchRef.current = false;
      setPaywayStage('error');
      setPaywayErrorMessage(extractApiErrorMessage(err));
    }
  };

  const handleClosePayWaySession = async () => {
    if (!activePayWayOrder || typeof checkoutApi.closePayWayPayment !== 'function') return;
    setIsClosingPayWay(true);
    try {
      const res = await checkoutApi.closePayWayPayment({
        order_number: activePayWayOrder.order_number,
        tran_id: paywaySession?.tran_id,
        email: activePayWayOrder.customer.email ?? undefined,
        phone: activePayWayOrder.customer.phone ?? undefined,
      });
      setPaywayStage('cancelled');
      setPaywayErrorMessage(res.message || 'Payment session closed cleanly.');
      pushToast({ type: 'info', title: 'ABA PayWay session closed' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Unable to close session',
        description: extractApiErrorMessage(err),
      });
    } finally {
      setIsClosingPayWay(false);
    }
  };

  const isInlinePayWayMode = Boolean(activePayWayOrder && paywaySession);

  const hasShippingInfo = Boolean(
    watchedName?.trim() &&
      ((selectedAddressMode && selectedAddressMode !== 'new') ||
        (watchedPhone?.trim() && watchedAddress?.trim()))
  );

  const checkoutFlowStep: CheckoutFlowStep =
    isInlinePayWayMode || isPayWayReturn ? 3 : hasShippingInfo ? 2 : 1;

  const reviewSubtotal = activePayWayOrder
    ? formatPrice(activePayWayOrder.financials.subtotal)
    : formatPrice(cart?.pricing ?? cart?.subtotal);
  const reviewDiscount = activePayWayOrder
    ? Number(activePayWayOrder.financials.discount_total)
    : 0;
  const activeCourierName =
    activePayWayOrder?.delivery_provider?.name ?? selectedCourier.name;
  const shippingFeeNum = activePayWayOrder
    ? Number(activePayWayOrder.financials.shipping_fee)
    : Number(selectedCourier.shipping_fee || '1.50');
  const reviewShipping = formatPrice(shippingFeeNum.toFixed(2));
  const reviewGrandTotalNum = activePayWayOrder
    ? activePayWayOrder.financials.grand_total
    : (Number(cart?.subtotal ?? 0) + shippingFeeNum).toFixed(2);
  const reviewGrandTotal = formatPrice(reviewGrandTotalNum);
  const reviewKhrEstimate = formatDisplayPrice(reviewGrandTotalNum, 'KHR', exchangeRate);

  return (
    <div className="bg-white py-5 sm:py-8">
      <PageMeta title={t.checkout.title} noindex canonicalPath="/checkout" />

      <Container>
        <Breadcrumbs
          items={[
            { label: t.cart.title, href: '/cart' },
            { label: t.checkout.title },
          ]}
        />

        <div className="border-b border-[#E7EAE7] pb-4">
          <h1 className="text-xl font-medium tracking-[-0.02em] text-[#111111] sm:text-2xl">
            {t.checkout.title}
          </h1>
        </div>

        {/* Clean 3-Step Indicator: 1. Shipping -> 2. Payment -> 3. Complete */}
        <CheckoutStepIndicator
          currentStep={checkoutFlowStep}
          completed={paywayStage === 'approved'}
        />

        {!(isPayWayReturn && activePayWayOrder && items.length === 0) && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E7EAE7] bg-[#F7F9F7] px-4 py-3 lg:hidden">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#171B18]">
                {activePayWayOrder ? activePayWayOrder.items.length : items.length}{' '}
                {(activePayWayOrder ? activePayWayOrder.items.length : items.length) === 1
                  ? 'item'
                  : 'items'}{' '}
                in order
              </p>
              <p className="mt-0.5 text-xs text-[#626B64]">
                {selectedPaymentMethod === 'aba_payway'
                  ? 'Online gateway selected'
                  : 'Pay on delivery selected'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                orderSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="inline-flex min-h-[38px] shrink-0 items-center rounded-full border border-[#164A36]/25 bg-white px-3.5 text-xs font-semibold text-[#164A36]"
            >
              Order Summary ↓
            </button>
          </div>
        )}

        {checkoutMutation.isPending && (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#005A7C]/20 bg-[#F4FAFC] px-4 py-3 text-xs font-medium text-[#005A7C]"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.checkout.placingOrder}</span>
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

        {/* Standalone fallback ONLY when returning via external PayWay redirect without cart */}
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
              className="mx-auto mt-6 max-w-xl rounded-2xl border border-[#E7EAE7] bg-white p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#E7EAE7] pb-3.5">
                <div>
                  <h2 className="text-base font-semibold text-[#111111]">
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
                  <p className="font-medium text-[#005A7C]">
                    {paywayStage === 'verifying'
                      ? 'Verifying payment status with ABA PayWay...'
                      : 'Awaiting Payment Completion'}
                  </p>
                )}
              </div>

              {paywayStage !== 'approved' && (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => void verifyPayWayStatus(activePayWayOrder, returnTranId || undefined)}
                    className="inline-flex h-10 items-center rounded-full border border-[#005A7C] bg-white px-5 text-xs font-medium text-[#005A7C] hover:bg-[#F4FAFC]"
                  >
                    Verify Payment Status
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRetryPrepare()}
                    className="inline-flex h-10 items-center rounded-full bg-[#005A7C] px-5 text-xs font-medium text-white hover:bg-[#004466]"
                  >
                    Open ABA PayWay Checkout
                  </button>
                </div>
              )}
            </section>
          )
        )}

        {!(isPayWayReturn && activePayWayOrder && items.length === 0) && (
          <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12">
            {/* Left Column: Steps 1 & 2 */}
            <form
              id="novatrend-checkout-form"
              onSubmit={handleSubmit((values) => {
                if (values.payment_method === 'aba_payway') {
                  pendingClickLaunchRef.current = true;
                  if (pluginStatus === 'error' || pluginStatus === 'idle') {
                    void reloadPlugin();
                  } else {
                    void ensurePluginReady();
                  }
                } else {
                  pendingClickLaunchRef.current = false;
                }
                checkoutMutation.mutate(values);
              })}
              className="space-y-5 lg:col-span-7"
              noValidate
            >
              {/* STEP 1: SHIPPING DETAILS (Simple 4-field form, collapses to compact summary once reserved) */}
              {activePayWayOrder ? (
                <section className="rounded-2xl border border-[#164A36]/25 bg-[#F1F6F3]/75 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#164A36]">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Order {activePayWayOrder.order_number}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{activePayWayOrder.shipping_address.city_province}</span>
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#334155]">
                    {activePayWayOrder.customer.name} ·{' '}
                    {activePayWayOrder.shipping_address.recipient_phone} ·{' '}
                    {activePayWayOrder.shipping_address.address_line_1}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#164A36]">
                    <Truck className="h-3.5 w-3.5" />
                    <span>{activeCourierName}</span>
                  </p>
                </section>
              ) : (
                <section className="rounded-2xl border border-[#E7EAE7] bg-white p-4 shadow-[0_10px_28px_-24px_rgba(17,17,17,0.18)] sm:p-6">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#111111]">
                    {t.checkout.step1}
                  </h2>

                  {user && savedAddresses.length > 0 && (
                    <div className="mt-4 space-y-2">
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
                              {addr.address_line_1}, {addr.city_province}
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

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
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

                    <FormField
                      label={t.checkout.phone}
                      htmlFor="chk-customer-phone"
                      required={!user || savedAddresses.length === 0 || selectedAddressMode === 'new'}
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

                    {(!user || savedAddresses.length === 0 || selectedAddressMode === 'new') && (
                      <>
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

                        <div className="sm:col-span-2">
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
                        </div>

                        <div className="sm:col-span-2">
                          {showDeliveryNote ? (
                            <FormField label={t.checkout.deliveryNotes} htmlFor="chk-delivery-notes">
                              <Textarea
                                id="chk-delivery-notes"
                                rows={2}
                                placeholder="Preferred delivery hours or gate code"
                                {...register('delivery_notes')}
                              />
                            </FormField>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setShowDeliveryNote(true)}
                              className="text-xs font-medium text-[#5F665F] underline-offset-2 hover:text-[#111111] hover:underline"
                            >
                              + Add delivery note (optional)
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Courier Partner Picker ($1.50 — J&T Express Cambodia / Vireak Buntham Express) */}
                  <div className="mt-5 border-t border-[#E7EAE7] pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-[#171B18]">
                        {t.checkout.deliveryCourierTitle}
                      </h3>
                      <span className="text-[11px] text-[#626B64]">
                        {t.checkout.deliveryCourierHint}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {deliveryProviders.map((provider) => {
                        const isSelected = selectedCourier.code === provider.code;
                        return (
                          <label
                            key={provider.code}
                            className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                              isSelected
                                ? 'border-[#164A36] bg-[#F1F6F3] ring-1 ring-[#164A36]/20'
                                : 'border-[#E7EAE7] bg-white hover:border-[#164A36]/45'
                            }`}
                          >
                            <input
                              type="radio"
                              value={provider.code}
                              disabled={isInlinePayWayMode || checkoutMutation.isPending}
                              {...register('delivery_provider_code')}
                              className="sr-only"
                            />
                            <div className="flex min-w-0 items-start gap-2.5">
                              <span
                                className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                  isSelected
                                    ? 'bg-[#164A36] text-white'
                                    : 'bg-[#F7F9F7] text-[#626B64]'
                                }`}
                              >
                                <Truck className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold leading-snug text-[#171B18]">
                                  {provider.name}
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#626B64]">
                                  {provider.estimated_days}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                                isSelected
                                  ? 'bg-[#164A36] text-white'
                                  : 'bg-[#F1F4F1] text-[#171B18]'
                              }`}
                            >
                              {formatPrice(provider.shipping_fee)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {/* STEP 2: PAYMENT METHOD (ABA PayWay Hosted Checkout & COD) */}
              <section className="rounded-2xl border border-[#E7EAE7] bg-[#F8FAFC] p-4 shadow-[0_10px_28px_-24px_rgba(17,17,17,0.18)] sm:p-6">
                <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748B]">
                  {t.checkout.step2}
                </h2>

                <div className="mt-3.5 space-y-3">
                  <label
                    className={`group relative flex w-full items-center justify-between gap-4 rounded-2xl border bg-white px-4 py-3.5 transition-all duration-200 ${
                      isInlinePayWayMode || paywayStage === 'approved'
                        ? 'pointer-events-none opacity-80'
                        : 'cursor-pointer'
                    } ${
                      selectedPaymentMethod === 'aba_payway'
                        ? 'border-[#005A7C] ring-2 ring-[#005A7C]/12 shadow-[0_8px_24px_-8px_rgba(0,90,124,0.2)]'
                        : 'border-[#E8ECF2] shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <input
                      type="radio"
                      value="aba_payway"
                      disabled={isInlinePayWayMode || checkoutMutation.isPending}
                      {...register('payment_method')}
                      className="sr-only"
                    />
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <AbaPayWayBadgeIcon className="h-11 w-11" />
                      <div className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold leading-snug text-[#0F172A]">
                          {t.checkout.paymentAba}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-[#64748B]">
                          {t.checkout.paymentAbaDesc}
                        </span>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] transition-colors ${
                        selectedPaymentMethod === 'aba_payway'
                          ? 'bg-[#005A7C] text-white'
                          : 'bg-[#EEF2F6] text-[#64748B]'
                      }`}
                    >
                      <ChevronRight className="h-4 w-4 stroke-[2.25]" />
                    </span>
                  </label>

                  <label
                    className={`group relative flex w-full items-center justify-between gap-4 rounded-2xl border bg-white px-4 py-3.5 transition-all duration-200 ${
                      isInlinePayWayMode
                        ? 'cursor-not-allowed opacity-50'
                        : 'cursor-pointer'
                    } ${
                      selectedPaymentMethod === 'cod'
                        ? 'border-[#164A36] ring-2 ring-[#164A36]/12 shadow-[0_8px_24px_-8px_rgba(22,74,54,0.2)]'
                        : 'border-[#E8ECF2] shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <input
                      type="radio"
                      value="cod"
                      disabled={isInlinePayWayMode || checkoutMutation.isPending}
                      {...register('payment_method')}
                      className="sr-only"
                    />
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] bg-[#EEF5F1] text-[#164A36]"
                      >
                        <Banknote className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold leading-snug text-[#0F172A]">
                          {t.checkout.paymentCod}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-[#64748B]">
                          {t.checkout.paymentCodDesc}
                        </span>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] transition-colors ${
                        selectedPaymentMethod === 'cod'
                          ? 'bg-[#164A36] text-white'
                          : 'bg-[#EEF2F6] text-[#64748B]'
                      }`}
                    >
                      <ChevronRight className="h-4 w-4 stroke-[2.25]" />
                    </span>
                  </label>
                </div>
              </section>
            </form>

            {/* Right Column: Step 3 — Order Summary & ABA PayWay Launch */}
            <aside className="lg:col-span-5" ref={orderSummaryRef}>
              <div className="sticky top-28 rounded-2xl border border-[#E7EAE7] bg-[#FAFBFA] p-5 shadow-[0_18px_42px_-26px_rgba(17,17,17,0.2)] sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#111111]">
                    {t.checkout.step3}
                  </h2>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#5F665F] ring-1 ring-[#E7EAE7]">
                    {(() => {
                      const count = activePayWayOrder ? activePayWayOrder.items.length : items.length;
                      return `${count} ${count === 1 ? 'item' : 'items'}`;
                    })()}
                  </span>
                </div>

                {(activePayWayOrder ? activePayWayOrder.items.length > 0 : items.length > 0) && (
                  <div className="mt-4 divide-y divide-[#E7EAE7] border-y border-[#E7EAE7] py-1.5">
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
                  <div className="mt-3">
                    {showPromoField ? (
                      <FormField label={t.cart.couponCode} htmlFor="chk-coupon">
                        <Input
                          id="chk-coupon"
                          form="novatrend-checkout-form"
                          placeholder="WELCOME10"
                          className="bg-white uppercase"
                          {...register('coupon_code')}
                        />
                      </FormField>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowPromoField(true)}
                        className="text-xs font-medium text-[#5F665F] underline-offset-2 hover:text-[#111111] hover:underline"
                      >
                        + Add promo code
                      </button>
                    )}
                  </div>
                )}

                <dl className="mt-4 space-y-2 border-t border-[#E7EAE7] pt-3.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#5F665F]">{t.cart.subtotal}</dt>
                    <dd className="font-medium text-[#111111]">{reviewSubtotal}</dd>
                  </div>
                  {reviewDiscount > 0 && activePayWayOrder && (
                    <div className="flex justify-between">
                      <dt className="text-[#5F665F]">Discount</dt>
                      <dd className="font-medium text-[#164A36]">
                        -{formatPrice(activePayWayOrder.financials.discount_total)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5F665F]">Delivery ({activeCourierName})</dt>
                    <dd className="shrink-0 font-medium text-[#111111]">{reviewShipping}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E7EAE7] pt-2.5 text-sm font-semibold text-[#111111]">
                    <dt>Total</dt>
                    <dd>{reviewGrandTotal}</dd>
                  </div>
                  {selectedPaymentMethod === 'aba_payway' && (
                    <div className="flex justify-between text-[11px] text-[#626B64]">
                      <dt>ABA Exchange Reference</dt>
                      <dd className="tabular-nums">
                        $1 = {Math.round(Number(exchangeRate) || 4100).toLocaleString()} ៛ ({reviewKhrEstimate})
                      </dd>
                    </div>
                  )}
                </dl>

                {isInlinePayWayMode ? (
                  <PayWayHostedPanel
                    compact
                    hideLaunchPrompt={
                      !isPayWayReturn && paywayStage === 'ready' && pluginStatus !== 'error'
                    }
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
                    onCloseTransaction={() => void handleClosePayWaySession()}
                    isClosingTransaction={isClosingPayWay}
                  />
                ) : (
                  <button
                    type="submit"
                    form="novatrend-checkout-form"
                    disabled={checkoutMutation.isPending}
                    className={`mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold tracking-[0.04em] text-white shadow-sm transition-colors disabled:opacity-60 sm:h-11 sm:text-xs ${
                      selectedPaymentMethod === 'cod'
                        ? 'bg-[#164A36] hover:bg-[#103D2D]'
                        : 'bg-[#005A7C] hover:bg-[#004466]'
                    }`}
                  >
                    {checkoutMutation.isPending
                      ? t.checkout.placingOrder
                      : selectedPaymentMethod === 'aba_payway'
                      ? 'Pay with ABA PayWay'
                      : t.checkout.placeOrder}
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}
      </Container>
    </div>
  );
}
