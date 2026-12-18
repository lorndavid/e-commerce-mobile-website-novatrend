import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Globe, Search } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { BrandsDirectorySkeleton } from '../../components/feedback/LoadingSkeleton';
import { brandApi } from '../../services/brand-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { buildCollectionSchema } from '../../utils/seo';
import { cleanCatalogLabel } from '../../utils/visuals';
import { prefetchBrandBySlug } from '../../utils/prefetch';

export function BrandsDirectoryPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');

  const { data: brands = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['brands'],
    queryFn: () => brandApi.getBrands(),
    staleTime: 120_000,
  });

  const letters = ['ALL', ...Array.from(new Set(brands.map((b) => b.name.charAt(0).toUpperCase()))).sort()];

  const filteredBrands = brands.filter((brand) => {
    const cleanName = cleanCatalogLabel(brand.name);
    const matchesSearch =
      !searchTerm.trim() ||
      cleanName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      brand.country.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLetter =
      selectedLetter === 'ALL' || cleanName.charAt(0).toUpperCase() === selectedLetter;
    return matchesSearch && matchesLetter;
  });

  return (
    <div className="py-5 sm:py-8">
      <PageMeta
        title="Brands Directory — Korean & French Skincare"
        description="Explore authentic international skincare and cosmetics brands stocked in Phnom Penh by NovaTrend Cambodia."
        canonicalPath="/brands"
        keywords="NovaTrend brands, COSRX, La Roche-Posay, SKIN1004, Beauty of Joseon Cambodia"
        jsonLd={buildCollectionSchema({
          name: 'International Beauty Brands Directory',
          description:
            'Explore authentic Korean, French, Japanese, and Canadian skincare brands stocked in Cambodia.',
          path: '/brands',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Brands', path: '/brands' },
          ],
        })}
      />

      <Container>
        <Breadcrumbs items={[{ label: 'Brands' }]} />

        <div className="border-b border-[#E7EBE7] pb-5">
          <h1 className="font-display text-2xl font-bold tracking-[-0.015em] text-[#171B18] sm:text-4xl">
            International Brand Directory
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#626B64] sm:text-sm">
            NovaTrend partners with trusted international distribution channels to stock authentic formulations from South Korea, France, Japan, and Canada directly in Phnom Penh.
          </p>

          {/* Search & Alphabet Filter */}
          <div className="mt-5 flex flex-col justify-between gap-3.5 sm:mt-6 sm:flex-row sm:items-center sm:gap-4">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929A93]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search brand or country..."
                aria-label="Search brand or country"
                className="min-h-[44px] w-full rounded-xl border border-[#E7EBE7] bg-white pl-10 pr-4 text-base text-[#171B18] placeholder:text-[#929A93] focus:border-[#164A36] focus:outline-none sm:h-10 sm:min-h-[40px] sm:text-sm"
              />
            </div>

            <div className="scrollbar-hide flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {letters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => setSelectedLetter(letter)}
                  className={`min-h-[36px] min-w-[2.25rem] shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition-colors sm:h-8 sm:min-h-0 sm:min-w-[2rem] ${
                    selectedLetter === letter
                      ? 'border-[#164A36] bg-[#164A36] text-white'
                      : 'border-[#E7EBE7] bg-white text-[#626B64] hover:border-[#164A36] hover:text-[#171B18]'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8">
          {isLoading ? (
            <BrandsDirectorySkeleton />
          ) : isError ? (
            <ErrorState message={extractApiErrorMessage(error)} onRetry={() => refetch()} />
          ) : filteredBrands.length === 0 ? (
            <EmptyState
              title="No matching brands found"
              description="Try clearing your search or selecting ALL letters."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBrands.map((brand) => (
                <Link
                  key={brand.id}
                  to={`/brands/${brand.slug}`}
                  onMouseEnter={() => prefetchBrandBySlug(queryClient, brand.slug)}
                  onFocus={() => prefetchBrandBySlug(queryClient, brand.slug)}
                  className="group flex flex-col justify-between rounded-xl border border-[#E7EAE7] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164A36]/50 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F6F3] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#164A36]">
                        <Globe className="h-3 w-3" />
                        <span>{brand.country}</span>
                      </span>
                      {typeof brand.products_count === 'number' && (
                        <span className="text-xs text-[#5F665F]">
                          {brand.products_count} product{brand.products_count === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-lg font-medium tracking-tight text-[#111111] transition-colors group-hover:text-[#164A36]">
                      {cleanCatalogLabel(brand.name)}
                    </h2>

                    {brand.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">
                        {cleanCatalogLabel(brand.description)}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E7EAE7] pt-3 text-[11px] font-medium uppercase tracking-[0.1em] text-[#164A36]">
                    <span>Explore Brand Collection</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}
