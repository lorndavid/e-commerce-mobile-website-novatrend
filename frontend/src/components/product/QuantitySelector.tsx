import { Minus, Plus } from 'lucide-react';

interface QuantitySelectorProps {
  quantity: number;
  maxQuantity?: number;
  disabled?: boolean;
  onChange: (nextQty: number) => void;
}

export function QuantitySelector({
  quantity,
  maxQuantity = 50,
  disabled = false,
  onChange,
}: QuantitySelectorProps) {
  const safeMax = Math.max(1, maxQuantity);

  return (
    <div className="inline-flex min-h-[44px] items-center overflow-hidden rounded-xl border border-[#E7EBE7] bg-white sm:h-10 sm:min-h-[40px]">
      <button
        type="button"
        disabled={disabled || quantity <= 1}
        onClick={() => onChange(Math.max(1, quantity - 1))}
        aria-label="Decrease quantity"
        className="inline-flex h-11 w-11 items-center justify-center text-[#171B18] transition-colors hover:bg-[#F1F6F3] disabled:cursor-not-allowed disabled:opacity-40 sm:h-full sm:w-10"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span
        aria-live="polite"
        className="inline-flex min-w-[2.5rem] items-center justify-center px-2 text-sm font-semibold tabular-nums text-[#171B18]"
      >
        {quantity}
      </span>
      <button
        type="button"
        disabled={disabled || quantity >= safeMax}
        onClick={() => onChange(Math.min(safeMax, quantity + 1))}
        aria-label="Increase quantity"
        className="inline-flex h-11 w-11 items-center justify-center text-[#171B18] transition-colors hover:bg-[#F1F6F3] disabled:cursor-not-allowed disabled:opacity-40 sm:h-full sm:w-10"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
