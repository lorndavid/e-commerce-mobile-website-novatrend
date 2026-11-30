import { Link } from 'react-router-dom';
import type { Product } from '../../types/api';
import { resolveProductImage } from '../../utils/visuals';
import { ProductPrice } from './ProductPrice';
import { WishlistButton } from './WishlistButton';
import { AddToCartButton } from './AddToCartButton';
import { useTranslation } from '../../hooks/useTranslation';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { t } = useTranslation();

  const primaryVariant =
    product.variants?.find((v) => v.in_stock && v.available_quantity > 0) ??
    product.variants?.[0];

  const isOnSale =
    primaryVariant &&
    primaryVariant.sale_price !== null &&
    Number(primaryVariant.sale_price) > 0 &&
    Number(primaryVariant.sale_price) < Number(primaryVariant.selling_price);

  const inStock = Boolean(primaryVariant && primaryVariant.in_stock && primaryVariant.available_quantity > 0);
  const imageUrl = resolveProductImage(product, primaryVariant?.id);

  return (
    <article
      data-gsap-reveal
      className="group relative flex flex-col border border-[#E8EAE5] bg-white transition-colors hover:border-[#164A36]/50"
    >
      {/* Image & Badges */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F8F8F4]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={imageUrl}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-103"
          />
        </Link>

        {/* Top-left Status Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {isOnSale && (
            <span className="bg-[#164A36] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-white">
              {t.product.sale}
            </span>
          )}
          {!inStock && (
            <span className="bg-[#171A17] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-white">
              {t.product.outOfStock}
            </span>
          )}
        </div>

        {/* Top-right Wishlist Button */}
        <div className="absolute right-3 top-3">
          <WishlistButton
            productId={product.id}
            variantId={primaryVariant?.id}
            className="h-8 w-8"
          />
        </div>
      </div>

      {/* Product Info */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          {product.brand && (
            <Link
              to={`/brands/${product.brand.slug}`}
              className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#686E68] transition-colors hover:text-[#164A36]"
            >
              {product.brand.name}
            </Link>
          )}

          <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[#171A17]">
            <Link
              to={`/products/${product.slug}`}
              className="transition-colors group-hover:text-[#164A36]"
            >
              {product.name}
            </Link>
          </h3>

          {primaryVariant && (
            <p className="mt-1 text-xs text-[#929892]">
              {primaryVariant.variant_name}
              {product.variants.length > 1 ? ` (+${product.variants.length - 1} more)` : ''}
            </p>
          )}
        </div>

        <div className="mt-4 space-y-3 border-t border-[#E8EAE5]/70 pt-3">
          <div className="flex items-center justify-between gap-2">
            <ProductPrice variant={primaryVariant} />
            <span
              className={`text-[11px] font-medium ${
                inStock ? 'text-[#2F7655]' : 'text-[#929892]'
              }`}
            >
              {inStock ? t.product.inStock : t.product.outOfStock}
            </span>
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
