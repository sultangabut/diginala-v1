import { useCallback, useEffect, useRef, useState } from 'react';

interface StickyBarHelpers {
  isStuck: boolean;
  scrollBackIfStuck: () => void;
}

interface StickyBarProps {
  children: React.ReactNode | ((helpers: StickyBarHelpers) => React.ReactNode);
  bleedClassName?: string;
  deps?: ReadonlyArray<unknown>;
}

export function StickyBar({
  children,
  bleedClassName = '-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8',
  deps = [],
}: StickyBarProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isStuck, setIsStuck] = useState(false);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const headerOffset = window.innerWidth >= 768 ? 64 : 56;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting && entry.boundingClientRect.top <= headerOffset);
      },
      {
        rootMargin: `-${headerOffset}px 0px 0px 0px`,
        threshold: 0,
      },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const scrollBackIfStuck = useCallback(() => {
    if (!isStuck || !sentinelRef.current) return;
    const headerOffset = window.innerWidth >= 768 ? 64 : 56;
    const top = sentinelRef.current.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({ top, behavior: 'smooth' });
  }, [isStuck]);

  return (
    <>
      <div ref={sentinelRef} className="h-0 mb-0! pointer-events-none" aria-hidden="true" />
      <div
        className={`sticky top-14 md:top-16 z-30 py-1.5 transition-colors duration-200 ${bleedClassName} ${
          isStuck
            ? 'bg-[#f7f7f7]/95 backdrop-blur-md border-b border-[#e5e5e5] shadow-[0_6px_18px_-14px_rgba(0,0,0,0.22)]'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        {typeof children === 'function' ? children({ isStuck, scrollBackIfStuck }) : children}
      </div>
    </>
  );
}
