import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { EmptyState, ErrorState, TableSkeleton } from '../feedback/FeedbackComponents';
import { Pagination } from './Pagination';

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  sortKey?: string;
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataColumn<T>[];
  keyExtractor: (row: T) => string | number;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (sortKey: string) => void;
  pagination?: {
    currentPage: number;
    lastPage: number;
    total?: number;
    onPageChange: (page: number) => void;
  };
  mobileCardRender?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  isLoading = false,
  isError = false,
  errorMessage = 'Failed to fetch data.',
  onRetry,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  sortBy,
  sortDir,
  onSortChange,
  pagination,
  mobileCardRender,
  onRowClick,
}: DataTableProps<T>) {
  if (isLoading) {
    return <TableSkeleton rows={6} />;
  }

  if (isError) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="border border-[#E5E9E5] bg-white">
      {/* Mobile Card View when custom renderer is provided */}
      {mobileCardRender && (
        <div className="divide-y divide-[#E5E9E5] md:hidden">
          {data.map((row) => (
            <div key={keyExtractor(row)} className="p-4">
              {mobileCardRender(row)}
            </div>
          ))}
        </div>
      )}

      {/* Desktop / Responsive Table */}
      <div className={`overflow-x-auto ${mobileCardRender ? 'hidden md:block' : ''}`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5E9E5] bg-[#F7F8F7] text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
            <tr>
              {columns.map((col) => {
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                    ? 'text-center'
                    : 'text-left';

                const isSorted = col.sortKey && sortBy === col.sortKey;

                return (
                  <th key={col.key} className={`px-4 py-3 ${alignClass} ${col.className ?? ''}`}>
                    {col.sortKey && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => onSortChange(col.sortKey!)}
                        className={`inline-flex items-center gap-1 uppercase transition-colors hover:text-[#111111] ${
                          isSorted ? 'text-[#164A36]' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : (
                            <ArrowDown className="h-3 w-3" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-[#858B85]" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9E5]">
            {data.map((row) => (
              <tr
                key={keyExtractor(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors hover:bg-[#F4F7F5]/65 ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {columns.map((col) => {
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';
                  return (
                    <td
                      key={col.key}
                      className={`px-4 py-3.5 align-middle text-[#111111] ${alignClass} ${
                        col.className ?? ''
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <Pagination
          currentPage={pagination.currentPage}
          lastPage={pagination.lastPage}
          total={pagination.total}
          onPageChange={pagination.onPageChange}
        />
      )}
    </div>
  );
}
