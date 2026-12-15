import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { PayWayPluginStatus } from '../../hooks/usePayWayPlugin';
import { AbaPayWayBadgeIcon } from './AbaPayWayTrustBadges';
import type {
  OrderRecord,
  PayWayCheckoutInstructions,
  PayWayVerificationResult,
} from '../../types/api';

export type PayWayUiStage =
  | 'ready'
  | 'pending'
  | 'verifying'
  | 'approved'
  | 'cancelled'
  | 'declined'
  | 'error';

interface PayWayHostedPanelProps {
  order: OrderRecord;
  session: PayWayCheckoutInstructions;
  stage: PayWayUiStage;
  verificationResult: PayWayVerificationResult | null;
  errorMessage: string | null;
  pluginStatus: PayWayPluginStatus;
  pluginError: string | null;
  compact?: boolean;
  hideLaunchPrompt?: boolean;
  onLaunchPayWay: () => void;
  onVerifyStatus: () => void;
  onRetryPrepare: () => void;
  onReloadPlugin: () => void;
  onCloseTransaction?: () => void;
  isClosingTransaction?: boolean;
}

export function PayWayHostedPanel({
  order,
  session,
  stage,
  verificationResult,
  errorMessage,
  pluginStatus,
  pluginError,
  compact = false,
  hideLaunchPrompt = false,
  onLaunchPayWay,
  onVerifyStatus,
  onRetryPrepare,
  onReloadPlugin,
  onCloseTransaction,
  isClosingTransaction = false,
}: PayWayHostedPanelProps) {
  const isTerminalPaid = stage === 'approved';
  const isProblem = stage === 'cancelled' || stage === 'declined' || stage === 'error';

  const requestForm = (
    <form
      id="aba_merchant_request"
      target="aba_webservice"
      method="POST"
      action={session.purchase_url}
      className="hidden"
    >
      {Object.entries(session.form_fields).map(([name, value]) => (
        <input
          key={name}
          id={name === 'cancel_url' && value ? 'payway_cancel_url' : undefined}
          type="hidden"
          name={name}
          value={value ?? ''}
        />
      ))}
    </form>
  );

  // Seamless 1-click launch mode on checkout: mount the signed #aba_merchant_request form
  // without showing an intermediate "Ready to pay / Open ABA PayWay" card before the modal pops up.
  if (hideLaunchPrompt && !isTerminalPaid && !isProblem && pluginStatus !== 'error') {
    return (
      <div aria-live="polite" className="mt-5">
        {requestForm}
        <button
          type="button"
          disabled
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#005A7C] px-6 text-xs font-semibold tracking-[0.04em] text-white opacity-90 shadow-sm"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Opening ABA PayWay...</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="ABA PayWay Hosted Checkout"
      className={
        compact
          ? 'mt-5 space-y-3 border-t border-[#E7EAE7] pt-4'
          : 'mx-auto mt-6 max-w-xl overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white p-5 shadow-[0_12px_28px_-18px_rgba(0,90,124,0.18)] sm:p-6'
      }
    >
      {/* Signed POST form targeted at aba_webservice; checkout2-0.js injects the hosted window */}
      {requestForm}

      {!compact && (
        <div className="flex items-center justify-between gap-3 border-b border-[#EEF2F6] pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <AbaPayWayBadgeIcon className="h-10 w-10" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#0F172A]">ABA PayWay</h2>
              <p className="truncate font-mono text-[11px] text-[#64748B]">
                {order.order_number}
              </p>
            </div>
          </div>

          <span className="shrink-0 text-sm font-bold text-[#0F172A]">
            ${order.financials.grand_total} {order.financials.currency}
          </span>
        </div>
      )}

      {/* Explicit Status Feedback */}
      <div aria-live="polite" className={compact ? 'space-y-3' : 'mt-3.5 space-y-3'}>
        {!compact && pluginStatus === 'loading' && !isTerminalPaid && (
          <div className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569]">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#005A7C]" />
            <span>Loading official ABA PayWay checkout...</span>
          </div>
        )}

        {!compact && pluginStatus === 'ready' && stage === 'ready' && (
          <div className="flex items-center gap-2 rounded-xl bg-[#F4FAFC] px-3.5 py-2.5 text-xs font-medium text-[#005A7C]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Ready to pay with ABA PayWay.</span>
          </div>
        )}

        {pluginStatus === 'error' && !isTerminalPaid && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B91C1C]/25 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{pluginError || 'Failed to load ABA PayWay plugin.'}</span>
            </span>
            <button
              type="button"
              onClick={onReloadPlugin}
              className="rounded-full border border-[#B91C1C]/40 bg-white px-3 py-1 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              Retry
            </button>
          </div>
        )}

        {isTerminalPaid && (
          <div
            role="status"
            className="rounded-xl border border-[#164A36]/25 bg-[#F1F6F3] p-4 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-[#164A36]">
                  Payment Approved &amp; Verified Server-Side
                </p>
                {verificationResult?.apv && (
                  <p className="mt-1 font-mono text-[11px] text-[#475569]">
                    Approval Code (APV): {verificationResult.apv}
                  </p>
                )}
                <Link
                  to={`/order-success/${order.order_number}`}
                  className="mt-3.5 inline-flex h-9 items-center rounded-full bg-[#164A36] px-5 text-[11px] font-semibold tracking-[0.04em] text-white hover:bg-[#103D2D]"
                >
                  View Order Receipt
                </Link>
              </div>
            </div>
          </div>
        )}

        {(stage === 'pending' || stage === 'verifying') && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE8EE] bg-[#F4FAFC] px-3.5 py-2.5 text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2">
              {stage === 'verifying' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#005A7C]" />
              ) : (
                <Clock className="h-4 w-4 shrink-0 text-[#005A7C]" />
              )}
              <span>
                {stage === 'verifying'
                  ? 'Verifying payment with ABA PayWay...'
                  : 'Awaiting payment completion in ABA PayWay'}
              </span>
            </span>
            {compact && (
              <span className="shrink-0 font-mono text-[10px] font-medium text-[#5F665F]">
                {order.order_number}
              </span>
            )}
          </div>
        )}

        {isProblem && (
          <div
            role="alert"
            className="rounded-xl border border-[#B91C1C]/25 bg-[#FEF2F2] p-3.5 text-xs text-[#111111]"
          >
            <div className="flex items-start gap-2.5">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
              <div className="space-y-1">
                <p className="font-semibold text-[#B91C1C]">
                  {stage === 'cancelled'
                    ? 'Payment Cancelled'
                    : stage === 'declined'
                    ? 'Payment Declined'
                    : 'Payment Verification Error'}
                </p>
                <p>{errorMessage || verificationResult?.message || 'Payment not completed.'}</p>
                <p className="text-[11px] text-[#5F665F]">
                  Check merchant-profile configuration with ABA PayWay support if a method or currency is unavailable.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clean Explicit Actions */}
      {!isTerminalPaid && (
        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={pluginStatus !== 'ready' || stage === 'verifying'}
            onClick={onLaunchPayWay}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#005A7C] px-5 text-xs font-semibold tracking-[0.04em] text-white shadow-sm transition-colors hover:bg-[#004466] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CreditCard className="h-4 w-4" />
            <span>
              {pluginStatus === 'loading'
                ? 'Loading ABA PayWay...'
                : stage === 'pending'
                ? 'Re-open ABA PayWay Checkout'
                : 'Open ABA PayWay Checkout'}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={stage === 'verifying'}
              onClick={onVerifyStatus}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${stage === 'verifying' ? 'animate-spin' : ''}`} />
              <span>Verify Payment Status</span>
            </button>

            {isProblem && (
              <button
                type="button"
                onClick={onRetryPrepare}
                className="inline-flex h-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-xs font-medium text-[#0F172A] hover:border-[#005A7C]"
              >
                Prepare Fresh Session
              </button>
            )}
          </div>

          {onCloseTransaction && (stage === 'pending' || isProblem) && (
            <button
              type="button"
              disabled={isClosingTransaction}
              onClick={onCloseTransaction}
              className="inline-flex h-8 w-full items-center justify-center rounded-full border border-[#E7EBE7] bg-white px-4 text-[11px] font-medium text-[#626B64] transition-colors hover:border-[#B42318]/40 hover:text-[#B42318] disabled:opacity-50"
            >
              {isClosingTransaction ? 'Closing ABA Session...' : 'Cancel & Close ABA Session'}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
