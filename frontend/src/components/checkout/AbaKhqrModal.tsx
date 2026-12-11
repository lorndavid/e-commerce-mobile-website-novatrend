import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  TimerOff,
  X,
} from 'lucide-react';
import { AbaPayWayBadgeIcon } from './AbaPayWayTrustBadges';
import { cleanCatalogLabel } from '../../utils/visuals';
import type {
  OrderRecord,
  PayWayMobileKhqrSession,
  PayWayVerificationResult,
} from '../../types/api';
import type { PayWayUiStage } from './PayWayHostedPanel';

interface AbaKhqrModalProps {
  open: boolean;
  order: OrderRecord;
  session: PayWayMobileKhqrSession | null;
  loadingSession: boolean;
  sessionError: string | null;
  stage: PayWayUiStage;
  verificationResult: PayWayVerificationResult | null;
  statusMessage: string | null;
  closingTransaction: boolean;
  onCloseModal: () => void;
  onRefreshQr: () => void;
  onVerifyNow: () => void;
  onCloseTransaction: () => void;
  onViewReceipt: () => void;
}

function normalizeQrImageSrc(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `data:image/png;base64,${trimmed}`;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatKhqrAmount(rawAmount: string, currency: string): string {
  const num = Number(rawAmount);
  if (!Number.isFinite(num)) return rawAmount;
  if (currency.toUpperCase() === 'KHR') {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(num));
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

function computeRemainingSeconds(session: PayWayMobileKhqrSession | null): number {
  if (!session) return 0;
  const expiresMs = Date.parse(session.expires_at);
  if (!Number.isNaN(expiresMs)) {
    return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
  }
  return Math.max(0, (session.lifetime_minutes || 15) * 60);
}

export function AbaKhqrModal({
  open,
  order,
  session,
  loadingSession,
  sessionError,
  stage,
  verificationResult,
  statusMessage,
  closingTransaction,
  onCloseModal,
  onRefreshQr,
  onVerifyNow,
  onCloseTransaction,
  onViewReceipt,
}: AbaKhqrModalProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeRemainingSeconds(session)
  );
  const [copiedKhqr, setCopiedKhqr] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    setRemainingSeconds(computeRemainingSeconds(session));
    setConfirmCancel(false);
    setCopiedKhqr(false);
  }, [session?.tran_id, session?.expires_at]);

  useEffect(() => {
    if (!open || !session || stage === 'approved') return;

    const tick = () => setRemainingSeconds(computeRemainingSeconds(session));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [open, session, stage]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'approved') {
        onCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stage, onCloseModal]);

  if (!open) return null;

  const isApproved = stage === 'approved';
  const isExpired = Boolean(session) && remainingSeconds <= 0 && !isApproved;
  const isWarning = Boolean(session) && remainingSeconds > 0 && remainingSeconds <= 120 && !isApproved;
  const qrSrc = normalizeQrImageSrc(session?.qr_image);
  const merchantName = cleanCatalogLabel(session?.merchant_name) || 'NovaTrend Beauty Cambodia';
  const currency = (session?.currency || order.financials.currency || 'USD').toUpperCase();
  const formattedAmount = formatKhqrAmount(
    session?.amount || order.financials.grand_total,
    currency
  );

  const handleDownloadQr = () => {
    if (!qrSrc) return;
    const link = document.createElement('a');
    link.href = qrSrc;
    link.download = `NovaTrend-KHQR-${order.order_number}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleCopyKhqr = async () => {
    if (!session?.qr_string || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(session.qr_string);
      setCopiedKhqr(true);
      window.setTimeout(() => setCopiedKhqr(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aba-khqr-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#081B37]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-[404px] flex-col overflow-hidden rounded-t-[24px] border border-[#DCE4EC] bg-[#F7F9F7] shadow-[0_24px_60px_-16px_rgba(8,27,55,0.45)] sm:rounded-[24px]">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E7EBE7] bg-white px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <AbaPayWayBadgeIcon className="h-8 w-8 rounded-[8px]" />
            <div className="min-w-0">
              <h2
                id="aba-khqr-modal-title"
                className="truncate text-[15px] font-bold tracking-tight text-[#171B18]"
              >
                ABA KHQR
              </h2>
              <p className="truncate font-mono text-[11px] text-[#626B64]">
                {order.order_number}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {session && !isApproved && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                  isExpired
                    ? 'border-[#E1232E]/30 bg-[#FEF2F2] text-[#E1232E]'
                    : isWarning
                    ? 'border-[#B7791F]/30 bg-[#FEF8EC] text-[#B7791F]'
                    : 'border-[#E7EBE7] bg-[#F7F9F7] text-[#475569]'
                }`}
              >
                <Clock className="h-3 w-3" />
                <span>{isExpired ? 'Expired' : formatCountdown(remainingSeconds)}</span>
              </span>
            )}

            {!isApproved && (
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Close ABA KHQR modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E7EBE7] bg-white text-[#171B18] transition-colors hover:bg-[#F1F4F1]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-5">
          {isApproved ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#164A36] text-white shadow-[0_12px_24px_-8px_rgba(22,74,54,0.45)]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#171B18]">
                Payment Approved
              </h3>
              <p className="mt-1 text-xs text-[#626B64]">
                Verified securely with ABA PayWay
                {verificationResult?.apv ? ` · APV ${verificationResult.apv}` : ''}
              </p>
              <button
                type="button"
                onClick={onViewReceipt}
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#103D2D]"
              >
                View Order Receipt
              </button>
            </div>
          ) : loadingSession || (!session && !sessionError) ? (
            <div className="flex flex-col items-center py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#005A7C]" />
              <p className="mt-3 text-xs font-medium text-[#475569]">
                Generating official ABA KHQR code...
              </p>
            </div>
          ) : sessionError && !session ? (
            <div
              role="alert"
              className="rounded-2xl border border-[#B42318]/25 bg-white p-5 text-center"
            >
              <AlertCircle className="mx-auto h-7 w-7 text-[#B42318]" />
              <p className="mt-2.5 text-sm font-semibold text-[#171B18]">
                Unable to generate ABA KHQR
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#626B64]">{sessionError}</p>
              <button
                type="button"
                onClick={onRefreshQr}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-[#005A7C] px-5 text-xs font-semibold text-white hover:bg-[#004466]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          ) : session ? (
            <div className="mx-auto flex max-w-[304px] flex-col items-center">
              {/* Subtle Live Status Pill */}
              <div
                role="status"
                aria-live="polite"
                className="mb-3.5 inline-flex items-center gap-2 rounded-full border border-[#E7EBE7] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#475569]"
              >
                {stage === 'verifying' ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[#005A7C]" />
                ) : (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#237A50]" />
                )}
                <span>
                  {stage === 'verifying'
                    ? 'Verifying payment with ABA PayWay...'
                    : 'Auto-verifying · Scan with ABA Mobile'}
                </span>
              </div>

              {/* Official NBC Bakong KHQR Digital Card */}
              <div className="w-full overflow-hidden rounded-[20px] border border-[#EAEEF2] bg-white shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)]">
                {/* Bakong Bravery Red (#E1232E) Header with Diagonal Fold */}
                <div className="relative h-[54px] w-full">
                  <svg
                    viewBox="0 0 304 54"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="block h-full w-full"
                  >
                    <polygon points="0,0 304,0 304,54 292,42 0,42" fill="#E1232E" />
                  </svg>
                  <div className="absolute inset-x-0 top-0 flex h-[42px] items-center justify-center">
                    <span className="text-[17px] font-black tracking-[0.18em] text-white">
                      KHQR
                    </span>
                  </div>
                </div>

                {/* Merchant & Tabular Amount */}
                <div className="px-5 pb-3.5 pt-1">
                  <p className="truncate text-[13px] font-medium text-black">
                    {merchantName}
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-[26px] font-extrabold leading-none tracking-[-0.02em] text-black tabular-nums">
                      {formattedAmount}
                    </span>
                    <span className="text-xs font-bold tracking-wider text-black">
                      {currency}
                    </span>
                  </div>
                </div>

                {/* Perforated Receipt Divider */}
                <div className="w-full border-t border-dashed border-[#D0D5DD]" />

                {/* Unobstructed QR Quiet Zone */}
                <div className="relative flex items-center justify-center p-4">
                  <div
                    className={`flex h-[212px] w-[212px] items-center justify-center transition-opacity ${
                      isExpired ? 'opacity-15' : 'opacity-100'
                    }`}
                  >
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt={`ABA KHQR code for order ${order.order_number}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <p className="px-4 text-center text-xs text-[#626B64]">
                        Open with ABA Bank below to complete payment.
                      </p>
                    )}
                  </div>

                  {isExpired && (
                    <div className="absolute inset-0 flex items-center justify-center p-4">
                      <div className="rounded-xl border border-[#E1232E]/35 bg-white/95 px-4 py-3 text-center shadow-sm">
                        <TimerOff className="mx-auto h-5 w-5 text-[#E1232E]" />
                        <p className="mt-1 text-xs font-bold text-[#171B18]">KHQR Expired</p>
                        <button
                          type="button"
                          onClick={onRefreshQr}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#E1232E] hover:underline"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Refresh QR</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Error or Declined Notice */}
              {statusMessage && (
                <div
                  role="alert"
                  className="mt-3 w-full rounded-xl border border-[#B42318]/25 bg-[#FEF2F2] px-3 py-2 text-center text-[11.5px] text-[#B42318]"
                >
                  {statusMessage}
                </div>
              )}

              {/* Primary Action: Open ABA Mobile when deeplink available */}
              <div className="mt-4 w-full space-y-2.5">
                {session.abapay_deeplink && (
                  <a
                    href={session.abapay_deeplink}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#005A7C] px-5 text-xs font-semibold tracking-[0.04em] text-white shadow-sm transition-colors hover:bg-[#004466]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Open with ABA Bank</span>
                  </a>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!qrSrc}
                    onClick={handleDownloadQr}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#D7DED8] bg-white px-2.5 text-[11.5px] font-medium text-[#171B18] transition-colors hover:border-[#164A36] disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save QR</span>
                  </button>

                  <button
                    type="button"
                    disabled={!session.qr_string}
                    onClick={() => void handleCopyKhqr()}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#D7DED8] bg-white px-2.5 text-[11.5px] font-medium text-[#171B18] transition-colors hover:border-[#164A36] disabled:opacity-45"
                  >
                    {copiedKhqr ? (
                      <Check className="h-3.5 w-3.5 text-[#164A36]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKhqr ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={stage === 'verifying'}
                    onClick={onVerifyNow}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#005A7C]/35 bg-white px-2.5 text-[11.5px] font-semibold text-[#005A7C] transition-colors hover:bg-[#F4FAFC] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${stage === 'verifying' ? 'animate-spin' : ''}`}
                    />
                    <span>Verify</span>
                  </button>
                </div>

                {/* Quiet Footer Controls */}
                <div className="flex items-center justify-center gap-4 pt-1 text-[11.5px]">
                  <button
                    type="button"
                    disabled={loadingSession}
                    onClick={onRefreshQr}
                    className="font-medium text-[#475569] hover:text-[#171B18] hover:underline"
                  >
                    New QR
                  </button>
                  <span className="text-[#CBD5E1]">·</span>
                  {confirmCancel ? (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={closingTransaction}
                        onClick={onCloseTransaction}
                        className="font-semibold text-[#B42318] hover:underline"
                      >
                        {closingTransaction ? 'Closing...' : 'Confirm Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        className="text-[#626B64] hover:underline"
                      >
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(true)}
                      className="font-medium text-[#B42318] hover:underline"
                    >
                      Cancel Payment
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
