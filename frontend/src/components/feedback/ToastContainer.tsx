import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '../../stores/toast-store';

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-start gap-3 border border-[#E8EAE5] bg-white p-4 shadow-lg"
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#164A36]" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
          )}
          {toast.type === 'info' && (
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#2F7655]" />
          )}
          <div className="flex-1">
            <p className="text-sm font-semibold text-[#171A17]">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-[#686E68]">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#929892] hover:text-[#171A17]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
