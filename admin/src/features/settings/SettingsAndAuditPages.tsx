import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Save } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { FormField, TextInput } from '../../components/forms/FormControls';
import { Pagination } from '../../components/tables/Pagination';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import { settingsApi } from '../../services/settings-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDateTime } from '../../utils/date';

export function SettingsPage() {
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const { data: settings = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => settingsApi.getSettings(),
  });

  const [storeName, setStoreName] = useState('NovaTrend Beauty Cambodia');
  const [usdToKhrRate, setUsdToKhrRate] = useState('4100.0000');
  const [shippingFeeUsd, setShippingFeeUsd] = useState('2.00');
  const [expiryWarningDays, setExpiryWarningDays] = useState('90');

  useEffect(() => {
    if (settings.length > 0) {
      const findVal = (key: string, fallback: string) =>
        settings.find((s) => s.key === key)?.value ?? fallback;
      setStoreName(findVal('store_name', 'NovaTrend Beauty Cambodia'));
      setUsdToKhrRate(findVal('usd_to_khr_rate', '4100.0000'));
      setShippingFeeUsd(findVal('default_shipping_fee_usd', '2.00'));
      setExpiryWarningDays(findVal('expiry_warning_days', '90'));
    }
  }, [settings]);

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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="System & Commerce Settings" />
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="System & Commerce Settings" />
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="System, Currency & Inventory Settings"
        subtitle="Configure Cambodia localization, USD/KHR exchange rate, shipping fees, and FEFO expiry alert thresholds."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* General & Localization */}
        <div className="border border-[#E5E8E3] bg-white p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            1. General & Cambodia Localization
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
        </div>

        {/* Currency & Commerce */}
        <div className="border border-[#E5E8E3] bg-white p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            2. Accounting Currency & Exchange Rate (BCMath Exact)
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
        </div>

        {/* Inventory & Payment Public Configuration */}
        <div className="border border-[#E5E8E3] bg-white p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            3. FEFO Inventory & Payment Gateways (Public Metadata Only)
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
        </div>

        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-xs text-[#666E67]">
            <ShieldCheck className="h-4 w-4 text-[#164A36]" />
            <span>Every setting modification is recorded in the Activity Audit Log.</span>
          </p>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
          >
            <Save className="h-4 w-4" />
            <span>{updateMutation.isPending ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrative Activity Audit Logs"
        subtitle="Read-only immutable audit trail of product changes, price updates, stock adjustments, order transitions, and payment verifications."
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No activity logs recorded"
          description="Administrative actions will appear here automatically."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Timestamp (ICT)</th>
                  <th className="px-4 py-3">Staff Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Entity / Subject ID</th>
                  <th className="px-4 py-3">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatPhnomPenhDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {log.actor?.name ?? 'System'}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-[#171A17]">{log.description}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#666E67]">
                      {log.subject_type
                        ? `${log.subject_type.split('\\').pop()} #${log.subject_id}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#929892]">
                      {log.ip_address ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={data?.meta?.current_page ?? 1}
            lastPage={data?.meta?.last_page ?? 1}
            total={data?.meta?.total}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
