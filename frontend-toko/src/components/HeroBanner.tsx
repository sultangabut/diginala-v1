import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import type { HeroSlide } from '../types/store';

interface HeroBannerProps {
  slides: HeroSlide[];
  onNavigate: (href: string) => void;
}

export function HeroBanner({ slides, onNavigate }: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    if (Math.abs(delta) > 40) {
      if (delta > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  if (!slides.length) return null;

  return (
    <section
      aria-label="Koleksi pilihan Diginala"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group relative"
    >
      <div className="relative overflow-hidden rounded-lg border border-[#e5e5e5] bg-[#ebebeb] aspect-[16/9] sm:aspect-[2.2/1] lg:aspect-[3/1]">
        {/* Sliding Track */}
        <div
          className="flex w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {slides.map((slide, index) => {
            const isActive = index === activeIndex;
            const failed = Boolean(failedImages[slide.id]);

            return (
              <article
                key={slide.id}
                aria-hidden={!isActive}
                className="w-full h-full shrink-0 relative"
              >
                <a
                  href={slide.ctaHref}
                  tabIndex={isActive ? 0 : -1}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(slide.ctaHref);
                  }}
                  aria-label={slide.altText}
                  className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#171717]"
                >
                  {failed ? (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#f2f2f2] to-[#e5e5e5] text-[#262626]">
                      <ImageOff className="w-8 h-8 opacity-60" aria-hidden="true" />
                    </div>
                  ) : (
                    <img
                      src={slide.imageUrl}
                      alt={slide.altText}
                      width={2304}
                      height={768}
                      referrerPolicy="no-referrer"
                      fetchPriority={index === 0 ? 'high' : undefined}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [slide.id]: true }))
                      }
                      className="w-full h-full object-cover object-center select-none"
                    />
                  )}
                </a>
              </article>
            );
          })}
        </div>

        {/* Arrow Controls */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Slide sebelumnya"
              className="hidden sm:flex absolute left-3.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-white/90 hover:bg-white text-[#111111] border border-[#e5e5e5] items-center justify-center shadow-sm transition-all duration-200 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Slide berikutnya"
              className="hidden sm:flex absolute right-3.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-white/90 hover:bg-white text-[#111111] border border-[#e5e5e5] items-center justify-center shadow-sm transition-all duration-200 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Indicators with generous tap hit areas */}
        {slides.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/30 backdrop-blur-sm">
            {slides.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Tampilkan slide ${idx + 1}`}
                  aria-current={active ? 'true' : 'false'}
                  className="p-1.5 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-200 ${
                      active
                        ? 'w-5 bg-white'
                        : 'w-1.5 bg-white/60 hover:bg-white/90'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
