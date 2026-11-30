import { Link } from 'react-router-dom';
import type { Product } from '../../types/api';
import { useTranslation } from '../../hooks/useTranslation';
import { resolveProductImage } from '../../utils/visuals';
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

  return (
    <article
      data-reveal-item
      className="group flex h-full flex-col border border-[#E7EAE7] bg-white transition-colors duration-200 hover:border-[#164A36]/45"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#FAFBFA]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={imageUrl}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {hasSale && (
            <span className="bg-[#164A36] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-white">
              {t.product.sale}
            </span>
          )}
          {!inStock && (
            <span className="bg-[#111111]/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-white">
              {t.product.outOfStock}
            </span>
          )}
        </div>

        <WishlistButton
          productId={product.id}
          variantId={primaryVariant?.id}
          className="absolute right-3 top-3 h-8 w-8 rounded-full border-[#E7EAE7] bg-white/95"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          {product.brand && (
            <Link
              to={`/brands/${product.brand.slug}`}
              className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5F665F] transition-colors hover:text-[#164A36]"
            >
              {product.brand.name}
            </Link>
          )}

          <h3 className="mt-1.5 min-h-[2.5rem] line-clamp-2 text-sm font-medium leading-snug text-[#111111]">
            <Link
              to={`/products/${product.slug}`}
              className="transition-colors hover:text-[#164A36]"
            >
              {product.name}
            </Link>
          </h3>

          {primaryVariant && (
            <div className="mt-2.5">
              <ProductPrice variant={primaryVariant} size="sm" />
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E7EAE7] pt-3">
          <span
            className={`text-[11px] font-medium ${
              inStock ? 'text-[#2F7655]' : 'text-[#858B85]'
            }`}
          >
            {inStock ? t.product.inStock : t.product.outOfStock}
          </span>

          <AddToCartButton
            variantId={primaryVariant?.id}
            inStock={inStock}
            compact
            className="shrink-0"
          />
        </div>
      </div>
    </article>
  );
}
