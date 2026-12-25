import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';

export interface SubcategoryCarouselItem {
  id: number;
  name: string;
  slug: string;
  parentSlug: string;
  iconName: string;
}

interface SubcategoryCarouselProps {
  items: SubcategoryCarouselItem[];
  onNavigate: (href: string) => void;
}

export function SubcategoryCarousel({ items, onNavigate }: SubcategoryCarouselProps) {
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
  }, [updateScrollState, items.length]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section aria-label="Subkategori" className="relative">
      {/* Subtle left edge fade */}
      {canScrollLeft && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-14 bg-gradient-to-r from-[#f7f7f7] to-transparent z-10"
        />
      )}

      {/* Subtle right edge fade */}
      {canScrollRight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-14 bg-gradient-to-l from-[#f7f7f7] to-transparent z-10"
        />
      )}

      {/* Scrollable track */}
      <div
        ref={trackRef}
        onScroll={updateScrollState}
        className="flex items-stretch gap-2 sm:gap-2.5 lg:gap-3 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-0.5"
      >
        {items.map((sub) => {
          const href = `/categories/${sub.parentSlug}/${sub.slug}`;
          return (
            <a
              key={`${sub.parentSlug}-${sub.slug}`}
              href={href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(href);
              }}
              className="group snap-start shrink-0 w-[92px] sm:w-[108px] lg:w-[116px] flex flex-col items-center gap-2 p-2.5 sm:p-3 rounded-lg bg-white border border-[#e5e5e5] hover:border-[#a3a3a3] transition-colors text-center"
            >
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#f2f2f2] text-[#262626] flex items-center justify-center group-hover:bg-[#171717] group-hover:text-white transition-colors shrink-0">
                <CategoryIcon name={sub.iconName} className="w-[18px] h-[18px]" />
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-[#111111] leading-snug line-clamp-2">
                {sub.name}
              </span>
            </a>
          );
        })}
      </div>

      {/* Desktop/Tablet navigation buttons */}
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByStep(-1)}
          aria-label="Geser subkategori ke kiri"
          className="hidden md:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-lg bg-white border border-[#e5e5e5] shadow-[0_2px_8px_rgba(0,0,0,0.08)] items-center justify-center text-[#111111] hover:bg-[#171717] hover:text-white hover:border-[#171717] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByStep(1)}
          aria-label="Geser subkategori ke kanan"
          className="hidden md:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-lg bg-white border border-[#e5e5e5] shadow-[0_2px_8px_rgba(0,0,0,0.08)] items-center justify-center text-[#111111] hover:bg-[#171717] hover:text-white hover:border-[#171717] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </section>
  );
}
