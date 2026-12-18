import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { ProductPrice } from '../../components/product/ProductPrice';
import { AddToCartButton } from '../../components/product/AddToCartButton';
import { EmptyState } from '../../components/feedback/EmptyState';
import { wishlistApi } from '../../services/wishlist-api';
import { useAuthStore } from '../../stores/auth-store';
import { useToastStore } from '../../stores/toast-store';
import { cleanCatalogLabel, handleImageFallback, resolveProductImage } from '../../utils/visuals';
import { useTranslation } from '../../hooks/useTranslation';

export function WishlistPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const { data: wishlist, isLoading } = useQuery({
    queryKey: ['wishlist', user?.id],
    queryFn: () => wishlistApi.getWishlist(),
    enabled: Boolean(user),
  });

  const removeMutation = useMutation({
    mutationFn: (itemId: number) => wishlistApi.removeItem(itemId),
    onSuccess: (updated) => {
      queryClient.setQueryData(['wishlist', user?.id], updated);
      pushToast({ type: 'info', title: 'Item removed from wishlist' });
    },
  });

  if (!user) {
    return (
      <div className="py-10">
        <PageMeta title={t.nav.wishlist} noindex canonicalPath="/wishlist" />
        <Container>
          <Breadcrumbs items={[{ label: t.nav.wishlist }]} />
          <EmptyState
            title="Sign in to view your saved wishlist"
            description="Create a NovaTrend account or sign in to save your favorite skincare and cosmetics across devices."
            action={
              <Link
                to="/login"
                className="inline-block bg-[#164A36] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white"
              >
                {t.nav.signIn}
              </Link>
            }
          />
        </Container>
      </div>
    );
  }

  const items = wishlist?.items ?? [];

  return (
    <div className="bg-[#FCFDFB] py-5 sm:py-8">
      <PageMeta title={t.nav.wishlist} noindex canonicalPath="/wishlist" />
      <Container>
        <Breadcrumbs items={[{ label: t.nav.wishlist }]} />
        <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#171B18] sm:text-4xl">
          {t.nav.wishlist}
        </h1>

        <div className="mt-8">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-48 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="Your wishlist is currently empty"
              description="Save products while browsing our catalog to revisit them anytime."
              action={
                <Link
                  to="/shop"
                  className="inline-block bg-[#164A36] px-6 py-3 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
                >
                  {t.home.shopNow}
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const product = item.product;
                if (!product) return null;
                const variant = item.variant ?? product.variants?.[0];
                const inStock = Boolean(variant && variant.in_stock && variant.available_quantity > 0);

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E7EBE7] bg-white p-4 transition-all duration-200 hover:border-[#164A36]/40 hover:shadow-sm"
                  >
                    <div className="flex gap-3.5">
                      <Link
                        to={`/products/${product.slug}`}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E7EBE7] bg-[#F7F9F7]"
                      >
                        <img
                          src={resolveProductImage(product, variant?.id)}
                          alt={cleanCatalogLabel(product.name)}
                          onError={handleImageFallback}
                          className="h-full w-full object-cover"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        {product.brand && (
                          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#626B64]">
                            {cleanCatalogLabel(product.brand.name)}
                          </p>
                        )}
                        <Link
                          to={`/products/${product.slug}`}
                          className="mt-0.5 line-clamp-2 text-[15px] font-semibold text-[#171B18] transition-colors hover:text-[#164A36] sm:text-sm"
                        >
                          {cleanCatalogLabel(product.name)}
                        </Link>
                        {variant && (
                          <p className="mt-0.5 text-xs text-[#626B64]">{variant.variant_name}</p>
                        )}
                        <div className="mt-2">
                          <ProductPrice variant={variant} size="sm" />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-[#E7EBE7] pt-3">
                      <AddToCartButton
                        variantId={variant?.id}
                        inStock={inStock}
                        compact
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(item.id)}
                        aria-label="Remove from wishlist"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7EBE7] text-[#626B64] transition-colors hover:border-[#B42318] hover:text-[#B42318]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}
