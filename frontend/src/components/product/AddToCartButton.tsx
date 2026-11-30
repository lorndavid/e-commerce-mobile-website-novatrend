import { ShoppingBag, Check } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cartApi } from '../../services/cart-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useToastStore } from '../../stores/toast-store';
import { useTranslation } from '../../hooks/useTranslation';

interface AddToCartButtonProps {
  variantId: number | undefined;
  quantity?: number;
  inStock: boolean;
  compact?: boolean;
  className?: string;
}

export function AddToCartButton({
  variantId,
  quantity = 1,
  inStock,
  compact = false,
  className = '',
}: AddToCartButtonProps) {
  const { t } = useTranslation();
  const pushToast = useToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [justAdded, setJustAdded] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!variantId) throw new Error('Please select a variant');
      return cartApi.addItem(variantId, quantity);
    },
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(['cart'], updatedCart);
      setJustAdded(true);
      pushToast({
        type: 'success',
        title: t.product.addedToCart,
      });
      setTimeout(() => setJustAdded(false), 1800);
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to add item',
        description: extractApiErrorMessage(err),
      });
    },
  });

  if (!inStock || !variantId) {
    return (
      <button
        type="button"
        disabled
        className={`inline-flex items-center justify-center rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] font-medium uppercase tracking-[0.1em] text-[#858B85] ${
          compact ? 'h-9 px-3 text-[11px]' : 'h-10 rounded-full px-6 text-xs'
        } ${className}`}
      >
        {t.product.outOfStock}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        mutation.mutate();
      }}
      disabled={mutation.isPending}
      className={`inline-flex items-center justify-center gap-2 bg-[#164A36] font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#103D2D] disabled:opacity-60 ${
        compact ? 'h-9 rounded-lg px-3.5 text-[11px]' : 'h-10 rounded-full px-6 text-xs'
      } ${className}`}
    >
      {justAdded ? (
        <>
          <Check className="h-3.5 w-3.5" />
          <span>{t.product.addedToCart}</span>
        </>
      ) : (
        <>
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>{compact ? t.product.quickAdd : t.product.addToCart}</span>
        </>
      )}
    </button>
  );
}
