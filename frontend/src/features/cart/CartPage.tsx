import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, ArrowRight, ShieldCheck, Tag } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { QuantitySelector } from '../../components/product/QuantitySelector';
import { EmptyState } from '../../components/feedback/EmptyState';
import { cartApi } from '../../services/cart-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useCurrency } from '../../hooks/useCurrency';
import { useTranslation } from '../../hooks/useTranslation';
import { useToastStore } from '../../stores/toast-store';
import { cleanCatalogLabel, handleImageFallback, resolveOrderItemImage } from '../../utils/visuals';

export function CartPage() {
  const { t } = useTranslation();
  const { formatPrice } = useCurrency();
  const pushToast = useToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState(
    () => sessionStorage.getItem('novatrend_coupon_code') || ''
  );

  const { data: cart, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartApi.getCart(),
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
    mutationFn: (id: number) => cartApi.removeItem(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      pushToast({ type: 'info', title: 'Item removed from bag' });
    },
  });

  const items = cart?.items ?? [];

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
    <div className="bg-white py-5 sm:py-8">
      <PageMeta title={t.cart.title} />

      <Container>
        <Breadcrumbs items={[{ label: t.cart.title }]} />

        <h1 className="font-display text-3xl font-bold uppercase tracking-[-0.01em] text-[#111111] sm:text-4xl">
          {t.cart.title}
        </h1>

        {isLoading ? (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="h-64 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA] lg:col-span-8" />
            <div className="h-64 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA] lg:col-span-4" />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title={t.cart.emptyTitle}
              description={t.cart.emptyDesc}
              action={
                <Link
                  to="/shop"
                  className="inline-block bg-[#164A36] px-7 py-3 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
                >
                  {t.cart.continueShopping}
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Cart Items List */}
            <div className="divide-y divide-[#E7EAE7] overflow-hidden rounded-xl border border-[#E7EAE7] bg-white lg:col-span-8">
              {items.map((item) => {
                const product = item.variant?.product;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3.5">
                      <img
                        src={resolveOrderItemImage({
                          image_url: product?.image_url,
                          product_slug: product?.slug,
                        })}
                        alt={cleanCatalogLabel(product?.name ?? 'Skincare item')}
                        onError={handleImageFallback}
                        className="h-16 w-14 shrink-0 rounded-lg border border-[#E7EAE7] bg-[#FAFBFA] object-cover"
                      />
                      <div className="space-y-1">
                        {product?.brand_name && (
                          <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#5F665F]">
                            {cleanCatalogLabel(product.brand_name)}
                          </p>
                        )}
                        {product ? (
                          <Link
                            to={`/products/${product.slug}`}
                            className="text-sm font-medium text-[#111111] transition-colors hover:text-[#164A36]"
                          >
                            {cleanCatalogLabel(product.name)}
                          </Link>
                        ) : (
                          <p className="text-sm font-medium text-[#111111]">
                            Variant #{item.product_variant_id}
                          </p>
                        )}
                        <p className="text-xs text-[#5F665F]">
                          {item.variant?.variant_name} • SKU: {item.variant?.sku}
                        </p>
                        <p className="text-xs font-medium text-[#111111]">
                          Unit Price: {formatPrice(item.unit_price)}
                        </p>
                        {!item.has_sufficient_stock && (
                          <p className="text-xs font-medium text-[#B91C1C]">
                            Only {item.available_quantity} unit(s) currently available in stock.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <QuantitySelector
                        quantity={item.quantity}
                        maxQuantity={item.available_quantity}
                        disabled={updateMutation.isPending}
                        onChange={(nextQty) =>
                          updateMutation.mutate({ id: item.id, quantity: nextQty })
                        }
                      />

                      <div className="min-w-[90px] text-right">
                        <p className="text-sm font-medium text-[#111111]">
                          {formatPrice(item.line_pricing ?? item.line_total)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(item.id)}
                        aria-label={`${t.cart.remove} ${product?.name ?? ''}`}
                        className="inline-flex h-9 w-9 items-center justify-center border border-[#E7EAE7] text-[#5F665F] transition-colors hover:border-[#B91C1C] hover:text-[#B91C1C]"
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
              <div className="rounded-xl border border-[#E7EAE7] bg-[#FAFBFA] p-5">
                <h2 className="text-sm font-medium uppercase tracking-[0.12em] text-[#111111]">
                  {t.cart.orderSummary}
                </h2>

                {/* Coupon Code Field */}
                <div className="mt-5 border-t border-[#E7EAE7] pt-5">
                  <label
                    htmlFor="cart-coupon-input"
                    className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]"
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
                      className="h-10 flex-1 border border-[#E7EAE7] bg-white px-3 text-xs uppercase text-[#111111] placeholder:text-[#858B85] focus:border-[#164A36] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCouponForCheckout}
                      className="border border-[#164A36] bg-white px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#164A36] transition-colors hover:bg-[#164A36] hover:text-white"
                    >
                      {t.cart.applyCoupon}
                    </button>
                  </div>
                </div>

                {/* Totals Breakdown */}
                <dl className="mt-5 space-y-3 border-t border-[#E7EAE7] pt-5 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#5F665F]">{t.cart.subtotal}</dt>
                    <dd className="font-medium text-[#111111]">
                      {formatPrice(cart?.pricing ?? cart?.subtotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#5F665F]">{t.cart.estimatedShipping}</dt>
                    <dd className="text-xs font-medium text-[#111111]">
                      Calculated at checkout ({formatPrice('2.00')})
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="mt-6 flex h-12 w-full items-center justify-center gap-2 bg-[#164A36] px-6 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
                >
                  <span>{t.cart.proceedToCheckout}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <Link
                  to="/shop"
                  className="mt-3 block text-center text-xs font-medium text-[#5F665F] underline hover:text-[#164A36]"
                >
                  {t.cart.continueShopping}
                </Link>

                <div className="mt-5 flex items-start gap-2 border-t border-[#E7EAE7] pt-4 text-[11px] leading-relaxed text-[#5F665F]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                  <span>{t.cart.serverRecalcNotice}</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </Container>
    </div>
  );
}
