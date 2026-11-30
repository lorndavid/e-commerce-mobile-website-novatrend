import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Globe, ExternalLink } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Pagination } from '../../components/common/Pagination';
import { ProductGrid } from '../../components/product/ProductGrid';
import { ProductGridSkeleton } from '../../components/feedback/LoadingSkeleton';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { brandApi } from '../../services/brand-api';
import { extractApiErrorMessage } from '../../services/api-client';

export function BrandDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['brand', slug, page],
    queryFn: () => brandApi.getBrandBySlug(slug, page),
    enabled: Boolean(slug),
  });

  if (isLoading) {
    return (
      <Container className="py-8">
        <ProductGridSkeleton count={4} />
      </Container>
    );
  }

  if (isError || !data) {
    return (
      <Container className="py-8">
        <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
      </Container>
    );
  }

  const { brand, products, meta } = data;
  const cleanName = brand.name.replace(' (Dev Sample)', '');

  return (
    <div className="py-5 sm:py-8">
      <PageMeta title={cleanName} description={brand.description ?? `Shop ${cleanName} in Cambodia`} />

      <Container>
        <Breadcrumbs items={[{ label: 'Brands', href: '/brands' }, { label: cleanName }]} />

        {/* Brand Cover Header */}
        <div className="rounded-xl border border-[#E7EAE7] bg-[#FAFBFA] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 bg-[#F1F6F3] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#164A36]">
                <Globe className="h-3 w-3" />
                <span>Origin: {brand.country}</span>
              </span>
              <h1 className="mt-2 text-xl font-medium tracking-[-0.02em] text-[#111111] sm:text-2xl">
                {cleanName}
              </h1>
              {brand.description && (
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#5F665F] sm:text-sm">
                  {brand.description}
                </p>
              )}
            </div>

            <div className="flex flex-col items-start gap-2 md:items-end">
              <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#5F665F]">
                {meta?.total ?? products.length} Product(s) in Collection
              </span>
              {brand.official_website && (
                <a
                  href={brand.official_website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#164A36] hover:underline"
                >
                  <span>Official Brand Website</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Brand Product Collection */}
        <div className="mt-10">
          {products.length === 0 ? (
            <EmptyState
              title="No active products in this brand collection"
              description="Check back soon for newly received batches."
            />
          ) : (
            <>
              <ProductGrid products={products} />
              <Pagination
                currentPage={meta?.current_page ?? 1}
                lastPage={meta?.last_page ?? 1}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </Container>
    </div>
  );
}
