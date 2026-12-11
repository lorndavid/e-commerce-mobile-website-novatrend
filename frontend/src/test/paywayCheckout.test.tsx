import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AbaKhqrModal } from '../components/checkout/AbaKhqrModal';
import { PayWayHostedPanel } from '../components/checkout/PayWayHostedPanel';
import { CheckoutPage } from '../features/checkout/CheckoutPage';
import { cartApi } from '../services/cart-api';
import { checkoutApi } from '../services/checkout-api';
import type { OrderRecord, PayWayMobileKhqrSession } from '../types/api';

const sampleKhqrSession: PayWayMobileKhqrSession = {
  provider: 'ABA PayWay',
  checkout_mode: 'mobile_khqr_deeplink',
  payment_option: 'abapay_khqr_deeplink',
  order_number: 'NT-20261130-XYZ123',
  tran_id: 'NT261130120000ABCD',
  trace_id: 'trace-1234',
  merchant_name: 'NovaTrend Beauty Cambodia',
  amount: '33.00',
  currency: 'USD',
  qr_image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  qr_string: '00020101021230510016abaakhppxxx@abaa0208ABA Bank540533.005802KH6304ABCD',
  abapay_deeplink: 'abamobilebank://ababank.com?type=payway&qrcode=000201',
  checkout_qr_url: null,
  app_store: null,
  play_store: null,
  lifetime_minutes: 15,
  expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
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
    shipping_fee: '2.00',
    grand_total: '33.00',
    grand_total_khr: '135300',
    formatted: {
      usd: '33.00',
      khr: '135300',
      formatted_usd: '$33.00',
      formatted_khr: '135,300 ៛',
      exchange_rate: '4100.0000',
    },
  },
  coupon_code: null,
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
      payment_instructions: {
        provider: 'ABA PayWay',
        form_fields: { merchant_id: 'ec000002', hash: 'signed' },
      },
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

