import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  lastPage: number;
  total?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  lastPage,
  total,
  onPageChange,
}: PaginationProps) {
  if (lastPage <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E8E3] bg-white px-4 py-3 text-xs">
      <div className="text-[#666E67]">
        Page <strong className="text-[#171A17]">{currentPage}</strong> of{' '}
        <strong className="text-[#171A17]">{lastPage}</strong>
        {typeof total === 'number' && ` (${total} total records)`}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36] disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= lastPage}
          aria-label="Next page"
          className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36] disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
