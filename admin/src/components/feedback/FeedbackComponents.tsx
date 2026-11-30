import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, Inbox, X } from 'lucide-react';
import { useAdminToastStore } from '../../stores/admin-toast-store';

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="divide-y divide-[#E5E9E5] border border-[#E5E9E5] bg-white">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div className="h-3.5 w-1/4 animate-pulse bg-[#F1F6F3]" />
          <div className="h-3.5 w-1/3 animate-pulse bg-[#F7F8F7]" />
          <div className="h-3.5 w-1/6 animate-pulse bg-[#F7F8F7]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-[#E5E9E5] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center border border-[#E5E9E5] bg-[#F1F6F3] text-[#164A36]">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-medium text-[#111111]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#606760]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load operational data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center border border-red-200 bg-red-50/40 px-6 py-12 text-center"
    >
      <AlertCircle className="mb-2.5 h-7 w-7 text-red-700" />
      <h3 className="text-sm font-medium text-[#111111]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#606760]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 bg-[#164A36] px-4 py-2 text-xs font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#103D2D]"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function ToastContainer() {
  const toasts = useAdminToastStore((s) => s.toasts);
  const dismissToast = useAdminToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-3 border border-[#E5E9E5] bg-white p-4 shadow-md"
        >
          {t.type === 'success' && (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
          )}
          {t.type === 'error' && (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          )}
          {t.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2F7655]" />}
          <div className="flex-1">
            <p className="text-xs font-medium text-[#111111]">{t.title}</p>
            {t.description && <p className="mt-0.5 text-[11px] text-[#606760]">{t.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss toast"
            className="text-[#858B85] transition-colors hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
