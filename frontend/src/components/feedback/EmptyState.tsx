import type { ReactNode } from 'react';
import { PackageSearch } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#E7EAE7] bg-[#FAFBFA] px-5 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F1F6F3] text-[#164A36]">
        <PackageSearch className="h-5 w-5" />
      </div>
      <h3 className="text-base font-medium text-[#111111]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#5F665F]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
