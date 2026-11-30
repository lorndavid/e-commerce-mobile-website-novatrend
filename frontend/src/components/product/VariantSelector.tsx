import type { ProductVariant } from '../../types/api';
import { useTranslation } from '../../hooks/useTranslation';

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedVariantId: number;
  onSelect: (variant: ProductVariant) => void;
}

export function VariantSelector({
  variants,
  selectedVariantId,
  onSelect,
}: VariantSelectorProps) {
  const { t } = useTranslation();

  if (!variants || variants.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium uppercase tracking-[0.12em] text-[#111111]">
          {t.product.selectVariant}
        </span>
        <span className="text-[#5F665F]">
          {variants.find((v) => v.id === selectedVariantId)?.variant_name}
        </span>
      </div>

      <div role="radiogroup" aria-label={t.product.selectVariant} className="flex flex-wrap gap-2">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedVariantId;
          const isAvailable = variant.in_stock && variant.available_quantity > 0;

          return (
            <button
              key={variant.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(variant)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isSelected
                  ? 'border-[#164A36] bg-[#164A36] text-white'
                  : isAvailable
                  ? 'border-[#E7EAE7] bg-white text-[#111111] hover:border-[#164A36]'
                  : 'border-[#E7EAE7] bg-[#FAFBFA] text-[#858B85] line-through'
              }`}
            >
              {variant.variant_name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
