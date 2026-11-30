import type { ReactNode } from 'react';
import { PackageSearch } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center border border-[#E7EAE7] bg-[#FAFBFA] px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center bg-[#F1F6F3] text-[#164A36]">
        <PackageSearch className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-medium text-[#111111]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5F665F]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
