import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface InfiniteProductGridProps {
  products: Product[];
  onNavigate: (href: string) => void;
  pageSize?: number;
  resetKey?: string | number;
  className?: string;
}

export function InfiniteProductGrid({
  products,
  onNavigate,
  pageSize = 8,
  resetKey,
  className = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3 lg:gap-4',
}: InfiniteProductGridProps) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);

  const hasMore = visibleCount < products.length;
  const visibleProducts = products.slice(0, visibleCount);

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + pageSize, products.length));
        }
      },
      { rootMargin: '320px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, visibleCount, pageSize, products.length]);

  return (
    <div>
      <div className={className}>
        {visibleProducts.map((product) => (
          <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
        ))}
      </div>

      {hasMore && (
        <div
          ref={sentinelRef}
          aria-hidden="true"
          className="py-5 flex items-center justify-center"
        >
          <Loader2 className="w-4 h-4 text-[#6b6b6b] animate-spin" />
        </div>
      )}
    </div>
  );
}
