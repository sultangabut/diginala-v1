import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface ProductCarouselProps {
  products: Product[];
  label: string;
  onNavigate: (href: string) => void;
}

export function ProductCarousel({ products, label, onNavigate }: ProductCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState, products.length]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={label}>
      {/* Subtle left edge fade */}
      {canScrollLeft && (
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#f7f7f7] to-transparent z-10"
        />
      )}

      {/* Subtle right edge fade */}
      {canScrollRight && (
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#f7f7f7] to-transparent z-10"
        />
      )}

      {/* Scrollable track */}
      <div
        ref={trackRef}
        onScroll={updateScrollState}
        className="flex items-stretch gap-2.5 sm:gap-3 lg:gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-0.5"
      >
        {products.map((product) => (
          <div
            key={product.id}
            className="snap-start shrink-0 flex flex-col w-[calc((100%-10px)/2)] sm:w-[calc((100%-24px)/3)] lg:w-[calc((100%-48px)/4)] [&>article]:h-full"
          >
            <ProductCard product={product} onNavigate={onNavigate} />
          </div>
        ))}
      </div>

      {/* Desktop/Tablet navigation buttons */}
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByStep(-1)}
          aria-label={`Geser ${label} ke kiri`}
          className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-lg bg-white border border-[#e5e5e5] shadow-[0_2px_10px_rgba(0,0,0,0.1)] items-center justify-center text-[#111111] hover:bg-[#171717] hover:text-white hover:border-[#171717] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByStep(1)}
          aria-label={`Geser ${label} ke kanan`}
          className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-lg bg-white border border-[#e5e5e5] shadow-[0_2px_10px_rgba(0,0,0,0.1)] items-center justify-center text-[#111111] hover:bg-[#171717] hover:text-white hover:border-[#171717] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
