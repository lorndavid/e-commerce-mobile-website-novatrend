import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { Product } from '../../types/api';
import { useTranslation } from '../../hooks/useTranslation';
import { cleanCatalogLabel, handleImageFallback, resolveProductImage } from '../../utils/visuals';
import { seedProductDetailCache } from '../../utils/prefetch';
import { ProductPrice } from './ProductPrice';
import { WishlistButton } from './WishlistButton';
import { AddToCartButton } from './AddToCartButton';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const warmProduct = () => seedProductDetailCache(queryClient, product);
  const primaryVariant =
    product.variants?.find((v) => v.in_stock && v.available_quantity > 0) ?? product.variants?.[0];

  const sellingNum = primaryVariant ? Number(primaryVariant.selling_price) : 0;
  const saleNum = primaryVariant?.sale_price ? Number(primaryVariant.sale_price) : 0;
  const hasRealSale = saleNum > 0 && sellingNum > 0 && saleNum < sellingNum;
  const discountPct = hasRealSale
    ? Math.max(1, Math.round(((sellingNum - saleNum) / sellingNum) * 100))
    : 0;

  const inStock = Boolean(
    primaryVariant?.in_stock && (primaryVariant?.available_quantity ?? 0) > 0
  );
  const imageUrl = resolveProductImage(product, primaryVariant?.id);
  const brandName = cleanCatalogLabel(product.brand?.name);
  const productTitle = cleanCatalogLabel(product.name);

  // Concern / highlight badge from real catalog data (no fake promo spam)
  const rawConcern = product.details?.skin_concerns?.[0] ?? product.category?.name ?? '';
  const concernLabel = rawConcern
    ? rawConcern.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : '';

  // Concise single-line clinical benefit or variant subtitle matching Mobile card
  const subtitle =
    cleanCatalogLabel(product.short_description) ||
    product.details?.benefits?.[0] ||
    (primaryVariant ? cleanCatalogLabel(primaryVariant.variant_name) : '');

  return (
    <article
      data-reveal-item
      className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-[#E7EBE7] bg-white transition-all duration-200 hover:border-[#D7DED8] hover:shadow-[0_12px_28px_-16px_rgba(16,61,45,0.2)]"
    >
      {/* Minimalist Square Neutral Studio Frame + Top-Left Concern Pill + Bottom-Right Wishlist */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#F7F9F7] p-2.5 sm:p-3.5">
        <Link
          to={`/products/${product.slug}`}
          onMouseEnter={warmProduct}
          onFocus={warmProduct}
          onTouchStart={warmProduct}
          className="block h-full w-full"
        >
          <img
            src={imageUrl}
            alt={productTitle}
            loading="lazy"
            onError={handleImageFallback}
            className="h-full w-full rounded-[10px] object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </Link>

        {/* Top-left subtle botanical / out-of-stock pill */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1 sm:left-3 sm:top-3">
          {!inStock ? (
            <span className="rounded-md bg-[#171B18]/85 px-2 py-0.5 text-[11px] font-medium text-white sm:text-[10px]">
              {t.product.outOfStock}
            </span>
          ) : concernLabel ? (
            <span className="max-w-[125px] truncate rounded-md bg-[#171B18] px-2 py-0.5 text-[11px] font-medium tracking-[0.01em] text-white sm:max-w-none sm:text-[10px]">
              {concernLabel}
            </span>
          ) : null}
        </div>

        {/* Bottom-right outline Wishlist circle button matching Mobile UI */}
        <WishlistButton
          productId={product.id}
          variantId={primaryVariant?.id}
          className="absolute bottom-2.5 right-2.5 h-9 w-9 rounded-full border-[#E7EBE7] bg-white/95 shadow-2xs sm:bottom-3 sm:right-3"
        />
      </div>

      {/* Calm Minimalist Typography Body */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#626B64] sm:text-[10px] sm:tracking-[0.08em]">
            {product.brand ? (
              <Link
                to={`/brands/${product.brand.slug}`}
                className="truncate transition-colors hover:text-[#164A36]"
              >
                {brandName}
              </Link>
            ) : (
              <span />
            )}
            <span className="hidden shrink-0 text-[#929A93] sm:inline">{product.country_of_origin}</span>
          </div>

          <h3 className="font-display mt-1 line-clamp-2 min-h-[2.35rem] text-[13px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#171B18] sm:min-h-[2.45rem] sm:text-[14px]">
            <Link
              to={`/products/${product.slug}`}
              onMouseEnter={warmProduct}
              onFocus={warmProduct}
              className="transition-colors hover:text-[#164A36]"
            >
              {productTitle}
            </Link>
          </h3>

          {subtitle && (
            <p className="mt-1 line-clamp-1 text-xs leading-snug text-[#626B64] sm:text-[11px]">
              {subtitle}
            </p>
          )}
        </div>

        <div className="mt-3 space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            {primaryVariant ? <ProductPrice variant={primaryVariant} size="md" /> : <span />}

            {discountPct > 0 && (
              <span className="rounded bg-[#164A36] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white sm:text-[10px]">
                {discountPct}% off
              </span>
            )}
          </div>

          <AddToCartButton
            variantId={primaryVariant?.id}
            inStock={inStock}
            compact
            className="w-full"
          />
        </div>
      </div>
    </article>
  );
}
