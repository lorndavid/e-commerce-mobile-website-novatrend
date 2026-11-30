import { AlertCircle } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load content',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[#E7EAE7] bg-[#FAFBFA] px-5 py-10 text-center"
    >
      <AlertCircle className="mb-2.5 h-6 w-6 text-[#B91C1C]" />
      <h3 className="text-sm font-medium text-[#111111]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#5F665F]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-full bg-[#164A36] px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
        >
          Retry
        </button>
      )}
    </div>
  );
}
