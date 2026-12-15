import { Container } from '../common/Container';

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col overflow-hidden rounded-[14px] border border-[#E7EBE7] bg-white"
        >
          <div className="aspect-square w-full animate-pulse bg-[#F1F4F1]" />
          <div className="space-y-2.5 p-3.5">
            <div className="h-2.5 w-16 animate-pulse rounded bg-[#E7EBE7]" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-[#E7EBE7]" />
            <div className="h-3 w-3/5 animate-pulse rounded bg-[#F1F4F1]" />
            <div className="flex items-center justify-between pt-2">
              <div className="h-4 w-16 animate-pulse rounded bg-[#E7EBE7]" />
              <div className="h-8 w-16 animate-pulse rounded-lg bg-[#F1F6F3]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomePageSkeleton() {
  return (
    <div className="min-h-[75vh] bg-[#FCFDFB] pb-12" aria-busy="true" aria-label="Loading storefront">
      <Container className="pt-4 sm:pt-6">
        <div className="h-[360px] w-full animate-pulse rounded-[22px] border border-[#E7EBE7] bg-[#F1F6F3] sm:h-[430px] lg:h-[500px]" />
      </Container>

      <div className="mt-4 border-y border-[#E7EBE7] bg-white py-5">
        <Container>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-[#F1F6F3]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-28 animate-pulse rounded bg-[#E7EBE7]" />
                  <div className="h-2.5 w-36 animate-pulse rounded bg-[#F1F4F1]" />
                </div>
              </div>
            ))}
          </div>
        </Container>
      </div>

      <Container className="py-7">
        <div className="mb-4 h-3 w-40 animate-pulse rounded bg-[#E7EBE7]" />
        <div className="flex gap-4 overflow-hidden lg:grid lg:grid-cols-9">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="flex w-[88px] shrink-0 flex-col items-center gap-2 lg:w-auto">
              <div className="h-16 w-16 animate-pulse rounded-full bg-[#F1F4F1] sm:h-[72px] sm:w-[72px]" />
              <div className="h-3 w-14 animate-pulse rounded bg-[#E7EBE7]" />
            </div>
          ))}
        </div>
      </Container>

      <Container className="py-6">
        <div className="mb-5 flex items-end justify-between">
          <div className="space-y-2">
            <div className="h-3 w-24 animate-pulse rounded bg-[#E7EBE7]" />
            <div className="h-7 w-48 animate-pulse rounded bg-[#E7EBE7]" />
          </div>
          <div className="h-4 w-20 animate-pulse rounded bg-[#F1F4F1]" />
        </div>
        <ProductGridSkeleton count={8} />
      </Container>
    </div>
  );
}

export function ShopPageSkeleton() {
  return (
    <div className="min-h-[75vh] bg-[#FCFDFB] py-5 sm:py-8" aria-busy="true" aria-label="Loading shop">
      <Container>
        <div className="mb-5 h-4 w-44 animate-pulse rounded bg-[#E7EBE7]" />
        <div className="mb-6 h-20 w-full animate-pulse rounded-2xl border border-[#E7EBE7] bg-white" />
        <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="aspect-square animate-pulse rounded-[14px] bg-[#F1F4F1]" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="hidden space-y-4 rounded-2xl border border-[#E7EBE7] bg-white p-4 lg:col-span-3 lg:block">
            <div className="h-9 w-full animate-pulse rounded-xl bg-[#F1F4F1]" />
            <div className="h-44 w-full animate-pulse rounded-xl bg-[#F7F9F7]" />
            <div className="h-44 w-full animate-pulse rounded-xl bg-[#F7F9F7]" />
          </div>
          <div className="lg:col-span-9">
            <ProductGridSkeleton count={9} />
          </div>
        </div>
      </Container>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="min-h-[75vh] bg-[#FCFDFB] py-7 sm:py-9" aria-busy="true" aria-label="Loading product">
      <Container>
        <div className="mb-6 h-4 w-64 animate-pulse rounded bg-[#E7EBE7]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-3 lg:col-span-5">
            <div className="aspect-square w-full animate-pulse rounded-2xl border border-[#E7EBE7] bg-white" />
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="aspect-square animate-pulse rounded-xl bg-[#F1F4F1]" />
              ))}
            </div>
          </div>
          <div className="space-y-5 lg:col-span-7">
            <div className="h-5 w-28 animate-pulse rounded-full bg-[#F1F6F3]" />
            <div className="h-9 w-4/5 animate-pulse rounded bg-[#E7EBE7]" />
            <div className="h-7 w-32 animate-pulse rounded bg-[#E7EBE7]" />
            <div className="h-24 w-full animate-pulse rounded-xl bg-white" />
            <div className="flex gap-2">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-10 w-28 animate-pulse rounded-xl bg-[#F1F4F1]" />
              ))}
            </div>
            <div className="h-12 w-full animate-pulse rounded-full bg-[#E7EBE7]" />
          </div>
        </div>
      </Container>
    </div>
  );
}

export function BrandsDirectorySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="h-44 animate-pulse rounded-[14px] border border-[#E7EBE7] bg-white p-5"
        >
          <div className="h-10 w-10 rounded-full bg-[#F1F6F3]" />
          <div className="mt-4 h-5 w-40 rounded bg-[#E7EBE7]" />
          <div className="mt-2 h-3.5 w-3/4 rounded bg-[#F1F4F1]" />
        </div>
      ))}
    </div>
  );
}

export function CmsPageSkeleton() {
  return (
    <div className="min-h-[65vh] bg-white py-6 sm:py-9" aria-busy="true">
      <Container>
        <div className="mb-5 h-4 w-40 animate-pulse rounded bg-[#E7EBE7]" />
        <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-[#E7EAE7] bg-white p-6 sm:p-8">
          <div className="h-3 w-32 animate-pulse rounded bg-[#F1F6F3]" />
          <div className="h-8 w-3/4 animate-pulse rounded bg-[#E7EBE7]" />
          <div className="space-y-3">
            <div className="h-4 w-full animate-pulse rounded bg-[#F1F4F1]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#F1F4F1]" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-[#F1F4F1]" />
          </div>
        </div>
      </Container>
    </div>
  );
}

export function PageRouteSkeleton() {
  return (
    <div className="min-h-[75vh] bg-[#FCFDFB] py-7 sm:py-10" aria-busy="true" aria-label="Loading page">
      <Container>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="h-3 w-24 animate-pulse rounded bg-[#F1F6F3]" />
            <div className="h-8 w-56 animate-pulse rounded bg-[#E7EBE7]" />
          </div>
          <div className="h-9 w-36 animate-pulse rounded-full bg-[#F1F4F1]" />
        </div>
        <ProductGridSkeleton count={8} />
      </Container>
    </div>
  );
}
