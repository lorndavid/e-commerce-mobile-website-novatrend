export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading products"
      className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex flex-col overflow-hidden rounded-xl border border-[#E7EAE7] bg-white">
          <div className="aspect-square w-full animate-pulse bg-[#FAFBFA]" />
          <div className="space-y-2 p-3">
            <div className="h-3 w-1/3 animate-pulse bg-[#E7EAE7]" />
            <div className="h-4 w-3/4 animate-pulse bg-[#E7EAE7]" />
            <div className="h-4 w-1/2 animate-pulse bg-[#E7EAE7]" />
          </div>
        </div>
      ))}
    </div>
  );
}
