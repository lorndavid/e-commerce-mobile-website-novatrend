import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Save } from 'lucide-react';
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
import type { ActivityLogRecord } from '../../types/admin';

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Configure Cambodia localization, USD/KHR exchange rate, shipping fees, and FEFO expiry alert thresholds."
      />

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
