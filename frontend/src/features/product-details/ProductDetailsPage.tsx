import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ChevronDown, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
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
import { cleanCatalogLabel } from '../../utils/visuals';
import type { ProductVariant } from '../../types/api';

type AccordionKey = 'description' | 'benefits' | 'ingredients' | 'howToUse' | 'precautions' | 'delivery';

export function ProductDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { t } = useTranslation();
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
  });

  useEffect(() => {
    if (product?.variants && product.variants.length > 0) {
      const firstInStock =
        product.variants.find((v) => v.in_stock && v.available_quantity > 0) ?? product.variants[0];
      setSelectedVariant(firstInStock);
      setQuantity(1);
    }
  }, [product]);

  const togglePanel = (key: AccordionKey) => {
    setOpenPanels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (isLoading) {
    return (
      <div className="bg-white py-7 sm:py-9">
        <Container>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
            <div className="aspect-square max-h-[420px] animate-pulse border border-[#E7EAE7] bg-[#FAFBFA] lg:col-span-5" />
            <div className="space-y-4 lg:col-span-7">
              <div className="h-4 w-32 animate-pulse bg-[#F1F6F3]" />
              <div className="h-8 w-3/4 animate-pulse bg-[#FAFBFA]" />
              <div className="h-6 w-28 animate-pulse bg-[#FAFBFA]" />
              <div className="h-20 w-full animate-pulse bg-[#FAFBFA]" />
            </div>
          </div>
        </Container>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="bg-white py-8">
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

  return (
    <div className="bg-white pb-20 pt-5 sm:py-8">
      <PageMeta
        title={cleanProductTitle}
        description={product.short_description ?? product.description ?? cleanProductTitle}
      />

      <Container>
        <Breadcrumbs items={breadcrumbItems} />

        {/* Product Primary Split */}
        <div className="mt-2 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <ProductGallery product={product} selectedVariantId={activeVariant?.id} />
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              {product.brand && (
                <Link
                  to={`/brands/${product.brand.slug}`}
                  className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#2F7655] transition-colors hover:text-[#164A36]"
                >
                  {cleanBrandName}
                </Link>
              )}

              <h1 className="font-display mt-1.5 text-3xl font-bold uppercase leading-[1.02] tracking-[-0.01em] text-[#111111] sm:text-4xl">
                {cleanProductTitle}
              </h1>

              {(product.short_description || product.description) && (
                <p className="mt-2.5 text-xs leading-relaxed text-[#5F665F] sm:text-sm">
                  {product.short_description || product.description}
                </p>
              )}
            </div>

            {/* Pricing & Availability */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E7EAE7] py-3">
              {activeVariant && <ProductPrice variant={activeVariant} size="lg" />}

              <div className="flex items-center gap-2">
                {inStock ? (
                  <span className="inline-flex items-center gap-1.5 bg-[#F1F6F3] px-3 py-1 text-xs font-medium text-[#164A36]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {lowStock
                        ? `${t.product.lowStock} (${activeVariant?.available_quantity} ${t.product.unitsAvailable})`
                        : t.product.inStock}
                    </span>
                  </span>
                ) : (
                  <span className="border border-[#E7EAE7] bg-[#FAFBFA] px-3 py-1 text-xs font-medium text-[#858B85]">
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
                className="flex-1 sm:min-w-[200px]"
              />

              <WishlistButton
                productId={product.id}
                variantId={activeVariant?.id}
                className="h-11 w-11"
              />
            </div>

            {/* Product Specifications */}
            <div className="grid grid-cols-1 gap-3 border border-[#E7EAE7] bg-[#FAFBFA] p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#858B85]">
                  {t.product.sku}
                </span>
                <span className="mt-1 block font-medium text-[#111111]">
                  {activeVariant?.sku || product.sku || '—'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#858B85]">
                  {t.product.origin}
                </span>
                <span className="mt-1 block font-medium text-[#111111]">
                  {product.details?.product_origin || product.country_of_origin}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#858B85]">
                  {t.product.manufacturer}
                </span>
                <span className="mt-1 block font-medium text-[#111111]">
                  {product.manufacturer || cleanBrandName || '—'}
                </span>
              </div>
            </div>

            {/* Skin Types & Concerns Tags */}
            {(product.details?.skin_types?.length || product.details?.skin_concerns?.length) && (
              <div className="space-y-3 border-t border-[#E7EAE7] pt-4">
                {product.details.skin_types.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5F665F]">
                      {t.product.skinTypes}:
                    </span>
                    {product.details.skin_types.map((type) => (
                      <span
                        key={type}
                        className="border border-[#E7EAE7] bg-white px-2.5 py-0.5 text-xs capitalize text-[#111111]"
                      >
                        {type}
                      </span>
                    ))}
                  </div>
                )}

                {product.details.skin_concerns.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5F665F]">
                      {t.product.skinConcerns}:
                    </span>
                    {product.details.skin_concerns.map((concern) => (
                      <span
                        key={concern}
                        className="bg-[#F1F6F3] px-2.5 py-0.5 text-xs capitalize text-[#164A36]"
                      >
                        {concern.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Accordion Specifications */}
            <div className="divide-y divide-[#E7EAE7] border-y border-[#E7EAE7]">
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
                        className="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-[#111111] transition-colors hover:text-[#164A36]"
                      >
                        <span>{section.title}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#5F665F] transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#164A36]' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="pb-5 text-sm leading-relaxed text-[#5F665F]">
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
                            <div className="space-y-3 bg-[#FAFBFA] p-4 border border-[#E7EAE7]">
                              <div className="flex items-start gap-2.5">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
                                <p className="text-xs leading-relaxed text-[#5F665F]">
                                  {t.product.deliveryInfoText}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-4 border-t border-[#E7EAE7] pt-3 text-xs text-[#111111]">
                                <span className="inline-flex items-center gap-1.5">
                                  <PackageCheck className="h-3.5 w-3.5 text-[#164A36]" />
                                  <span>FEFO Batch Controlled</span>
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                  <Truck className="h-3.5 w-3.5 text-[#164A36]" />
                                  <span>Phnom Penh & 25 Provinces</span>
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
      </Container>

      {/* Mobile Sticky Quick Purchase Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E7EAE7] bg-white px-4 py-3 sm:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[#111111]">{product.name}</p>
            {activeVariant && <ProductPrice variant={activeVariant} size="sm" />}
          </div>
          <AddToCartButton
            variantId={activeVariant?.id}
            quantity={quantity}
            inStock={inStock}
            className="shrink-0"
          />
        </div>
      </div>
    </div>
  );
}
