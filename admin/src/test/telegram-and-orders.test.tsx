import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useAdminAuthStore } from '../stores/admin-auth-store';
import { useAdminUiStore } from '../stores/admin-ui-store';
import { SettingsPage } from '../features/settings/SettingsAndAuditPages';
import { OrdersManagementPage } from '../features/orders/OrdersManagementPage';
import { settingsApi } from '../services/settings-api';
import { orderApi } from '../services/order-api';
import type { AdminOrderRecord, StaffUser, TelegramSettingsConfig } from '../types/admin';

vi.mock('../services/settings-api', () => ({
  settingsApi: {
    getSettings: vi.fn(),
    updateSettings: vi.fn(),
    getTelegramSettings: vi.fn(),
    updateTelegramSettings: vi.fn(),
    sendTelegramTest: vi.fn(),
    registerTelegramWebhook: vi.fn(),
    pollTelegramUpdates: vi.fn(),
    getActivityLogs: vi.fn(),
  },
}));

vi.mock('../services/order-api', () => ({
  ALLOWED_ORDER_TRANSITIONS: {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['processing', 'packed', 'cancelled'],
    processing: ['packed', 'cancelled'],
    packed: ['shipped', 'cancelled'],
    shipped: ['delivered', 'returned'],
    delivered: ['returned'],
    cancelled: [],
    returned: [],
  },
  orderApi: {
    getOrders: vi.fn(),
    getOrder: vi.fn(),
    updateOrderStatus: vi.fn(),
  },
}));

const superAdmin: StaffUser = {
  id: 1,
  name: 'Sokha Admin',
  email: 'admin@novatrend.com',
  phone: '+85512000001',
  user_type: 'staff',
  status: 'active',
  preferred_language: 'en',
  preferred_currency: 'USD',
  roles: ['super-admin'],
  permissions: ['orders.view', 'orders.manage', 'settings.manage'],
};

function createClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

