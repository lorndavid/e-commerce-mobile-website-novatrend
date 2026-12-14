import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import type { Product } from '../../types/api';
import { cleanCatalogLabel, handleImageFallback, resolveProductImage } from '../../utils/visuals';

interface ProductGalleryProps {
  product: Product;
  selectedVariantId?: number;
}

export function ProductGallery({ product, selectedVariantId }: ProductGalleryProps) {
  const defaultImg = resolveProductImage(product, selectedVariantId);
  const title = cleanCatalogLabel(product.name);
  const allImages =
    product.images && product.images.length > 0
      ? product.images.map((i) => ({
          id: i.id,
          variantId: i.product_variant_id,
          url: i.url,
          alt: i.alt_text || title,
        }))
      : [{ id: 0, variantId: null, url: defaultImg, alt: title }];

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!selectedVariantId || !product.images?.length) {
      setActiveIndex(0);
      return;
    }
    const idx = product.images.findIndex((i) => i.product_variant_id === selectedVariantId);
    if (idx >= 0) {
      setActiveIndex(idx);
    }
  }, [selectedVariantId, product.images]);

  const activeImage = allImages[activeIndex] ?? allImages[0];

  return (
    <div className="flex flex-col gap-3">
      <div className="group relative aspect-square max-h-[460px] w-full overflow-hidden rounded-[16px] border border-[#E7EBE7] bg-[#F7F9F7]">
        <img
          src={activeImage.url}
          alt={activeImage.alt}
          onError={handleImageFallback}
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
        />

        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="Inspect full photo"
          className="absolute bottom-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E7EBE7] bg-white/95 text-[#171B18] shadow-2xs transition-colors hover:border-[#164A36] hover:text-[#164A36]"
        >
          <Maximize2 className="h-4 w-4" />
        </button>

        {allImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + allImages.length) % allImages.length)
              }
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7EBE7] bg-white/90 text-[#171B18] transition-colors hover:border-[#164A36] hover:text-[#164A36]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % allImages.length)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7EBE7] bg-white/90 text-[#171B18] transition-colors hover:border-[#164A36] hover:text-[#164A36]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {allImages.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {allImages.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              className={`aspect-square overflow-hidden rounded-xl border bg-[#F7F9F7] transition-colors ${
                idx === activeIndex
                  ? 'border-[#164A36] ring-1 ring-[#164A36]'
                  : 'border-[#E7EBE7] hover:border-[#D7DED8]'
              }`}
            >
              <img
                src={img.url}
                alt={img.alt}
                onError={handleImageFallback}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product Photo Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-h-[88vh] max-w-2xl overflow-hidden rounded-2xl bg-white p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close photo preview"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#171B18] shadow-sm hover:bg-[#164A36] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={activeImage.url}
              alt={activeImage.alt}
              onError={handleImageFallback}
              className="max-h-[82vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
