import type { ReactNode } from 'react';
import { PackageSearch } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center border border-[#E8EAE5] bg-[#F8F8F4] px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center bg-[#F4F1E9] text-[#164A36]">
        <PackageSearch className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-semibold text-[#171A17]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#686E68]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
