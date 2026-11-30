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
      className="flex flex-col items-center justify-center border border-[#E7EAE7] bg-[#FAFBFA] px-6 py-14 text-center"
    >
      <AlertCircle className="mb-3 h-8 w-8 text-[#B91C1C]" />
      <h3 className="text-base font-medium text-[#111111]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#5F665F]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 bg-[#164A36] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
        >
          Retry
        </button>
      )}
    </div>
  );
}
