import { useState } from 'react';
import type { Product } from '../../types/api';
import { resolveProductImage } from '../../utils/visuals';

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
    <div className="flex flex-col gap-3">
      <div className="aspect-[4/5] w-full overflow-hidden border border-[#E8EAE5] bg-[#F8F8F4]">
        <img
          src={activeImage.url}
          alt={activeImage.alt}
          className="h-full w-full object-cover object-center"
        />
      </div>

      {allImages.length > 1 && (
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
          {allImages.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              className={`aspect-square overflow-hidden border bg-[#F8F8F4] ${
                idx === activeIndex ? 'border-[#164A36] ring-1 ring-[#164A36]' : 'border-[#E8EAE5]'
              }`}
            >
              <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
