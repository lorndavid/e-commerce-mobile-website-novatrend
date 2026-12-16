import { useCurrency } from '../../hooks/useCurrency';
import type { ProductVariant } from '../../types/api';

interface ProductPriceProps {
  variant?: ProductVariant | null;
  size?: 'sm' | 'md' | 'lg';
}

export function ProductPrice({ variant, size = 'md' }: ProductPriceProps) {
  const { formatPrice } = useCurrency();

  if (!variant) {
    return <span className="text-sm font-medium text-[#5F665F]">—</span>;
  }

  const hasSale =
    variant.sale_price !== null &&
    Number(variant.sale_price) > 0 &&
    Number(variant.sale_price) < Number(variant.selling_price);

  const effectiveFormatted = formatPrice(variant.pricing ?? variant.effective_price);
  const originalFormatted = hasSale ? formatPrice(variant.selling_price) : null;

  const sizeClass =
    size === 'lg'
      ? 'text-xl sm:text-xl font-bold tabular-nums'
      : size === 'sm'
      ? 'text-[13px] sm:text-xs font-bold tabular-nums'
      : 'text-[15px] sm:text-sm font-bold tabular-nums';

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className={`${sizeClass} ${hasSale ? 'text-[#164A36]' : 'text-[#111111]'}`}>
        {effectiveFormatted}
      </span>
      {hasSale && originalFormatted && (
        <span className="text-xs text-[#858B85] line-through">{originalFormatted}</span>
      )}
    </div>
  );
}
