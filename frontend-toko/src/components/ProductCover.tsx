import type { CoverLayout, CoverTheme } from '../types/store';

interface ProductCoverProps {
  theme: CoverTheme;
  layout: CoverLayout;
  kicker: string;
  title: string;
  subtitle: string;
  code: string;
  imageUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const THEME_MAP: Record<
  CoverTheme,
  {
    bg: string;
    sheet: string;
    sheetBorder: string;
    ink: string;
    muted: string;
    accent: string;
    accentText: string;
    shape: string;
  }
> = {
  // Harmonized editorial palette matching hero photography (muted sage, forest, moss, linen, sand, terracotta, slate, charcoal)
  sage: {
    bg: 'bg-[#e7ebe7]',
    sheet: 'bg-[#314237]',
    sheetBorder: 'border-[#25332a]',
    ink: 'text-[#f6f7f5]',
    muted: 'text-[#c9d3cc]',
    accent: 'bg-[#e8ede9]',
    accentText: 'text-[#25332a]',
    shape: '#6c8072',
  },
  forest: {
    bg: 'bg-[#e4e7e4]',
    sheet: 'bg-[#1f2923]',
    sheetBorder: 'border-[#303f36]',
    ink: 'text-[#f4f6f4]',
    muted: 'text-[#bac4bd]',
    accent: 'bg-[#f4f6f4]',
    accentText: 'text-[#1f2923]',
    shape: '#3f5246',
  },
  linen: {
    bg: 'bg-[#e2ddd4]',
    sheet: 'bg-[#faf8f4]',
    sheetBorder: 'border-[#c9c3b8]',
    ink: 'text-[#1a1917]',
    muted: 'text-[#55524c]',
    accent: 'bg-[#1a1917]',
    accentText: 'text-[#faf8f4]',
    shape: '#c9c2b5',
  },
  slate: {
    bg: 'bg-[#e6e8eb]',
    sheet: 'bg-[#20262e]',
    sheetBorder: 'border-[#323b47]',
    ink: 'text-[#f5f7fa]',
    muted: 'text-[#b7c0cb]',
    accent: 'bg-[#e1e5eb]',
    accentText: 'text-[#1a2026]',
    shape: '#343e4a',
  },
  terracotta: {
    bg: 'bg-[#eee7e2]',
    sheet: 'bg-[#63473a]',
    sheetBorder: 'border-[#4d372c]',
    ink: 'text-[#faf7f5]',
    muted: 'text-[#e3d4cc]',
    accent: 'bg-[#faf7f5]',
    accentText: 'text-[#4d372c]',
    shape: '#7c5d4e',
  },
  charcoal: {
    bg: 'bg-[#e5e5e5]',
    sheet: 'bg-[#242424]',
    sheetBorder: 'border-[#383838]',
    ink: 'text-[#f5f5f5]',
    muted: 'text-[#b8b8b8]',
    accent: 'bg-[#d4d4d4]',
    accentText: 'text-[#171717]',
    shape: '#363636',
  },
  moss: {
    bg: 'bg-[#e7e8e2]',
    sheet: 'bg-[#464c3d]',
    sheetBorder: 'border-[#353a2e]',
    ink: 'text-[#f7f7f4]',
    muted: 'text-[#cfd4c7]',
    accent: 'bg-[#edf0e8]',
    accentText: 'text-[#31362a]',
    shape: '#616956',
  },
  sand: {
    bg: 'bg-[#e4dfd6]',
    sheet: 'bg-[#c9c0b0]',
    sheetBorder: 'border-[#aea391]',
    ink: 'text-[#1a1917]',
    muted: 'text-[#444039]',
    accent: 'bg-[#1a1917]',
    accentText: 'text-[#f5f3ef]',
    shape: '#b5aa98',
  },
};

export function ProductCover({
  theme,
  layout,
  kicker,
  title,
  subtitle,
  code,
  imageUrl,
  size = 'md',
  className = '',
}: ProductCoverProps) {
  const palette = THEME_MAP[theme] ?? THEME_MAP.sage;

  if (imageUrl) {
    const isLocalCover = /^\/media\/products\/covers\/[^/?#]+$/.test(imageUrl);
    const thumbUrl = isLocalCover ? `${imageUrl}?size=thumb` : undefined;
    const isSmall = size === 'xs' || size === 'sm';
    return (
      <img
        src={isSmall && thumbUrl ? thumbUrl : imageUrl}
        srcSet={
          !isSmall && thumbUrl
            ? `${thumbUrl} 480w, ${imageUrl} 1200w`
            : undefined
        }
        sizes={
          !isSmall && thumbUrl
            ? size === 'lg'
              ? '(max-width: 1024px) 100vw, 560px'
              : '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px'
            : undefined
        }
        alt={title}
        className={`block object-cover ${className}`}
        loading={size === 'lg' ? 'eager' : 'lazy'}
        fetchPriority={size === 'lg' ? 'high' : undefined}
        decoding="async"
      />
    );
  }

  // Clean monogram for tiny cart/order/chat thumbnails (avoids unreadable 6-7px micro-text)
  if (size === 'xs' || size === 'sm') {
    const words = title.trim().split(/\s+/);
    const monogram =
      words.length >= 2
        ? `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase()
        : title.slice(0, 2).toUpperCase();
    return (
      <div
        className={`relative overflow-hidden flex flex-col items-center justify-center ${palette.sheet} ${palette.ink} ${className}`}
        aria-hidden="true"
      >
        <span
          className={`font-display font-semibold tracking-tight leading-none ${
            size === 'sm' ? 'text-base sm:text-lg' : 'text-sm'
          }`}
        >
          {monogram}
        </span>
        {size === 'sm' && (
          <span
            className={`mt-1.5 h-[2px] w-4 rounded-full opacity-60 ${palette.accent}`}
          />
        )}
      </div>
    );
  }

  const isLarge = size === 'lg';

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center ${palette.bg} ${
        isLarge ? 'p-6 sm:p-10 lg:p-12' : 'p-3 sm:p-4 lg:p-5'
      } ${className}`}
    >
      {/* Subtle architectural line decoration */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
        viewBox="0 0 240 200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {layout === 'grid' && (
          <>
            <line x1="60" y1="0" x2="60" y2="200" stroke={palette.shape} strokeWidth="1" />
            <line x1="120" y1="0" x2="120" y2="200" stroke={palette.shape} strokeWidth="1" />
            <line x1="180" y1="0" x2="180" y2="200" stroke={palette.shape} strokeWidth="1" />
            <line x1="0" y1="50" x2="240" y2="50" stroke={palette.shape} strokeWidth="1" />
            <line x1="0" y1="100" x2="240" y2="100" stroke={palette.shape} strokeWidth="1" />
            <line x1="0" y1="150" x2="240" y2="150" stroke={palette.shape} strokeWidth="1" />
          </>
        )}
        {(layout === 'editorial' || layout === 'minimal') && (
          <circle cx="205" cy="35" r="78" fill="none" stroke={palette.shape} strokeWidth="1.2" />
        )}
        {layout === 'architect' && (
          <>
            <rect x="16" y="16" width="208" height="168" fill="none" stroke={palette.shape} strokeWidth="1" />
            <line x1="16" y1="184" x2="224" y2="16" stroke={palette.shape} strokeWidth="0.7" />
          </>
        )}
        {layout === 'poster' && (
          <circle cx="40" cy="170" r="85" fill={palette.shape} opacity="0.3" />
        )}
        {layout === 'stack' && (
          <rect x="28" y="24" width="184" height="152" rx="6" fill="none" stroke={palette.shape} strokeWidth="1" />
        )}
      </svg>

      {/* Secondary stacked page effect for stack layout */}
      {layout === 'stack' && (
        <div
          className={`absolute rounded-[4px] border ${palette.sheetBorder} bg-white/45 translate-x-2 -translate-y-1.5 rotate-3 ${
            isLarge ? 'w-[74%] max-w-[330px] aspect-[4/5] max-h-[84%]' : 'w-[66%] h-[78%]'
          }`}
          aria-hidden="true"
        />
      )}

      {/* Main editorial cover plate */}
      <div
        className={`relative rounded-[4px] border ${palette.sheetBorder} ${palette.sheet} ${palette.ink} shadow-[0_14px_28px_-14px_rgba(0,0,0,0.34)] flex flex-col justify-between transition-transform duration-300 ease-out group-hover:-translate-y-1 ${
          isLarge
            ? 'w-[78%] sm:w-[74%] max-w-[340px] aspect-[4/5] max-h-[88%] p-6 sm:p-8'
            : 'w-[84%] sm:w-[80%] h-full max-h-[92%] p-2.5 sm:p-3.5 lg:p-4'
        }`}
      >
        {/* Top kicker line */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`${palette.muted} truncate ${
              isLarge ? 'text-xs' : 'text-[9px] sm:text-[10px]'
            } font-medium tracking-[0.04em]`}
          >
            {kicker}
          </span>
        </div>

        {/* Center editorial typography */}
        <div className={isLarge ? 'my-5 sm:my-6' : 'my-1 sm:my-1.5'}>
          <div
            className={`font-display font-semibold leading-[1.06] tracking-[-0.02em] ${
              isLarge
                ? 'text-2xl sm:text-3xl lg:text-4xl'
                : 'text-[14px] sm:text-[17px] lg:text-[20px]'
            }`}
          >
            {title}
          </div>
          <p
            className={`${palette.muted} leading-snug ${
              isLarge ? 'text-xs sm:text-sm mt-2.5 sm:mt-3' : 'text-[10px] sm:text-[11px] mt-1 line-clamp-1 sm:line-clamp-2'
            }`}
          >
            {subtitle}
          </p>
        </div>

        {/* Bottom subtle hairline & format tag */}
        <div
          className={`flex items-center justify-between gap-2 border-t border-current/15 ${
            isLarge ? 'pt-3 sm:pt-3.5' : 'pt-1.5 sm:pt-2'
          }`}
        >
          <span
            className={`${palette.muted} font-medium tabular-nums truncate ${
              isLarge ? 'text-[11px]' : 'text-[8.5px] sm:text-[9.5px]'
            } tracking-[0.05em]`}
          >
            {code}
          </span>
          <span
            className={`${palette.accent} ${palette.accentText} hidden sm:inline-block w-4 h-1 rounded-full opacity-85 shrink-0`}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
