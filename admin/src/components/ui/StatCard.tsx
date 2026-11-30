import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon?: ReactNode;
  tone?: 'default' | 'warning' | 'danger' | 'success';
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  subValue,
  icon,
  tone = 'default',
  onClick,
}: StatCardProps) {
  const toneAccent =
    tone === 'danger'
      ? 'border-t-2 border-t-red-700'
      : tone === 'warning'
      ? 'border-t-2 border-t-amber-600'
      : tone === 'success'
      ? 'border-t-2 border-t-[#164A36]'
      : '';

  const interactiveClass = onClick
    ? 'cursor-pointer transition-colors hover:border-[#164A36]/50 hover:bg-[#F4F7F5]/40'
    : '';

  return (
    <div
      data-kpi-card
      onClick={onClick}
      className={`border border-[#E5E9E5] bg-white p-4 sm:p-5 ${toneAccent} ${interactiveClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.08em] text-[#606760]">
            {label}
          </p>
          <p className="tabular-nums mt-2 text-xl font-semibold tracking-tight text-[#111111] sm:text-2xl">
            {value}
          </p>
          {subValue && (
            <p className="mt-1 truncate text-[11px] text-[#858B85]">{subValue}</p>
          )}
        </div>
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E9E5] bg-[#F1F6F3] text-[#164A36]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
