import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  CreditCard,
  QrCode,
  Building2,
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
    payment_method: z.enum(['aba_payway', 'bakong_khqr', 'bank_transfer', 'cod']),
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

function extractPayWayInstructions(order: OrderRecord | null | undefined): PayWayCheckoutInstructions | null {
  const raw = order?.payments?.[0]?.payment_instructions;
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as unknown as Partial<PayWayCheckoutInstructions>;
  if (typeof candidate.purchase_url === 'string' && candidate.form_fields && typeof candidate.form_fields === 'object') {
    return candidate as PayWayCheckoutInstructions;
  }
  return null;
}

export function CheckoutPage() {
  const { t } = useTranslation();
  const { formatPrice, currency } = useCurrency();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [idempotencyKey] = useState(
    () => `nt-chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const returnOrderNumber = searchParams.get('order') ?? '';
  const returnTranId = searchParams.get('tran_id') ?? '';
  const isPayWayReturn = searchParams.get('payway_return') === '1' || searchParams.get('payway_cancel') === '1';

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
  const [paywayStage, setPaywayStage] = useState<PayWayUiStage>('ready');
  const [paywayVerification, setPaywayVerification] = useState<PayWayVerificationResult | null>(null);
  const [paywayErrorMessage, setPaywayErrorMessage] = useState<string | null>(null);
  const [checkoutPrepareError, setCheckoutPrepareError] = useState<string | null>(null);
  const verifiedReturnRef = useRef(false);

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
      customer_name: user?.name ?? '',
      customer_email: user?.email ?? '',
      customer_phone: user?.phone ?? '',
      use_saved_address_id: 'new',
      recipient_name: user?.name ?? '',
      recipient_phone: user?.phone ?? '',
      city_province: 'Phnom Penh',
      payment_method: 'aba_payway',
      coupon_code: sessionStorage.getItem('novatrend_coupon_code') || '',
    },
  });

  useEffect(() => {
    if (savedAddresses.length > 0) {
      setValue('use_saved_address_id', defaultAddressId);
    }
  }, [savedAddresses, defaultAddressId, setValue]);

  const selectedAddressMode = watch('use_saved_address_id');
  const selectedPaymentMethod = watch('payment_method');

  const { pluginStatus, pluginError, reloadPlugin, invokeCheckout } = usePayWayPlugin(
    selectedPaymentMethod === 'aba_payway' || Boolean(paywaySession)
  );

  const items = cart?.items ?? [];

  const verifyPayWayStatus = useCallback(
    async (orderTarget?: OrderRecord | null, tranIdTarget?: string) => {
      const targetOrderNum = orderTarget?.order_number || activePayWayOrder?.order_number || returnOrderNumber;
      const targetTran = tranIdTarget || paywaySession?.tran_id || returnTranId || undefined;
      if (!targetOrderNum) return;

      setPaywayStage('verifying');
      setPaywayErrorMessage(null);

      try {
        const res = await checkoutApi.verifyPayWayPayment({
          order_number: targetOrderNum,
          tran_id: targetTran,
          email: orderTarget?.customer?.email || activePayWayOrder?.customer?.email || undefined,
          phone: orderTarget?.customer?.phone || activePayWayOrder?.customer?.phone || undefined,
        });
        setPaywayVerification(res);

        if (res.state === 'approved') {
          setPaywayStage('approved');
          const baseOrder = orderTarget || activePayWayOrder;
          if (baseOrder) {
            const updatedOrder: OrderRecord = { ...baseOrder, payment_status: 'paid' };
            setActivePayWayOrder(updatedOrder);
            sessionStorage.setItem(
              `novatrend_order_${baseOrder.order_number}`,
              JSON.stringify(updatedOrder)
            );
          }
          pushToast({ type: 'success', title: 'Payment verified and approved' });
        } else if (res.state === 'declined') {
          setPaywayStage('declined');
          setPaywayErrorMessage(res.message);
        } else if (res.state === 'cancelled') {
          setPaywayStage('cancelled');
          setPaywayErrorMessage(res.message);
        } else if (searchParams.get('payway_cancel') === '1') {
          setPaywayStage('cancelled');
          setPaywayErrorMessage(
            'Checkout was cancelled before payment completed. You can re-open ABA PayWay or prepare a fresh session.'
          );
        } else {
          setPaywayStage('pending');
        }
      } catch (err) {
        setPaywayStage('error');
        setPaywayErrorMessage(extractApiErrorMessage(err));
      }
    },
    [activePayWayOrder, paywaySession?.tran_id, pushToast, returnOrderNumber, returnTranId, searchParams]
  );

  // Never trust redirect query params alone: always ask Laravel to check PayWay server-side
  useEffect(() => {
    if (!isPayWayReturn || !returnOrderNumber || verifiedReturnRef.current) return;
    verifiedReturnRef.current = true;

    const verifyReturn = async () => {
      let resolvedOrder = activePayWayOrder;
      if (!resolvedOrder && user) {
        try {
          resolvedOrder = await orderApi.getOrderByNumber(returnOrderNumber);
          setActivePayWayOrder(resolvedOrder);
          const instr = extractPayWayInstructions(resolvedOrder);
          if (instr) setPaywaySession(instr);
        } catch {
          // If unauthenticated guest reloaded without cachedOrder, verification handles authorization check cleanly
        }
      }
      await verifyPayWayStatus(resolvedOrder, returnTranId || undefined);
    };

    void verifyReturn();
  }, [activePayWayOrder, isPayWayReturn, returnOrderNumber, returnTranId, user, verifyPayWayStatus]);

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
        JSON.stringify(createdOrder)
      );
      queryClient.invalidateQueries({ queryKey: ['cart'] });

      if (createdOrder.payment_method === 'aba_payway') {
        const instructions = extractPayWayInstructions(createdOrder);

        if (!instructions?.form_fields?.hash) {
          setActivePayWayOrder(createdOrder);
          setPaywayStage('error');
          setPaywayErrorMessage(
            'Laravel did not return signed ABA PayWay checkout fields. Check merchant profile and server configuration.'
          );
          return;
        }

        setActivePayWayOrder(createdOrder);
        setPaywaySession(instructions);
        setPaywayStage('ready');
        setPaywayErrorMessage(null);
        navigate(`/checkout?order=${encodeURIComponent(createdOrder.order_number)}`, {
          replace: true,
        });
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
                className="inline-block bg-[#164A36] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white"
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

  const paymentOptions: {
    id: PaymentMethodType;
    title: string;
    description: string;
    icon: typeof CreditCard;
  }[] = [
    {
      id: 'aba_payway',
      title: t.checkout.paymentAba,
      description: t.checkout.paymentAbaDesc,
      icon: CreditCard,
    },
    {
      id: 'bakong_khqr',
      title: t.checkout.paymentBakong,
      description: t.checkout.paymentBakongDesc,
      icon: QrCode,
    },
    {
      id: 'bank_transfer',
      title: t.checkout.paymentBank,
      description: t.checkout.paymentBankDesc,
      icon: Building2,
    },
    {
      id: 'cod',
      title: t.checkout.paymentCod,
      description: t.checkout.paymentCodDesc,
      icon: Banknote,
    },
  ];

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
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#164A36]">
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

        {checkoutPrepareError && !paywaySession && (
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

        {paywaySession && activePayWayOrder ? (
          <PayWayHostedPanel
            order={activePayWayOrder}
            session={paywaySession}
            stage={paywayStage}
            verificationResult={paywayVerification}
            errorMessage={paywayErrorMessage}
            pluginStatus={pluginStatus}
            pluginError={pluginError}
            onLaunchPayWay={handleLaunchPayWay}
            onVerifyStatus={() => void verifyPayWayStatus(activePayWayOrder, paywaySession.tran_id)}
            onRetryPrepare={() => void handleRetryPrepare()}
            onReloadPlugin={() => void reloadPlugin()}
          />
        ) : (
        <form
          onSubmit={handleSubmit((values) => checkoutMutation.mutate(values))}
          className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12"
          noValidate
        >
          {/* Left Column: Steps 1 to 4 */}
          <div className="space-y-8 lg:col-span-7">
            {/* STEP 1: CUSTOMER CONTACT INFORMATION */}
            <section className="border border-[#E7EAE7] bg-white p-6">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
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
            <section className="border border-[#E7EAE7] bg-white p-6">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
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
                      className={`flex cursor-pointer items-start gap-3 border p-3.5 text-xs transition-colors ${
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
                    className={`flex cursor-pointer items-center gap-3 border p-3.5 text-xs font-medium transition-colors ${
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
            <section className="border border-[#E7EAE7] bg-white p-6">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
                {t.checkout.step3}
              </h2>
              <div className="mt-4 flex items-center justify-between border border-[#164A36] bg-[#F1F6F3] p-4">
                <div>
                  <p className="text-sm font-medium text-[#111111]">
                    {t.checkout.standardDeliveryTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5F665F]">
                    {t.checkout.standardDeliveryDesc}
                  </p>
                </div>
                <span className="text-sm font-medium text-[#164A36]">
                  {formatPrice('2.00')}
                </span>
              </div>
            </section>

            {/* STEP 4: PAYMENT METHOD */}
            <section className="border border-[#E7EAE7] bg-white p-6">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
                {t.checkout.step4}
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {paymentOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = selectedPaymentMethod === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                        isSelected
                          ? 'border-[#164A36] bg-[#F1F6F3]'
                          : 'border-[#E7EAE7] bg-white hover:border-[#164A36]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        value={opt.id}
                        {...register('payment_method')}
                        className="mt-1 accent-[#164A36]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-[#164A36]" />
                          <span className="text-xs font-medium text-[#111111]">
                            {opt.title}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#5F665F]">
                          {opt.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Step 5 — Order Review & Submit */}
          <aside className="lg:col-span-5">
            <div className="sticky top-28 border border-[#E7EAE7] bg-[#FAFBFA] p-6">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111]">
                {t.checkout.step5}
              </h2>

              <div className="mt-4 divide-y divide-[#E7EAE7] border-y border-[#E7EAE7] py-3">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="pr-3">
                      <p className="font-medium text-[#111111]">
                        {item.variant?.product?.name ?? `Variant #${item.product_variant_id}`}
                      </p>
                      <p className="text-[#5F665F]">
                        {item.variant?.variant_name} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-medium text-[#111111]">
                      {formatPrice(item.line_pricing ?? item.line_total)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon Input */}
              <div className="mt-4">
                <FormField label={t.cart.couponCode} htmlFor="chk-coupon">
                  <Input
                    id="chk-coupon"
                    placeholder="WELCOME10"
                    className="uppercase"
                    {...register('coupon_code')}
                  />
                </FormField>
              </div>

              {/* Totals Preview (Authoritative values returned by server on submit) */}
              <dl className="mt-5 space-y-2.5 border-t border-[#E7EAE7] pt-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#5F665F]">{t.cart.subtotal}</dt>
                  <dd className="font-medium text-[#111111]">
                    {formatPrice(cart?.pricing ?? cart?.subtotal)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5F665F]">{t.cart.estimatedShipping}</dt>
                  <dd className="font-medium text-[#111111]">{formatPrice('2.00')}</dd>
                </div>
                <div className="flex justify-between border-t border-[#E7EAE7] pt-2.5 text-sm font-medium text-[#111111]">
                  <dt>Estimated Total</dt>
                  <dd>
                    {formatPrice((Number(cart?.subtotal ?? 0) + 2).toFixed(2))}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5F665F]">Currency</dt>
                  <dd className="font-medium text-[#164A36]">{currency} ($)</dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={checkoutMutation.isPending}
                className="mt-6 flex h-11 w-full items-center justify-center rounded-full bg-[#164A36] px-6 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D] disabled:opacity-60"
              >
                {checkoutMutation.isPending ? t.checkout.placingOrder : t.checkout.placeOrder}
              </button>

              <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#5F665F]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                <span>{t.cart.serverRecalcNotice}</span>
              </div>
            </div>
          </aside>
        </form>
        )}
      </Container>
    </div>
  );
}
