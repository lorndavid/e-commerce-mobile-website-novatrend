import { Heart } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth-store';
import { useToastStore } from '../../stores/toast-store';
import { wishlistApi } from '../../services/wishlist-api';
import { extractApiErrorMessage } from '../../services/api-client';

interface WishlistButtonProps {
  productId: number;
  variantId?: number | null;
  className?: string;
}

export function WishlistButton({ productId, variantId, className = '' }: WishlistButtonProps) {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: wishlist } = useQuery({
    queryKey: ['wishlist', user?.id],
    queryFn: () => wishlistApi.getWishlist(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const existingItem = wishlist?.items?.find((item) => item.product_id === productId);
  const isSaved = Boolean(existingItem);

  const toggleMutation = useMutation({
    mutationFn: async () => {
      if (existingItem) {
        return wishlistApi.removeItem(existingItem.id);
      }
      return wishlistApi.addItem(productId, variantId);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['wishlist', user?.id], updated);
      pushToast({
        type: 'success',
        title: existingItem ? 'Removed from Wishlist' : 'Saved to Wishlist',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Wishlist error',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      pushToast({
        type: 'info',
        title: 'Sign in to save items to your wishlist',
      });
      navigate('/login');
      return;
    }
    toggleMutation.mutate();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={toggleMutation.isPending}
      aria-label={isSaved ? 'Remove from wishlist' : 'Add to wishlist'}
      aria-pressed={isSaved}
      className={`inline-flex items-center justify-center border border-[#E7EAE7] bg-white text-[#111111] transition-colors hover:border-[#164A36] hover:text-[#164A36] ${className}`}
    >
      <Heart className={`h-4 w-4 ${isSaved ? 'fill-[#164A36] text-[#164A36]' : ''}`} />
    </button>
  );
}
