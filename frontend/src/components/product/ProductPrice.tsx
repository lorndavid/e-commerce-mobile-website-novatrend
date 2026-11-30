import { useCurrency } from '../../hooks/useCurrency';
import type { ProductVariant } from '../../types/api';

interface ProductPriceProps {
  variant?: ProductVariant | null;
  size?: 'sm' | 'md' | 'lg';
}

export function ProductPrice({ variant, size = 'md' }: ProductPriceProps) {
  const { formatPrice } = useCurrency();

  if (!variant) {
    return <span className="text-sm font-medium text-[#686E68]">—</span>;
  }

  const hasSale =
    variant.sale_price !== null &&
    Number(variant.sale_price) > 0 &&
    Number(variant.sale_price) < Number(variant.selling_price);

  const effectiveFormatted = formatPrice(variant.pricing ?? variant.effective_price);
  const originalFormatted = hasSale ? formatPrice(variant.selling_price) : null;

  const sizeClass =
    size === 'lg'
      ? 'text-xl sm:text-2xl font-semibold'
      : size === 'sm'
      ? 'text-xs font-semibold'
      : 'text-sm font-semibold';

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className={`${sizeClass} text-[#171A17]`}>{effectiveFormatted}</span>
      {hasSale && originalFormatted && (
        <span className="text-xs text-[#929892] line-through">{originalFormatted}</span>
      )}
    </div>
  );
}
