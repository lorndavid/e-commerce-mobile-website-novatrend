import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  Save,
  Send,
  Bot,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import { FormField, TextInput } from '../../components/forms/FormControls';
import { ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { settingsApi } from '../../services/settings-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';
import { cleanCatalogLabel } from '../../utils/catalog';
import type { ActivityLogRecord, TelegramTestTargetResult } from '../../types/admin';

export function SettingsPage({
  defaultSection = 'all',
}: {
  defaultSection?: 'all' | 'telegram' | 'general';
} = {}) {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<'all' | 'telegram' | 'general'>(
    defaultSection
  );

  useEffect(() => {
    setActiveSection(defaultSection);
  }, [defaultSection]);

  const { data: settings = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => settingsApi.getSettings(),
  });

  const [storeName, setStoreName] = useState('NovaTrend Beauty Cambodia');
  const [usdToKhrRate, setUsdToKhrRate] = useState('4100.0000');
  const [shippingFeeUsd, setShippingFeeUsd] = useState('1.50');
  const [expiryWarningDays, setExpiryWarningDays] = useState('90');

  // Telegram Bot Settings State
  const [tgEnabled, setTgEnabled] = useState(false);
  const [tgBotToken, setTgBotToken] = useState('');
  const [showTgToken, setShowTgToken] = useState(false);
  const [tgPersonalChatId, setTgPersonalChatId] = useState('');
  const [tgGroupId, setTgGroupId] = useState('');
  const [tgChannelId, setTgChannelId] = useState('');
  const [tgNotifyOnPlaced, setTgNotifyOnPlaced] = useState(true);
  const [tgNotifyOnPaid, setTgNotifyOnPaid] = useState(true);
  const [tgTestResults, setTgTestResults] = useState<TelegramTestTargetResult[] | null>(null);

  const { data: telegramConfig } = useQuery({
    queryKey: ['admin-telegram-settings'],
    queryFn: () => settingsApi.getTelegramSettings(),
  });

  useEffect(() => {
    if (settings.length > 0) {
      const findVal = (key: string, fallback: string) =>
        settings.find((s) => s.key === key)?.value ?? fallback;
      setStoreName(cleanCatalogLabel(findVal('store_name', 'NovaTrend Beauty Cambodia')) || 'NovaTrend Beauty Cambodia');
      setUsdToKhrRate(findVal('usd_to_khr_rate', '4100.0000'));
      setShippingFeeUsd(findVal('default_shipping_fee_usd', '1.50'));
      setExpiryWarningDays(findVal('expiry_warning_days', '90'));
    }
  }, [settings]);

  useEffect(() => {
    if (!telegramConfig) return;
    setTgEnabled(telegramConfig.enabled);
    setTgPersonalChatId(telegramConfig.personal_chat_id || '');
    setTgGroupId(telegramConfig.group_id || '');
    setTgChannelId(telegramConfig.channel_id || '');
    setTgNotifyOnPlaced(telegramConfig.notify_on_placed);
    setTgNotifyOnPaid(telegramConfig.notify_on_paid);
  }, [telegramConfig]);

  const updateMutation = useMutation({
    mutationFn: () =>
      settingsApi.updateSettings([
        {
          key: 'store_name',
          value: storeName.trim(),
          type: 'string',
          group: 'general',
          description: 'Store display name',
          is_public: true,
        },
        {
          key: 'usd_to_khr_rate',
          value: usdToKhrRate.trim(),
          type: 'decimal',
          group: 'currency',
          description: 'Configurable USD to KHR exchange rate',
          is_public: true,
        },
        {
          key: 'default_shipping_fee_usd',
          value: shippingFeeUsd.trim(),
          type: 'decimal',
          group: 'shipping',
          description: 'Standard delivery fee in USD',
          is_public: true,
        },
        {
          key: 'expiry_warning_days',
          value: Number(expiryWarningDays) || 90,
          type: 'integer',
          group: 'inventory',
          description: 'Days before batch expiry to trigger warning',
          is_public: false,
        },
      ]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      pushToast({
        type: 'success',
        title: 'System settings and exchange rate updated',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save settings',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  const saveTelegramMutation = useMutation({
    mutationFn: () =>
      settingsApi.updateTelegramSettings({
        enabled: tgEnabled,
        bot_token: tgBotToken.trim() || undefined,
        personal_chat_id: tgPersonalChatId.trim(),
        group_id: tgGroupId.trim(),
        channel_id: tgChannelId.trim(),
        notify_on_placed: tgNotifyOnPlaced,
        notify_on_paid: tgNotifyOnPaid,
      }),
    onSuccess: (saved) => {
      setTgBotToken('');
      queryClient.setQueryData(['admin-telegram-settings'], saved);
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      pushToast({
        type: 'success',
        title: 'Telegram Bot settings saved',
        description: `${saved.targets_count} notification destination(s) configured.`,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save Telegram settings',
        description: extractApiError(err),
      });
    },
  });

  const testTelegramMutation = useMutation({
    mutationFn: () => settingsApi.sendTelegramTest(),
    onSuccess: (res) => {
      setTgTestResults(res.results);
      const passed = res.results.filter((r) => r.ok).length;
      pushToast({
        type: passed === res.results.length ? 'success' : 'error',
        title: `Telegram test sent (${passed}/${res.results.length} delivered)`,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Telegram test failed',
        description: extractApiError(err),
      });
    },
  });

  const registerWebhookMutation = useMutation({
    mutationFn: () => settingsApi.registerTelegramWebhook(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-telegram-settings'] });
      pushToast({
        type: 'success',
        title: 'Telegram webhook connected',
        description: res.webhook_url,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Webhook registration failed',
        description: extractApiError(err),
      });
    },
  });

  const disableWebhookMutation = useMutation({
    mutationFn: () => settingsApi.deleteTelegramWebhook(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-telegram-settings'] });
      pushToast({
        type: 'success',
        title: 'Switched to Real-Time Live Polling',
        description: res.description,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to switch webhook mode',
        description: extractApiError(err),
      });
    },
  });

  const pollTelegramMutation = useMutation({
    mutationFn: () => settingsApi.pollTelegramUpdates(),
    onSuccess: (res) => {
      const handledCount = res.processed.filter((p) => p.handled).length;
      if (handledCount > 0 || res.live_listener_active) {
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      }
      pushToast({
        type: 'success',
        title: res.live_listener_active
          ? 'Real-time Telegram listener is active'
          : handledCount > 0
            ? `Synced ${handledCount} Telegram Confirm/Cancel click(s)`
            : `Checked Telegram updates (${res.fetched} update(s))`,
        description: res.live_listener_active
          ? 'Confirm & Cancel clicks in Telegram process automatically within ~1 second.'
          : undefined,
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to sync Telegram updates',
        description: extractApiError(err),
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" />
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const showGeneral = activeSection === 'all' || activeSection === 'general';
  const showTelegram = activeSection === 'all' || activeSection === 'telegram';

  return (
    <div className="space-y-6">
      <PageHeader
        title={activeSection === 'telegram' ? 'Telegram Order Bot' : 'Settings'}
        subtitle={
          activeSection === 'telegram'
            ? 'Configure your Telegram Bot Token, Personal Chat ID, Group ID & Channel ID with instant order Confirm/Cancel buttons.'
            : 'Configure Cambodia localization, USD/KHR exchange rate, shipping fees, FEFO rules, and Telegram Order Bot.'
        }
        actions={
          activeSection !== 'telegram' ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setActiveSection('telegram')}
              leftIcon={<Bot className="h-4 w-4 text-[#164A36]" />}
            >
              Telegram Bot Config
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setActiveSection('all')}
            >
              Show All Settings
            </Button>
          )
        }
      />

      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap items-center gap-2 border-b border-[#E5E9E5] pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'all'}
          onClick={() => setActiveSection('all')}
          className={`px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeSection === 'all'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#111111] hover:border-[#164A36] hover:text-[#164A36]'
          }`}
        >
          All Settings
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'telegram'}
          onClick={() => setActiveSection('telegram')}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeSection === 'telegram'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#111111] hover:border-[#164A36] hover:text-[#164A36]'
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          <span>Telegram Order Bot</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
              activeSection === 'telegram'
                ? 'bg-white/20 text-white'
                : telegramConfig?.bot_token_configured
                  ? 'bg-[#E9F5EE] text-[#164A36]'
                  : 'bg-amber-50 text-amber-800'
            }`}
          >
            {telegramConfig?.bot_token_configured ? 'Configured' : 'Setup'}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'general'}
          onClick={() => setActiveSection('general')}
          className={`px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeSection === 'general'
              ? 'bg-[#164A36] text-white'
              : 'border border-[#E5E9E5] bg-white text-[#111111] hover:border-[#164A36] hover:text-[#164A36]'
          }`}
        >
          Store, Currency &amp; FEFO
        </button>
      </div>

      {showGeneral && (
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader title="1. General & Cambodia Localization" />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Store Display Name" htmlFor="set-store-name" required>
                <TextInput
                  id="set-store-name"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                />
              </FormField>
              <FormField label="Business Timezone" htmlFor="set-tz">
                <TextInput id="set-tz" value="Asia/Phnom_Penh (UTC+07:00)" disabled />
              </FormField>
              <FormField label="Supported Languages" htmlFor="set-langs">
                <TextInput id="set-langs" value="English (EN), Khmer (KM)" disabled />
              </FormField>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="2. Accounting Currency & Exchange Rate (BCMath Exact)" />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Primary Accounting Currency" htmlFor="set-curr">
                <TextInput id="set-curr" value="USD ($)" disabled />
              </FormField>
              <FormField
                label="USD to KHR Exchange Rate"
                htmlFor="set-rate"
                hint="Used by backend BCMath calculator for KHR order snapshots"
                required
              >
                <TextInput
                  id="set-rate"
                  type="number"
                  step="0.0001"
                  required
                  value={usdToKhrRate}
                  onChange={(e) => setUsdToKhrRate(e.target.value)}
                />
              </FormField>
              <FormField
                label="Standard Cambodia Shipping Fee (USD)"
                htmlFor="set-ship"
                required
              >
                <TextInput
                  id="set-ship"
                  type="number"
                  step="0.01"
                  required
                  value={shippingFeeUsd}
                  onChange={(e) => setShippingFeeUsd(e.target.value)}
                />
              </FormField>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="3. FEFO Inventory & Payment Gateways (Public Metadata Only)" />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                label="Near-Expiry Warning Window (Days)"
                htmlFor="set-expiry"
                hint="Default: 90 days before batch expiry date"
                required
              >
                <TextInput
                  id="set-expiry"
                  type="number"
                  min="1"
                  required
                  value={expiryWarningDays}
                  onChange={(e) => setExpiryWarningDays(e.target.value)}
                />
              </FormField>
              <FormField label="Enabled Payment Gateways" htmlFor="set-gateways">
                <TextInput
                  id="set-gateways"
                  value="ABA PayWay, Bakong KHQR, Bank Transfer, COD"
                  disabled
                />
              </FormField>
              <FormField label="Webhook HMAC Secret Keys" htmlFor="set-secrets">
                <TextInput
                  id="set-secrets"
                  value="[PROTECTED IN SERVER ENVIRONMENT — NEVER EXPOSED]"
                  disabled
                />
              </FormField>
            </div>
          </CardBody>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs text-[#606760]">
            <ShieldCheck className="h-4 w-4 text-[#164A36]" />
            <span>Every setting modification is recorded in the Activity Audit Log.</span>
          </p>
          <Button
            type="submit"
            size="lg"
            disabled={updateMutation.isPending}
            leftIcon={<Save className="h-4 w-4" />}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </form>
      )}

      {showTelegram && (
      /* Section 4: Telegram Bot Order Notifications & Confirm/Cancel Actions */
      <Card>
        <CardHeader
          title="4. Telegram Order Bot (Personal Chat, Group & Channel)"
          subtitle="Automatically broadcast new orders with inline Confirm & Cancel buttons to your Telegram destinations."
        />
        <CardBody>
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E5E9E5] bg-[#F7F9F7] px-4 py-3">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#111111]">
                <input
                  type="checkbox"
                  checked={tgEnabled}
                  onChange={(e) => setTgEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#164A36]"
                />
                <Bot className="h-4 w-4 text-[#164A36]" />
                <span>Enable Telegram Bot Auto-Notifications &amp; Inline Order Actions</span>
              </label>

              {telegramConfig?.bot_token_configured ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F5EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#164A36]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Token Saved ({telegramConfig.bot_token_masked})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  <span>Token Not Configured</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <FormField
                label="Telegram Bot Token (@BotFather)"
                htmlFor="tg-bot-token"
                hint={
                  telegramConfig?.bot_token_configured
                    ? 'Leave blank to keep existing saved Bot Token, or paste a new token to replace it.'
                    : 'Paste the HTTP API token from @BotFather (e.g. 123456789:ABCdef...).'
                }
              >
                <div className="relative flex items-center">
                  <TextInput
                    id="tg-bot-token"
                    type={showTgToken ? 'text' : 'password'}
                    value={tgBotToken}
                    onChange={(e) => setTgBotToken(e.target.value)}
                    placeholder={
                      telegramConfig?.bot_token_configured
                        ? `Saved (${telegramConfig.bot_token_masked})`
                        : '1234567890:AAH...'
                    }
                    className="pr-10 font-mono"
                  />
                  <button
                    type="button"
                    aria-label={showTgToken ? 'Hide token' : 'Show token'}
                    onClick={() => setShowTgToken((v) => !v)}
                    className="absolute right-2.5 p-1 text-[#606760] hover:text-[#111111]"
                  >
                    {showTgToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </FormField>

              <FormField
                label="Webhook Endpoint (For Instant Button Clicks)"
                htmlFor="tg-webhook-url"
                hint="Click Register Webhook when hosted via HTTPS (e.g. Cloudflare Tunnel) or use Sync Button Clicks locally."
              >
                <TextInput
                  id="tg-webhook-url"
                  value={telegramConfig?.webhook_url ?? '/api/v1/webhooks/telegram'}
                  readOnly
                  className="bg-[#F7F8F7] font-mono text-[11px]"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                label="Personal Chat ID"
                htmlFor="tg-personal-chat"
                hint="Admin private DM chat ID (from @userinfobot)"
              >
                <TextInput
                  id="tg-personal-chat"
                  value={tgPersonalChatId}
                  onChange={(e) => setTgPersonalChatId(e.target.value)}
                  placeholder="e.g. 123456789"
                  className="font-mono"
                />
              </FormField>

              <FormField
                label="Group Chat ID"
                htmlFor="tg-group-id"
                hint="Team operations group (e.g. -1001234567890)"
              >
                <TextInput
                  id="tg-group-id"
                  value={tgGroupId}
                  onChange={(e) => setTgGroupId(e.target.value)}
                  placeholder="e.g. -1001234567890"
                  className="font-mono"
                />
              </FormField>

              <FormField
                label="Channel ID / Username"
                htmlFor="tg-channel-id"
                hint="Order channel (e.g. @novatrend_orders or -100...)"
              >
                <TextInput
                  id="tg-channel-id"
                  value={tgChannelId}
                  onChange={(e) => setTgChannelId(e.target.value)}
                  placeholder="e.g. @novatrend_orders"
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-6 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#111111]">
                <input
                  type="checkbox"
                  checked={tgNotifyOnPlaced}
                  onChange={(e) => setTgNotifyOnPlaced(e.target.checked)}
                  className="h-4 w-4 accent-[#164A36]"
                />
                <span>Auto-send when a customer places an order</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-[#111111]">
                <input
                  type="checkbox"
                  checked={tgNotifyOnPaid}
                  onChange={(e) => setTgNotifyOnPaid(e.target.checked)}
                  className="h-4 w-4 accent-[#164A36]"
                />
                <span>Notify &amp; update card when ABA PayWay payment is verified</span>
              </label>
            </div>

            {tgTestResults && (
              <div className="space-y-2 border border-[#E5E9E5] bg-[#FCFDFB] p-3.5 text-xs">
                <p className="font-semibold text-[#111111]">Last Delivery Verification Results:</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {tgTestResults.map((res) => (
                    <div
                      key={`${res.target}-${res.chat_id}`}
                      className={`flex items-start gap-2 border p-2.5 ${
                        res.ok
                          ? 'border-[#164A36]/25 bg-[#F1F6F3] text-[#164A36]'
                          : 'border-red-200 bg-red-50 text-red-800'
                      }`}
                    >
                      {res.ok ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold capitalize">{res.target}</p>
                        <p className="truncate font-mono text-[11px]">{res.chat_id}</p>
                        <p className="mt-0.5 text-[11px]">
                          {res.ok ? `Delivered (msg #${res.message_id ?? 'ok'})` : res.error}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 border border-[#E5E9E5] bg-[#FCFDFB] px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-[#164A36]" />
                <span className="font-semibold text-[#111111]">
                  {telegramConfig?.webhook_status?.has_webhook
                    ? `Webhook Mode (${telegramConfig.webhook_status.webhook_host || 'HTTPS'})`
                    : telegramConfig?.bot_token_configured
                      ? 'Real-Time Live Listener Active (Local & Cloud)'
                      : 'Configure Bot Token & Chat/Group/Channel ID below'}
                </span>
                {telegramConfig?.webhook_status?.pending_update_count ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    {telegramConfig.webhook_status.pending_update_count} pending
                  </span>
                ) : null}
              </div>

              {telegramConfig?.webhook_status?.has_webhook && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={disableWebhookMutation.isPending}
                  onClick={() => disableWebhookMutation.mutate()}
                >
                  {disableWebhookMutation.isPending
                    ? 'Switching...'
                    : 'Use Local Live Polling'}
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E5E9E5] pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={testTelegramMutation.isPending}
                  onClick={() => testTelegramMutation.mutate()}
                  leftIcon={<Send className="h-3.5 w-3.5 text-[#164A36]" />}
                >
                  {testTelegramMutation.isPending ? 'Sending Test...' : 'Send Test Message'}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={registerWebhookMutation.isPending}
                  onClick={() => registerWebhookMutation.mutate()}
                  leftIcon={<Link2 className="h-3.5 w-3.5 text-[#164A36]" />}
                >
                  {registerWebhookMutation.isPending ? 'Connecting...' : 'Register Webhook (HTTPS)'}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={pollTelegramMutation.isPending}
                  onClick={() => pollTelegramMutation.mutate()}
                  leftIcon={
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#164A36] ${
                        pollTelegramMutation.isPending ? 'animate-spin' : ''
                      }`}
                    />
                  }
                >
                  {pollTelegramMutation.isPending ? 'Syncing...' : 'Sync Button Clicks'}
                </Button>
              </div>

              <Button
                type="button"
                disabled={saveTelegramMutation.isPending}
                onClick={() => saveTelegramMutation.mutate()}
                leftIcon={<Save className="h-4 w-4" />}
              >
                {saveTelegramMutation.isPending ? 'Saving Bot Config...' : 'Save Telegram Config'}
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>
      )}
    </div>
  );
}

export function ActivityLogsPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-activity-logs', page],
    queryFn: () => settingsApi.getActivityLogs(page),
  });

  const logs = data?.logs ?? [];

  const columns: DataColumn<ActivityLogRecord>[] = [
    {
      key: 'actor',
      header: 'Staff',
      render: (log) => (
        <span className="font-medium text-[#111111]">{log.actor?.name ?? 'System'}</span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => (
        <span className="font-mono font-medium text-[#164A36]">{log.action}</span>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (log) => (
        <span className="font-mono text-[11px] text-[#606760]">
          {log.subject_type ? `${log.subject_type.split('\\').pop()} #${log.subject_id}` : '—'}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date (ICT)',
      render: (log) => (
        <span className="text-[#606760]">{formatPhnomPenhDateTime(log.created_at)}</span>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (log) => (
        <div>
          <p className="text-[#111111]">{log.description}</p>
          {log.ip_address && (
            <p className="font-mono text-[11px] text-[#858B85]">IP: {log.ip_address}</p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Logs"
        subtitle="Read-only immutable audit trail of product changes, stock adjustments, order transitions, and payment verifications."
      />

      <DataTable
        data={logs}
        columns={columns}
        keyExtractor={(log) => log.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No activity logs recorded"
        emptyDescription="Administrative actions will appear here automatically."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(log) => (
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-medium text-[#164A36]">{log.action}</span>
              <span className="text-[11px] text-[#858B85]">
                {formatPhnomPenhDateTime(log.created_at)}
              </span>
            </div>
            <p className="text-[#111111]">{log.description}</p>
            <p className="text-[11px] text-[#606760]">
              {log.actor?.name ?? 'System'}
              {log.subject_type ? ` • ${log.subject_type.split('\\').pop()} #${log.subject_id}` : ''}
            </p>
          </div>
        )}
      />
    </div>
  );
}