describe('ABA PayWay KHQR Web Checkout Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('renders official NBC KHQR card with Bakong header, merchant name, amount, and deeplink CTA', () => {
    renderWithRouter(
      <AbaKhqrModal
        open
        order={sampleOrder}
        session={sampleKhqrSession}
        loadingSession={false}
        sessionError={null}
        stage="pending"
        verificationResult={null}
        statusMessage={null}
        closingTransaction={false}
        onCloseModal={vi.fn()}
        onRefreshQr={vi.fn()}
        onVerifyNow={vi.fn()}
        onCloseTransaction={vi.fn()}
        onViewReceipt={vi.fn()}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('KHQR')).toBeInTheDocument();
    expect(screen.getByText('NovaTrend Beauty Cambodia')).toBeInTheDocument();
    expect(screen.getByText('33.00')).toBeInTheDocument();
    expect(screen.getByText('USD')).toBeInTheDocument();

    const qrImg = screen.getByAltText(/ABA KHQR code for order NT-20261130-XYZ123/i) as HTMLImageElement;
    expect(qrImg.src).toContain('data:image/png;base64,');

    const abaLink = screen.getByRole('link', { name: /Open with ABA Bank/i });
    expect(abaLink.getAttribute('href')).toBe(sampleKhqrSession.abapay_deeplink);
  });

  it('renders approved, declined, and error states on PayWayHostedPanel cleanly', () => {
    const { rerender } = renderWithRouter(
      <PayWayHostedPanel
        order={sampleOrder}
        session={sampleKhqrSession}
        stage="approved"
        verificationResult={{
          order_number: sampleOrder.order_number,
          tran_id: sampleKhqrSession.tran_id,
          state: 'approved',
          payment_status: 'paid',
          apv: 'APV9988',
          amount: '33.00',
          currency: 'USD',
          message: 'Payment approved and verified with ABA PayWay.',
        }}
        errorMessage={null}
        onOpenKhqr={vi.fn()}
        onVerifyStatus={vi.fn()}
        onRetryPrepare={vi.fn()}
      />
    );

    expect(screen.getByText(/Payment Approved & Verified Server-Side/i)).toBeInTheDocument();
    expect(screen.getByText(/Approval Code \(APV\): APV9988/i)).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PayWayHostedPanel
            order={sampleOrder}
            session={sampleKhqrSession}
            stage="declined"
            verificationResult={null}
            errorMessage="Payment was declined by issuer."
            onOpenKhqr={vi.fn()}
            onVerifyStatus={vi.fn()}
            onRetryPrepare={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Payment Declined')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New KHQR/i })).toBeInTheDocument();
  });

  it('opens official ABA KHQR modal on Pay click, strips sensitive fields from sessionStorage, allows close-transaction, and navigates on server approval', async () => {
    const user = userEvent.setup();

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
    const khqrSpy = vi.spyOn(checkoutApi, 'createPayWayKhqr').mockResolvedValue(sampleKhqrSession);
    const verifySpy = vi.spyOn(checkoutApi, 'verifyPayWayPayment').mockResolvedValue({
      order_number: sampleOrder.order_number,
      tran_id: sampleKhqrSession.tran_id,
      state: 'approved',
      payment_status: 'paid',
      apv: '776655',
      amount: '33.00',
      currency: 'USD',
      message: 'Payment approved and verified with ABA PayWay.',
    });

    renderWithRouter(<CheckoutPage />);

    await screen.findByText(/\$33\.00/);
    expect(screen.getByRole('navigation', { name: /Checkout progress/i })).toBeInTheDocument();
    expect(screen.getByText('Snail Mucin Essence')).toBeInTheDocument();
    expect(screen.queryByText(/\[Dev Seed\]/i)).not.toBeInTheDocument();

    expect(screen.getByText('ABA PayWay (KHQR)')).toBeInTheDocument();
    expect(screen.getByText('Cash on Delivery (COD)')).toBeInTheDocument();
    expect(screen.queryByText(/Manual Bank Transfer/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Full Name/i), 'Sokha Chan');
    await user.type(screen.getByLabelText(/^Phone Number/i), '+85512345678');
    await user.type(screen.getByLabelText(/Email/i), 'sokha@example.com');
    await user.type(screen.getByPlaceholderText('House / Condo #, Street #'), 'Street 51');

    await user.click(screen.getByRole('button', { name: /Pay with ABA KHQR/i }));

    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(khqrSpy).toHaveBeenCalledWith({
        order_number: sampleOrder.order_number,
        email: 'sokha@example.com',
        phone: '+85512345678',
        lifetime: 15,
      })
    );

    // Official KHQR modal opens directly without injecting legacy checkout2-0.js scripts or iframes
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(document.getElementById('aba_merchant_request')).toBeNull();
    expect(document.getElementById('aba-payway-checkout-plugin')).toBeNull();

    // Never writes merchant_id / form_fields into sessionStorage
    const cachedRaw = sessionStorage.getItem(`novatrend_order_${sampleOrder.order_number}`) ?? '';
    expect(cachedRaw).not.toContain('ec000002');
    expect(cachedRaw).not.toContain('form_fields');

    // Explicit verify inside modal approves and navigates to Order Success
    await user.click(screen.getByRole('button', { name: /^Verify$/i }));
    await waitFor(() =>
      expect(verifySpy).toHaveBeenCalledWith({
        order_number: sampleOrder.order_number,
        tran_id: sampleKhqrSession.tran_id,
        email: 'sokha@example.com',
        phone: '+85512345678',
      })
    );

    expect(await screen.findByText(/Order Success Screen/i, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('allows dismissing modal to inline panel and cancelling unpaid KHQR via close-transaction API', async () => {
    const user = userEvent.setup();
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: 'guest-tok-close',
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
    vi.spyOn(checkoutApi, 'createPayWayKhqr').mockResolvedValue(sampleKhqrSession);
    const closeSpy = vi.spyOn(checkoutApi, 'closePayWayTransaction').mockResolvedValue({
      order_number: sampleOrder.order_number,
      tran_id: sampleKhqrSession.tran_id,
      closed: true,
      code: '00',
      message: 'Transaction closed cleanly.',
    });

    renderWithRouter(<CheckoutPage />);
    await screen.findByText(/\$33\.00/);

    await user.type(screen.getByLabelText(/^Full Name/i), 'Dara Sok');
    await user.type(screen.getByLabelText(/^Phone Number/i), '+85512999888');
    await user.type(screen.getByPlaceholderText('House / Condo #, Street #'), 'Street 200');
    await user.click(screen.getByRole('button', { name: /Pay with ABA KHQR/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Dismiss modal -> inline Order Summary status panel offers Show ABA KHQR
    await user.click(screen.getByRole('button', { name: /Close ABA KHQR modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show ABA KHQR/i })).toBeInTheDocument();

    // Re-open and cancel transaction via Laravel close API
    await user.click(screen.getByRole('button', { name: /Show ABA KHQR/i }));
    await user.click(screen.getByRole('button', { name: /Cancel Payment/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Cancel/i }));

    await waitFor(() =>
      expect(closeSpy).toHaveBeenCalledWith({
        order_number: sampleOrder.order_number,
        tran_id: sampleKhqrSession.tran_id,
        email: sampleOrder.customer.email,
        phone: sampleOrder.customer.phone,
      })
    );
    expect(screen.getByText('Payment Cancelled')).toBeInTheDocument();
  });

  it('never marks order paid from ?payway_return=1 query param alone without server verification', async () => {
    sessionStorage.setItem(`novatrend_order_${sampleOrder.order_number}`, JSON.stringify(sampleOrder));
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
      tran_id: sampleKhqrSession.tran_id,
      state: 'pending',
      payment_status: 'pending',
      apv: null,
      amount: '33.00',
      currency: 'USD',
      message: 'Payment is still pending completion at ABA PayWay.',
    });

    renderWithRouter(
      <CheckoutPage />,
      `/checkout?payway_return=1&order=${sampleOrder.order_number}&tran_id=${sampleKhqrSession.tran_id}`
    );

    await waitFor(() => expect(verifySpy).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Payment Approved & Verified Server-Side/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Awaiting ABA KHQR payment confirmation/i)).toBeInTheDocument();
  });

  it('surfaces upstream merchant-profile / KHQR preparation errors explicitly without rendering any fake QR image', async () => {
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

    vi.spyOn(checkoutApi, 'submitCheckout').mockResolvedValue(sampleOrder);
    vi.spyOn(checkoutApi, 'createPayWayKhqr').mockRejectedValue(
      new Error('ABA PayWay rejected mobile KHQR generation. Contact ABA PayWay support.')
    );

    renderWithRouter(<CheckoutPage />);
    await screen.findByText(/\$17\.50/);

    await user.type(screen.getByLabelText(/^Full Name/i), 'Sokha Chan');
    await user.type(screen.getByLabelText(/^Phone Number/i), '+85512345678');
    await user.type(screen.getByLabelText(/Email/i), 'sokha@example.com');
    await user.type(screen.getByPlaceholderText('House / Condo #, Street #'), 'Street 51');

    await user.click(screen.getByRole('button', { name: /Pay with ABA KHQR/i }));

    const dialog = await screen.findByRole('dialog');
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Unable to generate ABA KHQR');
    expect(alert.textContent).toContain('ABA PayWay support');
    expect(document.querySelector('img[src^="data:image/png;base64"]')).toBeNull();
  });
});
