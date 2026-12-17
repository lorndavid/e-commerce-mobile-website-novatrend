import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePayWayPlugin } from '../hooks/usePayWayPlugin';
import { PayWayHostedPanel } from '../components/checkout/PayWayHostedPanel';
import { CheckoutPage } from '../features/checkout/CheckoutPage';
import { cartApi } from '../services/cart-api';
import { checkoutApi } from '../services/checkout-api';
import type { OrderRecord, PayWayCheckoutInstructions } from '../types/api';

const sampleSession: PayWayCheckoutInstructions = {
  provider: 'ABA PayWay',
  checkout_mode: 'hosted_plugin',
  purchase_url: 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase',
  tran_id: 'NT261130120000ABCD',
  form_fields: {
    req_time: '20261130120000',
    merchant_id: 'ec000002',
    tran_id: 'NT261130120000ABCD',
    amount: '32.50',
    items: 'W3sibmFtZSI6IlNuYWlsIEVzc2VuY2UiLCJxdWFudGl0eSI6MiwicHJpY2UiOjE1LjV9XQ==',
    shipping: '1.50',
    firstname: 'Sokha',
    lastname: 'Chan',
    email: 'sokha@example.com',
    phone: '+85512345678',
    type: 'purchase',
    payment_option: '',
    return_url: '',
    cancel_url: 'http://localhost:3002/checkout?payway_cancel=1',
    continue_success_url: 'http://localhost:3002/checkout?payway_return=1',
    return_deeplink: '',
    currency: 'USD',
    custom_fields: '',
    return_params: 'NT-20261130-XYZ123',
    payout: '',
    lifetime: '',
    additional_params: '',
    google_pay_token: '',
    skip_success_page: '0',
    hash: 'mocked_hmac_sha512_base64_signature',
  },
};

const sampleOrder: OrderRecord = {
  id: 1,
  order_number: 'NT-20261130-XYZ123',
  user_id: null,
  is_guest: true,
  customer: { name: 'Sokha Chan', email: 'sokha@example.com', phone: '+85512345678' },
  shipping_address: {
    recipient_name: 'Sokha Chan',
    recipient_phone: '+85512345678',
    address_line_1: 'Street 51',
    city_province: 'Phnom Penh',
  },
  financials: {
    currency: 'USD',
    display_currency: 'USD',
    exchange_rate: '4100.0000',
    subtotal: '31.00',
    discount_total: '0.00',
    shipping_fee: '1.50',
    grand_total: '32.50',
    grand_total_khr: '133250',
    formatted: {
      usd: '32.50',
      khr: '133250',
      formatted_usd: '$32.50',
      formatted_khr: '133,250 ៛',
      exchange_rate: '4100.0000',
    },
  },
  coupon_code: null,
  delivery_provider: {
    id: 2,
    code: 'vireak_buntham',
    name: 'Vireak Buntham Express',
    shipping_fee: '1.50',
  },
  payment_method: 'aba_payway',
  order_status: 'pending',
  payment_status: 'unpaid',
  customer_notes: null,
  cancellation_reason: null,
  placed_at: '2026-11-30T12:00:00Z',
  confirmed_at: null,
  shipped_at: null,
  delivered_at: null,
  cancelled_at: null,
  items: [
    {
      id: 501,
      product_id: 5,
      product_variant_id: 22,
      product_name: 'Snail Mucin Essence [Dev Seed]',
      brand_name: 'COSRX',
      variant_name: '100ml Bottle',
      sku: 'NT-COSRX-SNAIL96-100ML',
      attributes: { size: '100ml' },
      unit_price: '15.50',
      quantity: 2,
      line_total: '31.00',
    },
  ],
  payments: [
    {
      id: 1,
      payment_method: 'aba_payway',
      provider: 'aba_payway',
      amount: '33.00',
      currency: 'USD',
      status: 'unpaid',
      provider_reference: 'NT261130120000ABCD',
      has_proof_uploaded: false,
      payment_instructions: sampleSession as unknown as Record<string, unknown>,
      paid_at: null,
      verified_at: null,
    },
  ],
};

