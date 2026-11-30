import { useState } from 'react';
import type { Product } from '../../types/api';
import { handleImageFallback, resolveProductImage } from '../../utils/visuals';

interface ProductGalleryProps {
  product: Product;
  selectedVariantId?: number;
}

export function ProductGallery({ product, selectedVariantId }: ProductGalleryProps) {
  const defaultImg = resolveProductImage(product, selectedVariantId);
  const allImages =
    product.images && product.images.length > 0
      ? product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt_text || product.name }))
      : [{ id: 0, url: defaultImg, alt: product.name }];

  const [activeIndex, setActiveIndex] = useState(0);
  const activeImage = allImages[activeIndex] ?? allImages[0];

  return (
    <div className="flex flex-col gap-2.5">
      <div className="aspect-square max-h-[420px] w-full overflow-hidden rounded-xl border border-[#E7EAE7] bg-[#FAFBFA]">
        <img
          src={activeImage.url}
          alt={activeImage.alt}
          onError={handleImageFallback}
          className="h-full w-full object-cover object-center"
        />
      </div>

      {allImages.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {allImages.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              className={`aspect-square overflow-hidden rounded-lg border bg-[#FAFBFA] transition-colors ${
                idx === activeIndex ? 'border-[#164A36] ring-1 ring-[#164A36]' : 'border-[#E7EAE7]'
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
    </div>
  );
}
