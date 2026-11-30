import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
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
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-[#E7EAE7] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#164A36]/45 hover:shadow-[0_14px_30px_-14px_rgba(22,74,54,0.18)]"
    >
      {/* Video-Style Studio Pedestal Image Frame (#F4F6F4) + Top-Right Square Wishlist Button */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#F4F6F4] p-4">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={imageUrl}
            alt={productTitle}
            loading="lazy"
            onError={handleImageFallback}
            className="h-full w-full rounded-md object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
          {hasSale ? (
            <span className="rounded-sm bg-[#164A36] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-white">
              {t.product.sale}
            </span>
          ) : !inStock ? (
            <span className="rounded-sm bg-[#111111]/85 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-white">
              {t.product.outOfStock}
            </span>
          ) : (
            <span className="rounded-sm bg-white/95 px-2 py-0.5 text-[9px] font-medium text-[#164A36] shadow-2xs">
              Popular
            </span>
          )}
        </div>

        <WishlistButton
          productId={product.id}
          variantId={primaryVariant?.id}
          className="absolute right-3 top-3 h-8 w-8 rounded-md border-[#E7EAE7] bg-white shadow-2xs"
        />
      </div>

      {/* Video-Style Condensed Uppercase Product Copy + Bottom Price & Action Bar */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            {product.brand ? (
              <Link
                to={`/brands/${product.brand.slug}`}
                className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5F665F] transition-colors hover:text-[#164A36]"
              >
                {brandName}
              </Link>
            ) : (
              <span />
            )}

            <span
              className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
                inStock ? 'text-[#2F7655]' : 'text-[#858B85]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  inStock ? 'bg-[#2F7655]' : 'bg-[#858B85]'
                }`}
              />
              {inStock ? t.product.inStock : t.product.outOfStock}
            </span>
          </div>

          <h3 className="font-display mt-1 line-clamp-2 min-h-[2.25rem] text-lg font-bold uppercase leading-[1.12] tracking-[0.01em] text-[#111111]">
            <Link
              to={`/products/${product.slug}`}
              className="transition-colors hover:text-[#164A36]"
            >
              {productTitle}
            </Link>
          </h3>

          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#5F665F]">
            <span className="font-medium">4.8</span>
            <div className="flex items-center gap-0.5 text-[#164A36]">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star key={idx} className="h-2.5 w-2.5 fill-current" />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E7EAE7] pt-3">
          {primaryVariant ? <ProductPrice variant={primaryVariant} size="sm" /> : <span />}

          <AddToCartButton
            variantId={primaryVariant?.id}
            inStock={inStock}
            compact
            className="rounded-md bg-[#111111] px-3 hover:bg-[#164A36]"
          />
        </div>
      </div>
    </article>
  );
}
