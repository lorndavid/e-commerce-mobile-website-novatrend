import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { PayWayPluginStatus } from '../../hooks/usePayWayPlugin';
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
  onLaunchPayWay: () => void;
  onVerifyStatus: () => void;
  onRetryPrepare: () => void;
  onReloadPlugin: () => void;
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
  onLaunchPayWay,
  onVerifyStatus,
  onRetryPrepare,
  onReloadPlugin,
}: PayWayHostedPanelProps) {
  const isTerminalPaid = stage === 'approved';
  const isProblem = stage === 'cancelled' || stage === 'declined' || stage === 'error';
  const isSandbox = session.purchase_url.includes('checkout-sandbox.payway.com.kh');

  return (
    <section
      aria-label="ABA PayWay Hosted Checkout"
      className={
        compact
          ? 'mt-5 overflow-hidden rounded-2xl border border-[#E7EAE7] bg-white p-4 shadow-[0_14px_32px_-20px_rgba(17,17,17,0.22)] sm:p-5'
          : 'mx-auto mt-6 max-w-2xl rounded-xl border border-[#E7EAE7] bg-white p-5 sm:p-7'
      }
    >
      {/* Signed POST form targeted at aba_webservice; checkout2-0.js injects the visible modal/iframe */}
      <form
        id="aba_merchant_request"
        target="aba_webservice"
        method="POST"
        action={session.purchase_url}
      >
        {Object.entries(session.form_fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value ?? ''} />
        ))}
      </form>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7EAE7] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F6F3] px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#164A36]">
            <ShieldCheck className="h-3 w-3" />
            <span>ABA PayWay Sandbox Checkout</span>
          </span>
          <h2 className="mt-2 text-lg font-medium text-[#111111] sm:text-xl">
            Complete Payment for Order {order.order_number}
          </h2>
          <p className="mt-0.5 text-xs text-[#5F665F]">
            Transaction Reference:{' '}
            <strong className="font-mono text-[#111111]">{session.tran_id}</strong>
          </p>
        </div>

        <div className="rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] px-3.5 py-2 text-right">
          <span className="block text-[10px] uppercase tracking-[0.1em] text-[#5F665F]">
            Authoritative Server Total
          </span>
          <span className="text-base font-semibold text-[#111111]">
            ${order.financials.grand_total} {order.financials.currency}
          </span>
        </div>
      </div>

      {/* Plugin Status Indicator */}
      <div
        aria-live="polite"
        className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] px-3.5 py-2.5 text-xs"
      >
        {pluginStatus === 'loading' && (
          <span className="inline-flex items-center gap-2 text-[#5F665F]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#164A36]" />
            <span>Loading official ABA PayWay checkout plugin...</span>
          </span>
        )}
        {pluginStatus === 'ready' && (
          <span className="inline-flex items-center gap-2 text-[#164A36]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>ABA PayWay plugin ready. Click below when you are ready to pay.</span>
          </span>
        )}
        {pluginStatus === 'error' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[#B91C1C]">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{pluginError || 'Failed to load ABA PayWay plugin.'}</span>
            </span>
            <button
              type="button"
              onClick={onReloadPlugin}
              className="rounded-full border border-[#B91C1C]/40 bg-white px-3 py-1 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              Retry Plugin Load
            </button>
          </div>
        )}
      </div>

      {/* Explicit Payment State Presentations */}
      {isTerminalPaid && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-xl border border-[#164A36]/30 bg-[#F1F6F3] p-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#164A36]" />
            <div className="flex-1 text-xs leading-relaxed">
              <p className="text-sm font-semibold text-[#164A36]">
                Payment Approved & Verified Server-Side
              </p>
              <p className="mt-1 text-[#111111]">
                {verificationResult?.message ||
                  'Your payment has been confirmed via ABA PayWay Check Transaction verification.'}
              </p>
              {verificationResult?.apv && (
                <p className="mt-1 font-mono text-[11px] text-[#5F665F]">
                  Approval Code (APV): {verificationResult.apv}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  to={`/order-success/${order.order_number}`}
                  className="inline-flex h-9 items-center rounded-full bg-[#164A36] px-5 text-[11px] font-medium uppercase tracking-[0.1em] text-white hover:bg-[#103D2D]"
                >
                  View Order Confirmation
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {(stage === 'pending' || stage === 'verifying') && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-xl border border-[#E7EAE7] bg-[#FAFBFA] p-4 text-xs text-[#111111]"
        >
          <div className="flex items-start gap-2.5">
            {stage === 'verifying' ? (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#164A36]" />
            ) : (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
            )}
            <div>
              <p className="font-medium text-[#111111]">
                {stage === 'verifying'
                  ? 'Verifying payment status with Laravel & ABA PayWay...'
                  : 'Awaiting Payment Completion'}
              </p>
              <p className="mt-1 text-[#5F665F]">
                Complete payment in the ABA PayWay checkout window, then click Verify Payment Status to confirm server-side.
              </p>
            </div>
          </div>
        </div>
      )}

      {isProblem && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-xs text-[#111111]"
        >
          <div className="flex items-start gap-2.5">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
            <div className="space-y-1.5">
              <p className="font-semibold text-[#B91C1C]">
                {stage === 'cancelled'
                  ? 'Payment Cancelled'
                  : stage === 'declined'
                  ? 'Payment Declined'
                  : 'Payment Verification / Gateway Error'}
              </p>
              <p className="text-[#111111]">
                {errorMessage ||
                  verificationResult?.message ||
                  'The payment could not be completed.'}
              </p>
              <p className="text-[11px] text-[#5F665F]">
                If a payment method (KHQR, Card, ABA Pay) or currency (USD/KHR) is unavailable or rejected, confirm your merchant-profile configuration with ABA PayWay support.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Explicit User Actions (Never auto-submitted on page load) */}
      {!isTerminalPaid && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pluginStatus !== 'ready' || stage === 'verifying'}
            onClick={onLaunchPayWay}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#164A36] px-6 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#103D2D] disabled:cursor-not-allowed disabled:opacity-50"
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

          <button
            type="button"
            disabled={stage === 'verifying'}
            onClick={onVerifyStatus}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#164A36] bg-white px-5 text-xs font-medium uppercase tracking-[0.1em] text-[#164A36] transition-colors hover:bg-[#F1F6F3] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${stage === 'verifying' ? 'animate-spin' : ''}`} />
            <span>Verify Payment Status</span>
          </button>

          {(stage === 'cancelled' || stage === 'declined' || stage === 'error') && (
            <button
              type="button"
              onClick={onRetryPrepare}
              className="inline-flex h-10 items-center justify-center rounded-full border border-[#E7EAE7] bg-[#FAFBFA] px-4 text-xs font-medium text-[#111111] hover:border-[#164A36]"
            >
              Prepare Fresh Session
            </button>
          )}
        </div>
      )}

      {isSandbox && !isTerminalPaid && (
        <details className="mt-5 rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] px-4 py-3 text-xs text-[#5F665F]">
          <summary className="cursor-pointer font-medium text-[#111111]">
            ABA PayWay Sandbox Card &amp; Hosted Flow Guide
          </summary>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-[11px] leading-relaxed">
            <li>Click &ldquo;Open ABA PayWay Checkout&rdquo; above to launch the ABA modal popup.</li>
            <li>Select &ldquo;Visa/Master Debit Card&rdquo; (or ABA KHQR / ABA Pay) inside the hosted window.</li>
            <li>
              Enter an official ABA sandbox test card (Success Mastercard: <code className="font-mono text-[#111111]">5156 8399 3770 6777</code>, Exp <code className="font-mono text-[#111111]">01/30</code>, CVV <code className="font-mono text-[#111111]">993</code>; Visa 3DS: <code className="font-mono text-[#111111]">4286 0900 0000 0206</code>, Exp <code className="font-mono text-[#111111]">04/30</code>, CVV <code className="font-mono text-[#111111]">777</code>; Declined Visa: <code className="font-mono text-[#111111]">4156 8399 3770 6777</code>).
            </li>
            <li>After completion or popup close, status is verified server-side with Laravel before marking your order paid.</li>
          </ol>
        </details>
      )}
    </section>
  );
}
