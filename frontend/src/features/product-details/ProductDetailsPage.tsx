import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Truck, CheckCircle2, Globe } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { ProductGallery } from '../../components/product/ProductGallery';
import { ProductPrice } from '../../components/product/ProductPrice';
import { VariantSelector } from '../../components/product/VariantSelector';
import { QuantitySelector } from '../../components/product/QuantitySelector';
import { AddToCartButton } from '../../components/product/AddToCartButton';
import { WishlistButton } from '../../components/product/WishlistButton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';
import type { ProductVariant } from '../../types/api';

export function ProductDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { t } = useTranslation();

  const { data: product, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => productApi.getProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product && product.variants?.length > 0) {
      const firstInStock =
        product.variants.find((v) => v.in_stock && v.available_quantity > 0) ??
        product.variants[0];
      setSelectedVariant(firstInStock);
      setQuantity(1);
    }
  }, [product]);

  if (isLoading) {
    return (
      <Container className="py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="aspect-[4/5] animate-pulse bg-[#F4F1E9] lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-4 w-1/4 animate-pulse bg-[#E8EAE5]" />
            <div className="h-8 w-3/4 animate-pulse bg-[#E8EAE5]" />
            <div className="h-6 w-1/3 animate-pulse bg-[#E8EAE5]" />
            <div className="h-24 w-full animate-pulse bg-[#E8EAE5]" />
          </div>
        </div>
      </Container>
    );
  }

  if (isError || !product) {
    return (
      <Container className="py-12">
        <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
      </Container>
    );
  }

  const activeVariant = selectedVariant ?? product.variants?.[0];
  const inStock = Boolean(activeVariant && activeVariant.in_stock && activeVariant.available_quantity > 0);
  const availableQty = activeVariant?.available_quantity ?? 0;

  return (
    <div className="py-6 sm:py-10">
      <PageMeta
        title={product.name}
        description={product.short_description ?? product.description ?? product.name}
      />

      <Container>
        <Breadcrumbs
          items={[
            { label: t.nav.shop, href: '/shop' },
            ...(product.category
              ? [{ label: product.category.name, href: `/shop?category=${product.category.slug}` }]
              : []),
            { label: product.name },
          ]}
        />

        <div className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Product Image Gallery */}
          <div className="lg:col-span-6">
            <ProductGallery product={product} selectedVariantId={activeVariant?.id} />
          </div>

          {/* Right: Product Information & Purchase Controls */}
          <div className="flex flex-col lg:col-span-6">
            {product.brand && (
              <Link
                to={`/brands/${product.brand.slug}`}
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#164A36] hover:underline"
              >
                {product.brand.name.replace(' (Dev Sample)', '')}
              </Link>
            )}

            <h1 className="mt-2 text-2xl font-semibold leading-snug tracking-tight text-[#171A17] sm:text-3xl">
              {product.name}
            </h1>

            {product.short_description && (
              <p className="mt-3 text-sm leading-relaxed text-[#686E68]">
                {product.short_description}
              </p>
            )}

            {/* Price & Stock Status */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-[#E8EAE5] py-4">
              <ProductPrice variant={activeVariant} size="lg" />

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold ${
                    inStock
                      ? 'bg-[#164A36]/10 text-[#164A36]'
                      : 'bg-[#B91C1C]/10 text-[#B91C1C]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {inStock
                      ? `${t.product.inStock} (${availableQty} ${t.product.unitsAvailable})`
                      : t.product.outOfStock}
                  </span>
                </span>
              </div>
            </div>

            {/* Variant Selection (Size / Shade) */}
            <div className="mt-6">
              <VariantSelector
                variants={product.variants}
                selectedVariantId={activeVariant?.id ?? 0}
                onSelect={(variant) => {
                  setSelectedVariant(variant);
                  setQuantity(1);
                }}
              />
            </div>

            {/* Quantity & Add to Cart / Wishlist */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <QuantitySelector
                quantity={quantity}
                maxQuantity={Math.max(1, availableQty)}
                disabled={!inStock}
                onChange={setQuantity}
              />

              <AddToCartButton
                variantId={activeVariant?.id}
                quantity={quantity}
                inStock={inStock}
                className="flex-1"
              />

              <WishlistButton
                productId={product.id}
                variantId={activeVariant?.id}
                className="h-11 w-11"
              />
            </div>

            {/* SKU, Origin & Manufacturer Metadata */}
            <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-[#E8EAE5] pt-5 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[#929892]">{t.product.sku}</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#171A17]">
                  {activeVariant?.sku ?? product.sku ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#929892]">{t.product.origin}</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-medium text-[#171A17]">
                  <Globe className="h-3.5 w-3.5 text-[#164A36]" />
                  <span>{product.details?.product_origin ?? product.country_of_origin}</span>
                </dd>
              </div>
              {product.manufacturer && (
                <div>
                  <dt className="text-[#929892]">{t.product.manufacturer}</dt>
                  <dd className="mt-0.5 font-medium text-[#171A17]">{product.manufacturer}</dd>
                </div>
              )}
            </dl>

            {/* Skin Types & Skin Concerns Tags */}
            {product.details && (
              <div className="mt-6 space-y-4 border-t border-[#E8EAE5] pt-5">
                {product.details.skin_types?.length > 0 && (
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
                      {t.product.skinTypes}
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {product.details.skin_types.map((st) => (
                        <span
                          key={st}
                          className="border border-[#E8EAE5] bg-[#F8F8F4] px-2.5 py-1 text-xs capitalize text-[#171A17]"
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {product.details.skin_concerns?.length > 0 && (
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
                      {t.product.skinConcerns}
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {product.details.skin_concerns.map((sc) => (
                        <span
                          key={sc}
                          className="border border-[#164A36]/25 bg-[#F4F1E9] px-2.5 py-1 text-xs capitalize text-[#164A36]"
                        >
                          {sc.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Delivery & FEFO Guarantee Box */}
            <div className="mt-6 border border-[#E8EAE5] bg-[#F8F8F4] p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#164A36]" />
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
                    {t.product.deliveryInfoTitle}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#686E68]">
                    {t.product.deliveryInfoText}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-[#E8EAE5] pt-3 text-xs text-[#686E68]">
                <Truck className="h-4 w-4 text-[#164A36]" />
                <span>Nationwide delivery across Phnom Penh & all 25 Cambodian provinces.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Beauty Editorial Sections (Description, Benefits, Ingredients, How to Use, Precautions) */}
        <div className="mt-14 grid grid-cols-1 gap-8 border-t border-[#E8EAE5] pt-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <h2 className="text-base font-semibold uppercase tracking-wider text-[#171A17]">
                {t.product.description}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#686E68]">
                {product.description || product.short_description}
              </p>
            </div>

            {product.details?.how_to_use && (
              <div className="border-t border-[#E8EAE5] pt-6">
                <h2 className="text-base font-semibold uppercase tracking-wider text-[#171A17]">
                  {t.product.howToUse}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#686E68]">
                  {product.details.how_to_use}
                </p>
              </div>
            )}

            {product.details?.ingredients && (
              <div className="border-t border-[#E8EAE5] pt-6">
                <h2 className="text-base font-semibold uppercase tracking-wider text-[#171A17]">
                  {t.product.ingredients}
                </h2>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[#686E68]">
                  {product.details.ingredients}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            {product.details?.benefits && product.details.benefits.length > 0 && (
              <div className="border border-[#E8EAE5] bg-[#F4F1E9] p-6">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
                  {t.product.benefits}
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-[#171A17]">
                  {product.details.benefits.map((b) => (
                    <li key={b} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#164A36]" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {product.details?.precautions && (
              <div className="border border-[#E8EAE5] bg-[#F8F8F4] p-6">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
                  {t.product.precautions}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#686E68]">
                  {product.details.precautions}
                </p>
              </div>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
