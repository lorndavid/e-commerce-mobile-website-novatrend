import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, ArrowRight, ShieldCheck, Tag, RotateCcw, Sparkles } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { QuantitySelector } from '../../components/product/QuantitySelector';
import { ProductCard } from '../../components/product/ProductCard';
import { EmptyState } from '../../components/feedback/EmptyState';
import { cartApi } from '../../services/cart-api';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useCurrency } from '../../hooks/useCurrency';
import { useTranslation } from '../../hooks/useTranslation';
import { useToastStore } from '../../stores/toast-store';
import { cleanCatalogLabel, handleImageFallback, resolveOrderItemImage } from '../../utils/visuals';
import { buildBreadcrumbSchema } from '../../utils/seo';

interface RemovedItemUndo {
  variantId: number;
  quantity: number;
  name: string;
}

export function CartPage() {
  const { t } = useTranslation();
  const { formatPrice } = useCurrency();
  const pushToast = useToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState(
    () => sessionStorage.getItem('novatrend_coupon_code') || ''
  );
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [lastRemoved, setLastRemoved] = useState<RemovedItemUndo | null>(null);

  const { data: cart, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartApi.getCart(),
  });

  const { data: routineRecs } = useQuery({
    queryKey: ['bag-routine-recommendations'],
    queryFn: () => productApi.getProducts({ is_featured: true, in_stock: true, per_page: 4 }),
    staleTime: 60_000,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: number; quantity: number }) =>
      cartApi.updateItem(id, quantity),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Stock limit reached',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (item: { id: number; variantId: number; quantity: number; name: string }) => {
      const updated = await cartApi.removeItem(item.id);
      return { updated, removed: item };
    },
    onSuccess: ({ updated, removed }) => {
      queryClient.setQueryData(['cart'], updated);
      setLastRemoved({
        variantId: removed.variantId,
        quantity: removed.quantity,
        name: removed.name,
      });
      pushToast({ type: 'info', title: 'Item removed from bag' });
    },
  });

  const undoMutation = useMutation({
    mutationFn: (undo: RemovedItemUndo) => cartApi.addItem(undo.variantId, undo.quantity),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      setLastRemoved(null);
      pushToast({ type: 'success', title: 'Item restored to your bag' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Could not restore item',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const clearBagMutation = useMutation({
    mutationFn: async () => {
      let latest = cart;
      for (const item of cart?.items ?? []) {
        latest = await cartApi.removeItem(item.id);
      }
      return latest;
    },
    onSuccess: (updated) => {
      if (updated) queryClient.setQueryData(['cart'], updated);
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
      setConfirmClearOpen(false);
      pushToast({ type: 'info', title: 'Shopping bag cleared' });
    },
    onError: (err) => {
      setConfirmClearOpen(false);
      pushToast({
        type: 'error',
        title: 'Failed to clear bag',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const items = cart?.items ?? [];
  const inBagVariantIds = new Set(items.map((i) => i.product_variant_id));
  const recommendedProducts = (routineRecs?.products ?? [])
    .filter((p) => !p.variants?.some((v) => inBagVariantIds.has(v.id)))
    .slice(0, 4);

  const handleSaveCouponForCheckout = () => {
    const clean = couponCode.trim().toUpperCase();
    setCouponCode(clean);
    if (clean) {
      sessionStorage.setItem('novatrend_coupon_code', clean);
      pushToast({
        type: 'info',
        title: `Coupon "${clean}" saved for checkout verification`,
        description: 'The backend server will validate and apply your discount during checkout.',
      });
    } else {
      sessionStorage.removeItem('novatrend_coupon_code');
    }
  };

  return (
    <div className="bg-[#FCFDFB] py-5 sm:py-8">
      <PageMeta
        title={t.cart.title}
        description="Review items in your NovaTrend shopping bag and check out fast using ABA PayWay KHQR or Cash on Delivery ($1.50 J&T Express & Vireak Buntham)."
        canonicalPath="/cart"
        keywords="NovaTrend shopping bag, skincare cart Cambodia, ABA KHQR checkout"
        jsonLd={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: t.cart.title, path: '/cart' },
        ])}
      />

      <Container>
        <Breadcrumbs items={[{ label: t.cart.title }]} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#171B18] sm:text-4xl">
            {t.cart.title}
          </h1>

          {items.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClearOpen ? (
                <div className="flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
                  <span className="font-medium text-red-800">Clear all items?</span>
                  <button
                    type="button"
                    disabled={clearBagMutation.isPending}
                    onClick={() => clearBagMutation.mutate()}
                    className="font-semibold text-red-700 underline hover:text-red-900"
                  >
                    Yes, clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(false)}
                    className="text-[#626B64] hover:text-[#171B18]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="rounded-full border border-[#E7EBE7] bg-white px-4 py-1.5 text-xs font-medium text-[#626B64] transition-colors hover:border-red-300 hover:text-red-700"
                >
                  Clear Bag
                </button>
              )}
            </div>
          )}
        </div>

        {/* Undo Recently Removed Banner */}
        {lastRemoved && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#164A36]/25 bg-[#F1F6F3] px-4 py-2.5 text-xs text-[#171B18]"
          >
            <span>
              Removed <strong>{cleanCatalogLabel(lastRemoved.name)}</strong> from bag.
            </span>
            <button
              type="button"
              disabled={undoMutation.isPending}
              onClick={() => undoMutation.mutate(lastRemoved)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#164A36] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Undo Remove</span>
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-2xl border border-[#E7EBE7] bg-white lg:col-span-8" />
            <div className="h-64 animate-pulse rounded-2xl border border-[#E7EBE7] bg-white lg:col-span-4" />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title={t.cart.emptyTitle}
              description={t.cart.emptyDesc}
              action={
                <Link
                  to="/shop"
                  className="inline-flex h-11 items-center rounded-full bg-[#164A36] px-7 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
                >
                  {t.cart.continueShopping}
                </Link>
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile Quick Summary & Instant Checkout Jump Bar */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#164A36]/20 bg-[#F1F6F3] px-4 py-3 lg:hidden">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#626B64]">
                  {cart?.items_count ?? items.length}{' '}
                  {(cart?.items_count ?? items.length) === 1 ? 'item' : 'items'} in bag
                </p>
                <p className="text-base font-bold tabular-nums text-[#171B18]">
                  {formatPrice(cart?.pricing ?? cart?.subtotal)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-[#164A36] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
              >
                <span>Checkout</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-6 lg:mt-6 lg:grid-cols-12">
            {/* Cart Items List */}
            <div className="divide-y divide-[#E7EBE7] overflow-hidden rounded-2xl border border-[#E7EBE7] bg-white lg:col-span-8">
              {items.map((item) => {
                const product = item.variant?.product;
                const cleanName = cleanCatalogLabel(product?.name ?? `Variant #${item.product_variant_id}`);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
                  >
                    <div className="flex items-start gap-3.5">
                      <img
                        src={resolveOrderItemImage({
                          image_url: product?.image_url,
                          product_slug: product?.slug,
                        })}
                        alt={cleanName}
                        onError={handleImageFallback}
                        className="h-20 w-20 shrink-0 rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] object-cover sm:h-18 sm:w-16"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        {product?.brand_name && (
                          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#626B64] sm:text-[10px]">
                            {cleanCatalogLabel(product.brand_name)}
                          </p>
                        )}
                        {product ? (
                          <Link
                            to={`/products/${product.slug}`}
                            className="block text-[15px] font-semibold leading-snug text-[#171B18] transition-colors hover:text-[#164A36] sm:text-sm"
                          >
                            {cleanName}
                          </Link>
                        ) : (
                          <p className="text-[15px] font-semibold leading-snug text-[#171B18] sm:text-sm">
                            {cleanName}
                          </p>
                        )}
                        <p className="text-xs text-[#626B64]">
                          {cleanCatalogLabel(item.variant?.variant_name)} · SKU: {item.variant?.sku}
                        </p>
                        <p className="text-xs font-medium tabular-nums text-[#171B18]">
                          Unit: {formatPrice(item.unit_price)}
                        </p>
                        {!item.has_sufficient_stock && (
                          <p className="text-xs font-medium text-[#B42318]">
                            Only {item.available_quantity} unit(s) currently available in stock.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-[#F1F4F1] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                      <QuantitySelector
                        quantity={item.quantity}
                        maxQuantity={item.available_quantity}
                        disabled={updateMutation.isPending}
                        onChange={(nextQty) =>
                          updateMutation.mutate({ id: item.id, quantity: nextQty })
                        }
                      />

                      <div className="min-w-[84px] text-right">
                        <p className="text-sm font-semibold tabular-nums text-[#171B18]">
                          {formatPrice(item.line_pricing ?? item.line_total)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          removeMutation.mutate({
                            id: item.id,
                            variantId: item.product_variant_id,
                            quantity: item.quantity,
                            name: cleanName,
                          })
                        }
                        aria-label={`${t.cart.remove} ${product?.name ?? ''}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7EBE7] text-[#626B64] transition-colors hover:border-[#B42318] hover:text-[#B42318]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Cart Summary Panel */}
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-[#E7EBE7] bg-white p-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#171B18]">
                  {t.cart.orderSummary}
                </h2>

                {/* Coupon Code Field */}
                <div className="mt-5 border-t border-[#E7EBE7] pt-5">
                  <label
                    htmlFor="cart-coupon-input"
                    className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#171B18]"
                  >
                    <Tag className="h-3.5 w-3.5 text-[#164A36]" />
                    <span>{t.cart.couponCode}</span>
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="cart-coupon-input"
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder={t.cart.couponPlaceholder}
                      className="min-h-[44px] flex-1 rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] px-3.5 text-base uppercase text-[#171B18] placeholder:text-[#929A93] focus:border-[#164A36] focus:bg-white focus:outline-none sm:h-10 sm:min-h-[40px] sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCouponForCheckout}
                      className="min-h-[44px] rounded-xl border border-[#164A36] bg-white px-4 text-xs font-semibold text-[#164A36] transition-colors hover:bg-[#164A36] hover:text-white sm:h-10 sm:min-h-[40px]"
                    >
                      {t.cart.applyCoupon}
                    </button>
                  </div>
                </div>

                {/* Totals Breakdown */}
                <dl className="mt-5 space-y-3 border-t border-[#E7EBE7] pt-5 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#626B64]">{t.cart.subtotal}</dt>
                    <dd className="font-semibold tabular-nums text-[#171B18]">
                      {formatPrice(cart?.pricing ?? cart?.subtotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#626B64]">{t.cart.estimatedShipping}</dt>
                    <dd className="text-xs font-medium text-[#171B18]">
                      Flat rate ({formatPrice('1.50')})
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#164A36] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#103D2D]"
                >
                  <span>{t.cart.proceedToCheckout}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <Link
                  to="/shop"
                  className="mt-3 block text-center text-xs font-medium text-[#626B64] underline hover:text-[#164A36]"
                >
                  {t.cart.continueShopping}
                </Link>

                <div className="mt-5 flex items-start gap-2 border-t border-[#E7EBE7] pt-4 text-xs leading-relaxed text-[#626B64] sm:text-[11px]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                  <span>{t.cart.serverRecalcNotice}</span>
                </div>
              </div>
            </aside>
            </div>
          </>
        )}

        {/* Pair With Your Routine Shelf */}
        {recommendedProducts.length > 0 && (
          <section className="mt-10 border-t border-[#E7EBE7] pt-8 sm:mt-14 sm:pt-10">
            <div className="mb-4 flex items-center gap-2 sm:mb-5">
              <Sparkles className="h-4 w-4 text-[#164A36]" />
              <h2 className="font-display text-xl font-bold text-[#171B18] sm:text-2xl">
                Pair With Your Routine
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {recommendedProducts.map((product) => (
                <ProductCard key={`bag-rec-${product.id}`} product={product} />
              ))}
            </div>
          </section>
        )}
      </Container>
    </div>
  );
}