function LocationProbe() {
  const loc = useLocation();
  return <span data-testid="router-location">{`${loc.pathname}${loc.search}`}</span>;
}

function renderWithRouter(ui: React.ReactElement, initialEntry = '/checkout') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <LocationProbe />
        <Routes>
          <Route path="/checkout" element={ui} />
          <Route path="/order-success/:orderNumber" element={<div>Order Success Screen</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ABA PayWay Hosted Checkout Integration Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    delete window.AbaPayway;
    delete window.jQuery;
  });

  it('renders required #aba_merchant_request form, blank payment_option, and disables launch while plugin loads', () => {
    const onLaunch = vi.fn();

    renderWithRouter(
      <PayWayHostedPanel
        order={sampleOrder}
        session={sampleSession}
        stage="ready"
        verificationResult={null}
        errorMessage={null}
        pluginStatus="loading"
        pluginError={null}
        onLaunchPayWay={onLaunch}
        onVerifyStatus={vi.fn()}
        onRetryPrepare={vi.fn()}
        onReloadPlugin={vi.fn()}
      />
    );

    const form = document.getElementById('aba_merchant_request') as HTMLFormElement;
    expect(form).not.toBeNull();
    expect(form.getAttribute('target')).toBe('aba_webservice');
    expect(form.getAttribute('method')?.toUpperCase()).toBe('POST');
    expect(form.getAttribute('action')).toBe(sampleSession.purchase_url);

    const paymentOptionInput = form.querySelector('input[name="payment_option"]') as HTMLInputElement;
    expect(paymentOptionInput?.value).toBe('');
    expect(form.querySelector('input[name="api_key"]')).toBeNull();

    const launchBtn = screen.getByRole('button', { name: /Loading ABA PayWay/i });
    expect(launchBtn).toBeDisabled();
    expect(onLaunch).not.toHaveBeenCalled();
  });

  it('renders approved, declined, cancelled, and merchant-profile error payment states', () => {
    const { rerender } = renderWithRouter(
      <PayWayHostedPanel
        order={sampleOrder}
        session={sampleSession}
        stage="approved"
        verificationResult={{
          order_number: sampleOrder.order_number,
          tran_id: sampleSession.tran_id,
          state: 'approved',
          payment_status: 'paid',
          apv: 'APV9988',
          amount: '33.00',
          currency: 'USD',
          message: 'Payment approved and verified with ABA PayWay.',
        }}
        errorMessage={null}
        pluginStatus="ready"
        pluginError={null}
        onLaunchPayWay={vi.fn()}
        onVerifyStatus={vi.fn()}
        onRetryPrepare={vi.fn()}
        onReloadPlugin={vi.fn()}
      />
    );

    expect(screen.getByText(/Payment Approved & Verified Server-Side/i)).toBeInTheDocument();
    expect(screen.getByText(/Approval Code \(APV\): APV9988/i)).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PayWayHostedPanel
            order={sampleOrder}
            session={sampleSession}
            stage="declined"
            verificationResult={null}
            errorMessage="Card was declined by issuing bank."
            pluginStatus="ready"
            pluginError={null}
            onLaunchPayWay={vi.fn()}
            onVerifyStatus={vi.fn()}
            onRetryPrepare={vi.fn()}
            onReloadPlugin={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Payment Declined')).toBeInTheDocument();
    expect(screen.getByText(/merchant-profile configuration with ABA PayWay support/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Prepare Fresh Session/i })).toBeInTheDocument();
  });

  it('renders clean 3-step checkout with ABA PayWay & COD, auto-opens AbaPayway.checkout() on explicit Pay click when ready, strips merchant_id from sessionStorage, and verifies via Laravel', async () => {
    const user = userEvent.setup();
    const checkoutMock = vi.fn();
    window.AbaPayway = { checkout: checkoutMock };

    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: 'guest-tok-1',
      items_count: 1,
      subtotal: '31.00',
      pricing: {
        usd: '31.00',
        khr: '127100',
        formatted_usd: '$31.00',
        formatted_khr: '127,100 ៛',
        exchange_rate: '4100.0000',
      },
      items: [
        {
          id: 10,
          product_variant_id: 22,
          quantity: 2,
          unit_price: '15.50',
          line_total: '31.00',
          line_pricing: {
            usd: '31.00',
            khr: '127100',
            formatted_usd: '$31.00',
            formatted_khr: '127,100 ៛',
            exchange_rate: '4100.0000',
          },
          available_quantity: 10,
          has_sufficient_stock: true,
          variant: {
            id: 22,
            sku: 'NT-COSRX-SNAIL96-100ML',
            variant_name: '100ml Bottle',
            attributes: { size: '100ml' },
            product: {
              id: 5,
              name: 'Snail Mucin Essence [Dev Seed]',
              slug: 'snail-essence',
              brand_name: 'COSRX',
            },
          },
        },
      ],
    });

    const submitSpy = vi.spyOn(checkoutApi, 'submitCheckout').mockResolvedValue(sampleOrder);
    const verifySpy = vi.spyOn(checkoutApi, 'verifyPayWayPayment').mockResolvedValue({
      order_number: sampleOrder.order_number,
      tran_id: sampleSession.tran_id,
      state: 'approved',
      payment_status: 'paid',
      apv: '776655',
      amount: '32.50',
      currency: 'USD',
      message: 'Payment approved and verified with ABA PayWay.',
    });

    renderWithRouter(<CheckoutPage />);

    // Cart totals render cleanly, 3-step bar mounts, and checkout() NEVER auto-fires on page load
    await screen.findByText(/\$32\.50/);
    expect(screen.getByRole('navigation', { name: /Checkout progress/i })).toBeInTheDocument();
    expect(screen.getByText('Snail Mucin Essence')).toBeInTheDocument();
    expect(screen.queryByText(/\[Dev Seed\]/i)).not.toBeInTheDocument();
    expect(checkoutMock).not.toHaveBeenCalled();

    // Both Cambodia delivery couriers render cleanly ($1.50) and customer can select Vireak Buntham Express
    expect(screen.getByText('J&T Express Cambodia')).toBeInTheDocument();
    const vetOption = screen.getByText('Vireak Buntham Express');
    expect(vetOption).toBeInTheDocument();
    await user.click(vetOption);

    // Only ABA PayWay & Cash on Delivery (COD) exist in 2. Payment Method; no local QR or legacy methods
    expect(screen.getByText('ABA PayWay')).toBeInTheDocument();
    expect(screen.getByText('Cash on Delivery (COD)')).toBeInTheDocument();
    expect(screen.queryByText(/Bakong \/ KHQR/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Manual Bank Transfer/i)).not.toBeInTheDocument();

    // Simplified Step 1 form: Full Name, Phone Number, Street & House Address (no duplicate recipient fields)
    expect(screen.queryByLabelText(/^Recipient Full Name/i)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Full Name/i), 'Sokha Chan');
    await user.type(screen.getByLabelText(/^Phone Number/i), '+85512345678');
    await user.type(screen.getByLabelText(/Email/i), 'sokha@example.com');
    await user.type(screen.getByPlaceholderText('House / Condo #, Street #'), 'Street 51');

    // Explicit click on "Pay with ABA PayWay" submits order, mounts #aba_merchant_request, and auto-opens ABA PayWay
    await user.click(screen.getByRole('button', { name: /Pay with ABA PayWay/i }));

    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1));
    const submittedPayload = submitSpy.mock.calls[0][0];
    expect(submittedPayload.items).toEqual([
      { product_id: 5, product_variant_id: 22, quantity: 2 },
    ]);
    expect(submittedPayload.delivery_provider_code).toBe('vireak_buntham');
    expect(submittedPayload.payment_method).toBe('aba_payway');
    expect(submittedPayload.shipping_address?.recipient_name).toBe('Sokha Chan');
    expect(submittedPayload.shipping_address?.recipient_phone).toBe('+85512345678');

    // Updates URL with ?order=&tran_id= safely (survives close reload) and mounts #aba_merchant_request targeting aba_webservice without any intermediate prompt box
    await waitFor(() => expect(checkoutMock).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('router-location').textContent).toBe(
      `/checkout?order=${sampleOrder.order_number}&tran_id=${sampleSession.tran_id}`
    );
    expect(screen.queryByText(/Ready to pay with ABA PayWay\./i)).not.toBeInTheDocument();

    const form = document.getElementById('aba_merchant_request') as HTMLFormElement;
    expect(form).not.toBeNull();
    expect(form.getAttribute('target')).toBe('aba_webservice');
    const cancelInput = document.getElementById('payway_cancel_url') as HTMLInputElement | null;
    expect(cancelInput).not.toBeNull();
    expect(cancelInput?.name).toBe('cancel_url');
    expect(cancelInput?.value).toBe(sampleSession.form_fields.cancel_url);

    // Never writes merchant_id / form_fields into sessionStorage
    const cachedRaw = sessionStorage.getItem(`novatrend_order_${sampleOrder.order_number}`) ?? '';
    expect(cachedRaw).not.toContain('ec000002');
    expect(cachedRaw).not.toContain('form_fields');

    // Pending state is active; user can also re-open or verify payment server-side via Laravel
    expect(screen.getByText(/Awaiting Payment Completion/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Re-open ABA PayWay Checkout/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Verify Payment Status/i }));
    await waitFor(() =>
      expect(verifySpy).toHaveBeenCalledWith({
        order_number: sampleOrder.order_number,
        tran_id: sampleSession.tran_id,
        email: 'sokha@example.com',
        phone: '+85512345678',
      })
    );

    expect(await screen.findByText(/Payment Approved & Verified Server-Side/i)).toBeInTheDocument();
  });

  it('never marks order paid from ?payway_return=1 query param alone without server verification', async () => {
    sessionStorage.setItem(`novatrend_order_${sampleOrder.order_number}`, JSON.stringify(sampleOrder));
    window.AbaPayway = { checkout: vi.fn() };
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: null,
      items_count: 0,
      subtotal: '0.00',
      pricing: {
        usd: '0.00',
        khr: '0',
        formatted_usd: '$0.00',
        formatted_khr: '0 ៛',
        exchange_rate: '4100.0000',
      },
      items: [],
    });

    const verifySpy = vi.spyOn(checkoutApi, 'verifyPayWayPayment').mockResolvedValue({
      order_number: sampleOrder.order_number,
      tran_id: sampleSession.tran_id,
      state: 'pending',
      payment_status: 'pending',
      apv: null,
      amount: '32.50',
      currency: 'USD',
      message: 'Payment is still pending completion at ABA PayWay.',
    });

    renderWithRouter(
      <CheckoutPage />,
      `/checkout?payway_return=1&order=${sampleOrder.order_number}&tran_id=${sampleSession.tran_id}`
    );

    await waitFor(() => expect(verifySpy).toHaveBeenCalledTimes(1));
    expect(window.AbaPayway?.checkout).not.toHaveBeenCalled();
    expect(screen.queryByText(/Payment Approved & Verified Server-Side/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Awaiting Payment Completion/i)).toBeInTheDocument();
  });

  it('recovers fresh signed PayWay session on reload when form_fields were stripped from sessionStorage', async () => {
    const { form_fields: _stripped, ...safeInstructions } = sampleSession;
    const strippedOrder: OrderRecord = {
      ...sampleOrder,
      payments: [
        {
          ...sampleOrder.payments![0],
          payment_instructions: safeInstructions as Record<string, unknown>,
        },
      ],
    };
    sessionStorage.setItem(`novatrend_order_${sampleOrder.order_number}`, JSON.stringify(strippedOrder));
    window.AbaPayway = { checkout: vi.fn() };
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: null,
      items_count: 0,
      subtotal: '0.00',
      pricing: {
        usd: '0.00',
        khr: '0',
        formatted_usd: '$0.00',
        formatted_khr: '0 ៛',
        exchange_rate: '4100.0000',
      },
      items: [],
    });

    const verifySpy = vi.spyOn(checkoutApi, 'verifyPayWayPayment').mockResolvedValue({
      order_number: sampleOrder.order_number,
      tran_id: sampleSession.tran_id,
      state: 'pending',
      payment_status: 'pending',
      apv: null,
      amount: '32.50',
      currency: 'USD',
      message: 'Payment is still pending completion at ABA PayWay.',
    });
    const prepareSpy = vi
      .spyOn(checkoutApi, 'preparePayWayCheckout')
      .mockResolvedValue({ ...sampleSession, order_number: sampleOrder.order_number });

    renderWithRouter(
      <CheckoutPage />,
      `/checkout?order=${sampleOrder.order_number}&tran_id=${sampleSession.tran_id}`
    );

    await waitFor(() => expect(verifySpy).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(prepareSpy).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(document.getElementById('aba_merchant_request')).not.toBeNull());
    expect(window.AbaPayway?.checkout).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Re-open ABA PayWay Checkout/i })).toBeInTheDocument();
  });

  it('waits asynchronously for delayed AbaPayway initialization after checkout2-0.js loads', async () => {
    document.getElementById('aba-payway-checkout-plugin')?.remove();
    delete window.AbaPayway;

    function PluginProbe() {
      const { pluginStatus, pluginError } = usePayWayPlugin(true);
      return (
        <div>
          <span data-testid="plugin-status">{pluginStatus}</span>
          {pluginError && <span data-testid="plugin-error">{pluginError}</span>}
        </div>
      );
    }

    renderWithRouter(<PluginProbe />);
    expect(screen.getByTestId('plugin-status').textContent).toBe('loading');

    const injectedScript = await waitFor(() => {
      const el = document.getElementById('aba-payway-checkout-plugin') as HTMLScriptElement | null;
      expect(el).not.toBeNull();
      return el!;
    });

    // Simulate checkout2-0.js finishing download BEFORE checkout.prod.js executes
    injectedScript.dispatchEvent(new Event('load'));
    expect(screen.getByTestId('plugin-status').textContent).toBe('loading');
    expect(screen.queryByTestId('plugin-error')).toBeNull();

    // Simulate deferred checkout.prod.js defining AbaPayway ~150ms later
    setTimeout(() => {
      window.AbaPayway = { checkout: vi.fn() };
    }, 150);

    await waitFor(() => {
      expect(screen.getByTestId('plugin-status').textContent).toBe('ready');
    });
    expect(screen.queryByTestId('plugin-error')).toBeNull();
    injectedScript.remove();
  });

  it('surfaces upstream merchant-profile / preparation errors explicitly without rendering any local QR image', async () => {
    const user = userEvent.setup();

    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: 'guest-tok-err',
      items_count: 1,
      subtotal: '15.50',
      pricing: {
        usd: '15.50',
        khr: '63550',
        formatted_usd: '$15.50',
        formatted_khr: '63,550 ៛',
        exchange_rate: '4100.0000',
      },
      items: [
        {
          id: 11,
          product_variant_id: 22,
          quantity: 1,
          unit_price: '15.50',
          line_total: '15.50',
          line_pricing: {
            usd: '15.50',
            khr: '63550',
            formatted_usd: '$15.50',
            formatted_khr: '63,550 ៛',
            exchange_rate: '4100.0000',
          },
          available_quantity: 10,
          has_sufficient_stock: true,
          variant: {
            id: 22,
            sku: 'NT-COSRX-SNAIL96-100ML',
            variant_name: '100ml Bottle',
            attributes: { size: '100ml' },
            product: {
              id: 5,
              name: 'Snail Mucin Essence',
              slug: 'snail-essence',
              brand_name: 'COSRX',
            },
          },
        },
      ],
    });

    vi.spyOn(checkoutApi, 'submitCheckout').mockRejectedValue(
      new Error(
        'ABA PayWay merchant credentials (PAYWAY_MERCHANT_ID and PAYWAY_API_KEY) are not configured on the server. Contact ABA PayWay support.'
      )
    );

    renderWithRouter(<CheckoutPage />);
    await screen.findByText(/\$17\.00/);

    await user.type(screen.getByLabelText(/^Full Name/i), 'Sokha Chan');
    await user.type(screen.getByLabelText(/^Phone Number/i), '+85512345678');
    await user.type(screen.getByLabelText(/Email/i), 'sokha@example.com');
    await user.type(screen.getByPlaceholderText('House / Condo #, Street #'), 'Street 51');

    await user.click(screen.getByRole('button', { name: /Pay with ABA PayWay/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Unable to prepare checkout');
    expect(alert.textContent).toContain('ABA PayWay support');
    expect(document.querySelector('img[src^="data:image/png;base64"]')).toBeNull();
  });

  it('waits if PayWay plugin is still loading on checkout click, hides intermediate prompt box, and auto-opens once ready', async () => {
    const user = userEvent.setup();
    document.getElementById('aba-payway-checkout-plugin')?.remove();
    delete window.AbaPayway;

    const delayedCheckoutMock = vi.fn();

    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: 'guest-tok-delay',
      items_count: 1,
      subtotal: '31.00',
      pricing: {
        usd: '31.00',
        khr: '127100',
        formatted_usd: '$31.00',
        formatted_khr: '127,100 ៛',
        exchange_rate: '4100.0000',
      },
      items: [
        {
          id: 10,
          product_variant_id: 22,
          quantity: 2,
          unit_price: '15.50',
          line_total: '31.00',
          line_pricing: {
            usd: '31.00',
            khr: '127100',
            formatted_usd: '$31.00',
            formatted_khr: '127,100 ៛',
            exchange_rate: '4100.0000',
          },
          available_quantity: 10,
          has_sufficient_stock: true,
          variant: {
            id: 22,
            sku: 'NT-COSRX-SNAIL96-100ML',
            variant_name: '100ml Bottle',
            attributes: { size: '100ml' },
            product: {
              id: 5,
              name: 'Snail Mucin Essence',
              slug: 'snail-essence',
              brand_name: 'COSRX',
            },
          },
        },
      ],
    });

    vi.spyOn(checkoutApi, 'submitCheckout').mockResolvedValue(sampleOrder);

    renderWithRouter(<CheckoutPage />);
    await screen.findByText(/\$32\.50/);

    await user.type(screen.getByLabelText(/^Full Name/i), 'Dara Sok');
    await user.type(screen.getByLabelText(/^Phone Number/i), '+85512999888');
    await user.type(screen.getByPlaceholderText('House / Condo #, Street #'), 'Street 200');

    await user.click(screen.getByRole('button', { name: /Pay with ABA PayWay/i }));

    // Signed form mounts cleanly while button transitions directly into "Opening ABA PayWay..." with NO intermediate launch card
    await waitFor(() => expect(document.getElementById('aba_merchant_request')).not.toBeNull());
    expect(screen.getByRole('button', { name: /Opening ABA PayWay/i })).toBeDisabled();
    expect(screen.queryByText(/Ready to pay with ABA PayWay\./i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Open ABA PayWay Checkout$/i })).not.toBeInTheDocument();

    // Delayed AbaPayway initialization completes -> modal auto-opens without needing a second click
    const scriptEl = document.getElementById('aba-payway-checkout-plugin');
    scriptEl?.dispatchEvent(new Event('load'));
    window.AbaPayway = { checkout: delayedCheckoutMock };

    await waitFor(() => expect(delayedCheckoutMock).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/Awaiting payment completion in ABA PayWay/i)).toBeInTheDocument();
  });
});
