import { Link } from 'react-router-dom';
import type { Product } from '../../types/api';
import { useTranslation } from '../../hooks/useTranslation';
import { cleanCatalogLabel, handleImageFallback, resolveProductImage } from '../../utils/visuals';
import { ProductPrice } from './ProductPrice';
import { WishlistButton } from './WishlistButton';
import { AddToCartButton } from './AddToCartButton';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { t } = useTranslation();
  const primaryVariant =
    product.variants?.find((v) => v.in_stock && v.available_quantity > 0) ?? product.variants?.[0];

  const hasSale = Boolean(primaryVariant?.sale_price);
  const inStock = Boolean(primaryVariant?.in_stock && (primaryVariant?.available_quantity ?? 0) > 0);
  const imageUrl = resolveProductImage(product, primaryVariant?.id);
  const brandName = cleanCatalogLabel(product.brand?.name);
  const productTitle = cleanCatalogLabel(product.name);

  return (
    <article
      data-reveal-item
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E7EAE7] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#164A36]/40 hover:shadow-[0_12px_28px_-14px_rgba(22,74,54,0.18)]"
    >
      {/* Compact Square Image Frame with Clean Quick-Add Reveal */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#FAFBFA]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={imageUrl}
            alt={productTitle}
            loading="lazy"
            onError={handleImageFallback}
            className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1">
          {hasSale && (
            <span className="rounded-full bg-[#164A36] px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] text-white shadow-sm">
              {t.product.sale}
            </span>
          )}
          {!inStock && (
            <span className="rounded-full bg-[#111111]/85 px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] text-white">
              {t.product.outOfStock}
            </span>
          )}
        </div>

        <WishlistButton
          productId={product.id}
          variantId={primaryVariant?.id}
          className="absolute right-2.5 top-2.5 h-7 w-7 rounded-full border-[#E7EAE7] bg-white/95 shadow-sm backdrop-blur-sm"
        />

        {/* Desktop Hover / Mobile Accessible Quick Add Overlay */}
        <div className="absolute inset-x-0 bottom-0 p-2 transition-all duration-200 lg:translate-y-1 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:focus-within:translate-y-0 lg:focus-within:opacity-100">
          <AddToCartButton
            variantId={primaryVariant?.id}
            inStock={inStock}
            compact
            className="w-full rounded-lg shadow-sm"
          />
        </div>
      </div>

      {/* Minimal Card Copy: Brand Name, Product Title, and Price Only */}
      <div className="flex flex-1 flex-col justify-between p-3">
        <div>
          {product.brand && (
            <Link
              to={`/brands/${product.brand.slug}`}
              className="block truncate text-[10px] font-medium uppercase tracking-[0.1em] text-[#5F665F] transition-colors hover:text-[#164A36]"
            >
              {brandName}
            </Link>
          )}

          <h3 className="mt-1 min-h-[2.125rem] line-clamp-2 text-xs font-medium leading-snug text-[#111111] sm:text-[13px]">
            <Link
              to={`/products/${product.slug}`}
              className="transition-colors hover:text-[#164A36]"
            >
              {productTitle}
            </Link>
          </h3>
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2 border-t border-[#E7EAE7]/60 pt-2">
          {primaryVariant ? <ProductPrice variant={primaryVariant} size="sm" /> : <span />}
          <span
            className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
              inStock ? 'text-[#2F7655]' : 'text-[#858B85]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${inStock ? 'bg-[#2F7655]' : 'bg-[#858B85]'}`}
            />
            {inStock ? t.product.inStock : t.product.outOfStock}
          </span>
        </div>
      </div>
    </article>
  );
}
