import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="py-3 sm:py-4">
      <ol className="scrollbar-hide flex flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs text-[#626B64] sm:text-[13px]">
        <li className="shrink-0">
          <Link to="/" className="transition-colors hover:text-[#164A36]">
            Home
          </Link>
        </li>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="flex shrink-0 items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5 text-[#929A93]" aria-hidden="true" />
              {item.href && !isLast ? (
                <Link to={item.href} className="transition-colors hover:text-[#164A36]">
                  {item.label}
                </Link>
              ) : (
                <span className="max-w-[200px] truncate font-semibold text-[#171B18] sm:max-w-none" aria-current="page">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