describe('Admin Telegram Bot Settings & Order Quick Confirm/Cancel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAdminAuthStore.setState({ user: superAdmin, accessToken: 'tok-123' });
    useAdminUiStore.setState({ liveSyncEnabled: false });
  });

  it('configures Telegram bot token, personal chat ID, group ID, channel ID and tests delivery', async () => {
    const baseTelegramConfig: TelegramSettingsConfig = {
      enabled: false,
      bot_token_configured: false,
      bot_token_masked: '',
      personal_chat_id: '',
      group_id: '',
      channel_id: '',
      notify_on_placed: true,
      notify_on_paid: true,
      webhook_url: 'https://apinovatrend.lorndavid.online/api/v1/webhooks/telegram',
      webhook_secret_configured: true,
      targets_count: 0,
    };

    vi.mocked(settingsApi.getSettings).mockResolvedValue([
      {
        id: 1,
        key: 'default_shipping_fee_usd',
        value: '1.50',
        type: 'decimal',
        group: 'shipping',
        description: null,
        is_public: true,
      },
    ]);
    vi.mocked(settingsApi.getTelegramSettings).mockResolvedValue(baseTelegramConfig);
    vi.mocked(settingsApi.updateTelegramSettings).mockResolvedValue({
      ...baseTelegramConfig,
      enabled: true,
      bot_token_configured: true,
      bot_token_masked: '998877••••••XYZ',
      personal_chat_id: '111222',
      group_id: '-100888999',
      channel_id: '@novatrend_orders',
      targets_count: 3,
    });
    vi.mocked(settingsApi.sendTelegramTest).mockResolvedValue({
      results: [
        { target: 'personal', chat_id: '111222', ok: true, message_id: 101, error: null },
        { target: 'group', chat_id: '-100888999', ok: true, message_id: 102, error: null },
        { target: 'channel', chat_id: '@novatrend_orders', ok: true, message_id: 103, error: null },
      ],
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      await screen.findByText(/Telegram Order Bot \(Personal Chat, Group & Channel\)/i)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByLabelText(/Enable Telegram Bot Auto-Notifications/i)
    );
    fireEvent.change(screen.getByLabelText(/Telegram Bot Token/i), {
      target: { value: '998877:AATokenForTestXYZ' },
    });
    fireEvent.change(screen.getByLabelText(/Personal Chat ID/i), {
      target: { value: '111222' },
    });
    fireEvent.change(screen.getByLabelText(/Group Chat ID/i), {
      target: { value: '-100888999' },
    });
    fireEvent.change(screen.getByLabelText(/Channel ID \/ Username/i), {
      target: { value: '@novatrend_orders' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Telegram Config/i }));

    await waitFor(() => {
      expect(settingsApi.updateTelegramSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: true,
          bot_token: '998877:AATokenForTestXYZ',
          personal_chat_id: '111222',
          group_id: '-100888999',
          channel_id: '@novatrend_orders',
        })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Send Test Message/i }));
    expect(await screen.findByText(/Delivered \(msg #101\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Delivered \(msg #102\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Delivered \(msg #103\)/i)).toBeInTheDocument();
  });

  it('displays courier on orders and confirms or cancels pending orders cleanly', async () => {
    const sampleOrder: AdminOrderRecord = {
      id: 42,
      order_number: 'NT-20261216-TG0042',
      user_id: null,
      is_guest: true,
      customer: { name: 'Sophea Chan', email: null, phone: '+85512888999' },
      shipping_address: {
        recipient_name: 'Sophea Chan',
        recipient_phone: '+85512888999',
        address_line_1: 'Street 51',
        city_province: 'Phnom Penh',
      },
      financials: {
        currency: 'USD',
        display_currency: 'USD',
        exchange_rate: '4100.0000',
        subtotal: '15.50',
        discount_total: '0.00',
        shipping_fee: '1.50',
        grand_total: '17.00',
        grand_total_khr: '69700',
        formatted: {
          usd: '17.00',
          khr: '69700',
          formatted_usd: '$17.00',
          formatted_khr: '69,700 ៛',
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
      payment_method: 'cod',
      order_status: 'pending',
      payment_status: 'pending',
      customer_notes: null,
      cancellation_reason: null,
      placed_at: '2026-12-16T08:00:00Z',
      confirmed_at: null,
      shipped_at: null,
      delivered_at: null,
      cancelled_at: null,
      items: [
        {
          id: 1,
          product_id: 5,
          product_variant_id: 22,
          product_name: 'Snail Mucin Essence',
          brand_name: 'COSRX',
          variant_name: '100ml',
          sku: 'NT-COSRX-1',
          unit_price: '15.50',
          quantity: 1,
          line_total: '15.50',
        },
      ],
    };

    vi.mocked(orderApi.getOrders).mockResolvedValue({
      orders: [sampleOrder],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });
    vi.mocked(orderApi.updateOrderStatus).mockResolvedValue({
      ...sampleOrder,
      order_status: 'confirmed',
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <OrdersManagementPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect((await screen.findAllByText('NT-20261216-TG0042')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Vireak Buntham Express').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: /^Confirm$/i })[0]);

    await waitFor(() => {
      expect(orderApi.updateOrderStatus).toHaveBeenCalledWith(42, {
        status: 'confirmed',
        comment: 'Confirmed by Admin',
        cancellation_reason: undefined,
      });
    });
  });

  it('switches Settings tabs directly to Telegram Order Bot at the top of the page', async () => {
    vi.mocked(settingsApi.getSettings).mockResolvedValue([
      {
        id: 1,
        key: 'default_shipping_fee_usd',
        value: '1.50',
        type: 'decimal',
        group: 'shipping',
        description: null,
        is_public: true,
      },
    ]);
    vi.mocked(settingsApi.getTelegramSettings).mockResolvedValue({
      enabled: true,
      bot_token_configured: true,
      bot_token_masked: '123456••••••XYZ',
      personal_chat_id: '111222',
      group_id: '',
      channel_id: '',
      notify_on_placed: true,
      notify_on_paid: true,
      webhook_url: 'https://apinovatrend.lorndavid.online/api/v1/webhooks/telegram',
      webhook_secret_configured: true,
      targets_count: 1,
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const telegramTab = await screen.findByRole('tab', { name: /Telegram Order Bot/i });
    fireEvent.click(telegramTab);

    expect(await screen.findByRole('heading', { name: 'Telegram Order Bot' })).toBeInTheDocument();
    expect(screen.queryByText(/1\. General & Cambodia Localization/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Telegram Bot Token/i)).toBeInTheDocument();
  });
});
