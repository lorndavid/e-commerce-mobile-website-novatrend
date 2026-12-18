import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronDown,
  PackageCheck,
  Share2,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { ProductGallery } from '../../components/product/ProductGallery';
import { ProductPrice } from '../../components/product/ProductPrice';
import { ProductCard } from '../../components/product/ProductCard';
import { VariantSelector } from '../../components/product/VariantSelector';
import { QuantitySelector } from '../../components/product/QuantitySelector';
import { AddToCartButton } from '../../components/product/AddToCartButton';
import { WishlistButton } from '../../components/product/WishlistButton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ProductDetailSkeleton } from '../../components/feedback/LoadingSkeleton';
import { productApi } from '../../services/product-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useTranslation } from '../../hooks/useTranslation';
import { useToastStore } from '../../stores/toast-store';
import { cleanCatalogLabel, resolveProductImage } from '../../utils/visuals';
import { recordRecentlyViewedProduct } from '../../utils/recentlyViewed';
import { buildProductSchema } from '../../utils/seo';
import type { ProductVariant } from '../../types/api';

type AccordionKey = 'description' | 'benefits' | 'ingredients' | 'howToUse' | 'precautions' | 'delivery';

export function ProductDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const pushToast = useToastStore((s) => s.pushToast);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [openPanels, setOpenPanels] = useState<Record<AccordionKey, boolean>>({
    description: true,
    benefits: true,
    ingredients: false,
    howToUse: false,
    precautions: false,
    delivery: false,
  });

  const { data: product, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => productApi.getProductBySlug(slug),
    enabled: Boolean(slug),
    staleTime: 60_000,
  });

  const { data: relatedData } = useQuery({
    queryKey: ['related-products', product?.category?.slug, product?.id],
    queryFn: () =>
      productApi.getProducts({
        category: product?.category?.slug,
        in_stock: true,
        per_page: 5,
      }),
    enabled: Boolean(product?.category?.slug),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (product?.variants && product.variants.length > 0) {
      const firstInStock =
        product.variants.find((v) => v.in_stock && v.available_quantity > 0) ?? product.variants[0];
      setSelectedVariant(firstInStock);
      setQuantity(1);
    }
    if (product?.id) {
      recordRecentlyViewedProduct(product);
    }
  }, [product]);

  const togglePanel = (key: AccordionKey) => {
    setOpenPanels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleShare = async () => {
    try {
      const url = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: cleanCatalogLabel(product?.name), url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        pushToast({ type: 'success', title: 'Product link copied to clipboard' });
      }
    } catch {
      // Ignore user-cancelled share dialog
    }
  };

  if (isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (isError || !product) {
    return (
      <div className="bg-[#FCFDFB] py-8">
        <Container>
          <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
        </Container>
      </div>
    );
  }

  const activeVariant = selectedVariant ?? product.variants?.[0];
  const inStock = Boolean(activeVariant?.in_stock && (activeVariant?.available_quantity ?? 0) > 0);
  const maxQty = Math.max(1, activeVariant?.available_quantity ?? 1);
  const lowStock = inStock && (activeVariant?.available_quantity ?? 0) <= 5;
  const cleanBrandName = cleanCatalogLabel(product.brand?.name);
  const cleanProductTitle = cleanCatalogLabel(product.name);

  const sellingNum = activeVariant ? Number(activeVariant.selling_price) : 0;
  const saleNum = activeVariant?.sale_price ? Number(activeVariant.sale_price) : 0;
  const discountPct =
    saleNum > 0 && sellingNum > 0 && saleNum < sellingNum
      ? Math.max(1, Math.round(((sellingNum - saleNum) / sellingNum) * 100))
      : 0;

  const relatedProducts = (relatedData?.products ?? [])
    .filter((item) => item.id !== product.id)
    .slice(0, 4);

  const breadcrumbItems = [
    { label: t.shop.title, href: '/shop' },
    ...(product.category
      ? [{ label: product.category.name, href: `/shop?category=${product.category.slug}` }]
      : []),
    { label: cleanProductTitle },
  ];

  const accordionSections: { key: AccordionKey; title: string; hasContent: boolean }[] = [
    {
      key: 'description',
      title: t.product.description,
      hasContent: Boolean(product.description || product.short_description),
    },
    {
      key: 'benefits',
      title: t.product.benefits,
      hasContent: Boolean(product.details?.benefits && product.details.benefits.length > 0),
    },
    {
      key: 'ingredients',
      title: t.product.ingredients,
      hasContent: Boolean(product.details?.ingredients),
    },
    {
      key: 'howToUse',
      title: t.product.howToUse,
      hasContent: Boolean(product.details?.how_to_use),
    },
    {
      key: 'precautions',
      title: t.product.precautions,
      hasContent: Boolean(product.details?.precautions),
    },
    {
      key: 'delivery',
      title: t.product.deliveryInfoTitle,
      hasContent: true,
    },
  ];

  const cleanProductDesc =
    cleanCatalogLabel(product.short_description ?? product.description) ||
    `Buy authentic ${cleanProductTitle}${cleanBrandName ? ` by ${cleanBrandName}` : ''} in Cambodia at NovaTrend. Pay via ABA KHQR or COD with $1.50 delivery.`;
  const productImageUrl = resolveProductImage(product, activeVariant?.id);
  const effectivePriceUsd = saleNum > 0 ? saleNum : sellingNum > 0 ? sellingNum : null;
  const productCanonicalPath = `/products/${encodeURIComponent(product.slug)}`;

  return (
    <div className="bg-[#FCFDFB] pb-24 pt-3 sm:py-8">
      <PageMeta
        title={cleanBrandName ? `${cleanProductTitle} — ${cleanBrandName}` : cleanProductTitle}
        description={cleanProductDesc}
        canonicalPath={productCanonicalPath}
        image={productImageUrl}
        ogType="product"
        keywords={`${cleanProductTitle}, ${cleanBrandName}, ${cleanCatalogLabel(product.category?.name) || 'Skincare'}, NovaTrend Cambodia`}
        jsonLd={buildProductSchema({
          name: cleanProductTitle,
          description: cleanProductDesc,
          imageUrl: productImageUrl,
          sku: activeVariant?.sku || product.slug,
          brandName: cleanBrandName || 'NovaTrend',
          categoryName: cleanCatalogLabel(product.category?.name),
          url: productCanonicalPath,
          priceUsd: effectivePriceUsd,
          inStock,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: t.shop.title, path: '/shop' },
            ...(product.category
              ? [{ name: cleanCatalogLabel(product.category.name), path: `/shop?category=${product.category.slug}` }]
              : []),
            { name: cleanProductTitle, path: productCanonicalPath },
          ],
        })}
      />

      <Container>
        <Breadcrumbs items={breadcrumbItems} />

        <div className="mt-1 grid grid-cols-1 gap-5 sm:mt-2 sm:gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <ProductGallery product={product} selectedVariantId={activeVariant?.id} />
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                {product.brand ? (
                  <Link
                    to={`/brands/${product.brand.slug}`}
                    className="text-xs font-semibold uppercase tracking-[0.1em] text-[#2F7655] transition-colors hover:text-[#164A36] sm:text-[11px]"
                  >
                    {cleanBrandName}
                  </Link>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => void handleShare()}
                  aria-label="Share product link"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E7EBE7] bg-white text-[#626B64] transition-colors hover:border-[#164A36] hover:text-[#164A36] sm:h-8 sm:w-8"
                >
                  <Share2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>

              <h1 className="font-display mt-1.5 text-[22px] font-bold leading-[1.18] tracking-[-0.02em] text-[#171B18] sm:text-3xl">
                {cleanProductTitle}
              </h1>

              {(product.short_description || product.description) && (
                <p className="mt-2 text-sm leading-relaxed text-[#626B64]">
                  {product.short_description || product.description}
                </p>
              )}
            </div>

            {/* Pricing & Availability */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E7EBE7] py-3.5">
              <div className="flex items-center gap-2.5">
                {activeVariant && <ProductPrice variant={activeVariant} size="lg" />}
                {discountPct > 0 && (
                  <span className="rounded bg-[#164A36] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                    Save {discountPct}%
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {inStock ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F6F3] px-3 py-1 text-xs font-semibold text-[#164A36]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {lowStock
                        ? `${t.product.lowStock} (${activeVariant?.available_quantity} ${t.product.unitsAvailable})`
                        : t.product.inStock}
                    </span>
                  </span>
                ) : (
                  <span className="rounded-full border border-[#E7EBE7] bg-white px-3 py-1 text-xs font-medium text-[#929A93]">
                    {t.product.outOfStock}
                  </span>
                )}
              </div>
            </div>

            {/* Variant Selector */}
            {product.variants && product.variants.length > 0 && (
              <VariantSelector
                variants={product.variants}
                selectedVariantId={activeVariant?.id ?? 0}
                onSelect={(v) => {
                  setSelectedVariant(v);
                  setQuantity(1);
                }}
              />
            )}

            {/* Quantity & Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <QuantitySelector
                quantity={quantity}
                maxQuantity={maxQty}
                disabled={!inStock}
                onChange={setQuantity}
              />

              <AddToCartButton
                variantId={activeVariant?.id}
                quantity={quantity}
                inStock={inStock}
                className="h-11 flex-1 rounded-xl sm:min-w-[200px]"
              />

              <WishlistButton
                productId={product.id}
                variantId={activeVariant?.id}
                className="h-11 w-11 rounded-xl"
              />
            </div>

            {/* Product Specifications */}
            <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-[#E7EBE7] bg-white p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93] sm:text-[10px]">
                  {t.product.sku}
                </span>
                <span className="mt-1 block break-all font-mono font-medium text-[#171B18]">
                  {activeVariant?.sku || product.sku || '—'}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93] sm:text-[10px]">
                  {t.product.origin}
                </span>
                <span className="mt-1 block font-medium text-[#171B18]">
                  {product.details?.product_origin || product.country_of_origin}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929A93] sm:text-[10px]">
                  {t.product.manufacturer}
                </span>
                <span className="mt-1 block font-medium text-[#171B18]">
                  {product.manufacturer || cleanBrandName || '—'}
                </span>
              </div>
            </div>

            {/* Skin Types & Concerns Tags */}
            {(product.details?.skin_types?.length || product.details?.skin_concerns?.length) && (
              <div className="space-y-2.5 border-t border-[#E7EBE7] pt-4">
                {product.details.skin_types.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#626B64]">
                      {t.product.skinTypes}:
                    </span>
                    {product.details.skin_types.map((type) => (
                      <Link
                        key={type}
                        to={`/shop?skin_type=${encodeURIComponent(type)}`}
                        className="rounded-full border border-[#E7EBE7] bg-white px-2.5 py-0.5 text-xs capitalize text-[#171B18] transition-colors hover:border-[#164A36]"
                      >
                        {type}
                      </Link>
                    ))}
                  </div>
                )}

                {product.details.skin_concerns.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#626B64]">
                      {t.product.skinConcerns}:
                    </span>
                    {product.details.skin_concerns.map((concern) => (
                      <Link
                        key={concern}
                        to={`/shop?skin_concern=${encodeURIComponent(concern)}`}
                        className="rounded-full bg-[#F1F6F3] px-2.5 py-0.5 text-xs capitalize text-[#164A36] transition-colors hover:bg-[#164A36] hover:text-white"
                      >
                        {concern.replace(/_/g, ' ')}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Accordion Specifications */}
            <div className="divide-y divide-[#E7EBE7] rounded-[14px] border border-[#E7EBE7] bg-white px-4">
              {accordionSections
                .filter((section) => section.hasContent)
                .map((section) => {
                  const isOpen = openPanels[section.key];
                  return (
                    <div key={section.key}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => togglePanel(section.key)}
                        className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-[#171B18] transition-colors hover:text-[#164A36]"
                      >
                        <span>{section.title}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#626B64] transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#164A36]' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="pb-5 text-sm leading-relaxed text-[#626B64]">
                          {section.key === 'description' && (
                            <p className="whitespace-pre-line">
                              {product.description || product.short_description}
                            </p>
                          )}

                          {section.key === 'benefits' && product.details?.benefits && (
                            <ul className="space-y-2">
                              {product.details.benefits.map((benefit, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                                  <span>{benefit}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {section.key === 'ingredients' && (
                            <p className="whitespace-pre-line text-xs leading-relaxed">
                              {product.details?.ingredients}
                            </p>
                          )}

                          {section.key === 'howToUse' && (
                            <p className="whitespace-pre-line">{product.details?.how_to_use}</p>
                          )}

                          {section.key === 'precautions' && (
                            <p className="whitespace-pre-line">{product.details?.precautions}</p>
                          )}

                          {section.key === 'delivery' && (
                            <div className="space-y-3 rounded-xl border border-[#E7EBE7] bg-[#F7F9F7] p-4">
                              <div className="flex items-start gap-2.5">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                                <p className="text-xs leading-relaxed text-[#626B64]">
                                  {t.product.deliveryInfoText}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-4 border-t border-[#E7EBE7] pt-3 text-xs text-[#171B18]">
                                <span className="inline-flex items-center gap-1.5">
                                  <PackageCheck className="h-3.5 w-3.5 text-[#164A36]" />
                                  <span>FEFO Batch Controlled</span>
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                  <Truck className="h-3.5 w-3.5 text-[#164A36]" />
                                  <span>Phnom Penh &amp; 25 Provinces</span>
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Complete Your Routine Pairings */}
        {relatedProducts.length > 0 && (
          <section className="mt-14 border-t border-[#E7EBE7] pt-10">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2F7655]">
                  Recommended Pairings
                </p>
                <h2 className="font-display text-2xl font-bold text-[#171B18]">
                  Complete Your Routine
                </h2>
              </div>
              {product.category && (
                <Link
                  to={`/shop?category=${product.category.slug}`}
                  className="text-xs font-semibold text-[#164A36] hover:underline"
                >
                  View More →
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </Container>

      {/* Mobile Sticky Quick Purchase Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E7EBE7] bg-white/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md shadow-[0_-8px_24px_-12px_rgba(16,61,45,0.2)] sm:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#171B18]">
              {cleanProductTitle}
              {activeVariant ? ` · ${cleanCatalogLabel(activeVariant.variant_name)}` : ''}
            </p>
            {activeVariant && <ProductPrice variant={activeVariant} size="sm" />}
          </div>
          <AddToCartButton
            variantId={activeVariant?.id}
            quantity={quantity}
            inStock={inStock}
            className="min-h-[44px] shrink-0 rounded-xl px-5"
          />
        </div>
      </div>
    </div>
  );
}
