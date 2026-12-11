import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { AbaPayWayBadgeIcon } from './AbaPayWayTrustBadges';
import type {
  OrderRecord,
  PayWayMobileKhqrSession,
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
  session: PayWayMobileKhqrSession | null;
  stage: PayWayUiStage;
  verificationResult: PayWayVerificationResult | null;
  errorMessage: string | null;
  loadingKhqr?: boolean;
  compact?: boolean;
  onOpenKhqr: () => void;
  onVerifyStatus: () => void;
  onRetryPrepare: () => void;
}

export function PayWayHostedPanel({
  order,
  session,
  stage,
  verificationResult,
  errorMessage,
  loadingKhqr = false,
  compact = false,
  onOpenKhqr,
  onVerifyStatus,
  onRetryPrepare,
}: PayWayHostedPanelProps) {
  const isTerminalPaid = stage === 'approved';
  const isProblem = stage === 'cancelled' || stage === 'declined' || stage === 'error';
  const tranRef = session?.tran_id || order.payments?.[0]?.provider_reference;

  return (
    <section
      aria-label="ABA PayWay KHQR Payment"
      className={
        compact
          ? 'mt-5 space-y-3 border-t border-[#E7EAE7] pt-4'
          : 'mx-auto mt-6 max-w-xl overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white p-5 shadow-[0_12px_28px_-18px_rgba(0,90,124,0.18)] sm:p-6'
      }
    >
      {!compact && (
        <div className="flex items-center justify-between gap-3 border-b border-[#EEF2F6] pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <AbaPayWayBadgeIcon className="h-10 w-10" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#0F172A]">ABA PayWay (KHQR)</h2>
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
                  className="mt-3.5 inline-flex h-9 items-center rounded-full bg-[#164A36] px-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#103D2D]"
                >
                  View Order Receipt
                </Link>
              </div>
            </div>
          </div>
        )}

        {!isTerminalPaid && (stage === 'pending' || stage === 'verifying' || stage === 'ready') && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE8EE] bg-[#F4FAFC] px-3.5 py-2.5 text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2">
              {stage === 'verifying' || loadingKhqr ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#005A7C]" />
              ) : (
                <Clock className="h-4 w-4 shrink-0 text-[#005A7C]" />
              )}
              <span>
                {loadingKhqr
                  ? 'Generating ABA KHQR code...'
                  : stage === 'verifying'
                  ? 'Verifying payment with ABA PayWay...'
                  : 'Awaiting ABA KHQR payment confirmation'}
              </span>
            </span>
            {compact && (
              <span className="shrink-0 font-mono text-[10px] font-medium text-[#5F665F]">
                {tranRef || order.order_number}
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
              {stage === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
              )}
              <div className="space-y-1">
                <p className="font-semibold text-[#B91C1C]">
                  {stage === 'cancelled'
                    ? 'Payment Cancelled'
                    : stage === 'declined'
                    ? 'Payment Declined'
                    : 'Unable to Prepare ABA KHQR'}
                </p>
                <p>{errorMessage || verificationResult?.message || 'Payment not completed.'}</p>
                <p className="text-[11px] text-[#5F665F]">
                  Check merchant-profile configuration with ABA PayWay support if KHQR is unavailable.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explicit KHQR & Server Verification Controls */}
      {!isTerminalPaid && (
        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={loadingKhqr || stage === 'verifying'}
            onClick={onOpenKhqr}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#005A7C] px-5 text-xs font-semibold tracking-[0.04em] text-white shadow-sm transition-colors hover:bg-[#004466] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <QrCode className="h-4 w-4" />
            <span>
              {loadingKhqr
                ? 'Generating ABA KHQR...'
                : session
                ? 'Show ABA KHQR'
                : 'Pay with ABA KHQR'}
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

            {(isProblem || !session) && (
              <button
                type="button"
                disabled={loadingKhqr}
                onClick={onRetryPrepare}
                className="inline-flex h-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-xs font-medium text-[#0F172A] hover:border-[#005A7C] disabled:opacity-50"
              >
                New KHQR
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
