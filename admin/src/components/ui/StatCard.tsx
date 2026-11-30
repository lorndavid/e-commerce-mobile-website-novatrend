import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon?: ReactNode;
  tone?: 'default' | 'warning' | 'danger' | 'success';
}

export function StatCard({
  label,
  value,
  subValue,
  icon,
  tone = 'default',
}: StatCardProps) {
  const toneBorder =
    tone === 'danger'
      ? 'border-l-4 border-l-red-700'
      : tone === 'warning'
      ? 'border-l-4 border-l-amber-600'
      : tone === 'success'
      ? 'border-l-4 border-l-[#164A36]'
      : '';

  return (
    <div className={`border border-[#E5E8E3] bg-white p-5 ${toneBorder}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666E67]">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#171A17]">{value}</p>
          {subValue && <p className="mt-1 text-xs text-[#929892]">{subValue}</p>}
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#F0F2EE] text-[#164A36]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
