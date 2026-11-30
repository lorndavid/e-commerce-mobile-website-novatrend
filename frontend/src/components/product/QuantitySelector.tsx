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
    <div className="inline-flex h-11 items-center border border-[#E8EAE5] bg-white">
      <button
        type="button"
        disabled={disabled || quantity <= 1}
        onClick={() => onChange(Math.max(1, quantity - 1))}
        aria-label="Decrease quantity"
        className="inline-flex h-full w-10 items-center justify-center text-[#171A17] transition-colors hover:bg-[#F8F8F4] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span
        aria-live="polite"
        className="inline-flex min-w-[2.5rem] items-center justify-center px-2 text-sm font-medium text-[#171A17]"
      >
        {quantity}
      </span>
      <button
        type="button"
        disabled={disabled || quantity >= safeMax}
        onClick={() => onChange(Math.min(safeMax, quantity + 1))}
        aria-label="Increase quantity"
        className="inline-flex h-full w-10 items-center justify-center text-[#171A17] transition-colors hover:bg-[#F8F8F4] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
