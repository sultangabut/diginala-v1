interface BrandMarkProps {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: { box: 24, text: 'text-[17px]' },
  md: { box: 28, text: 'text-[19px]' },
  lg: { box: 36, text: 'text-[23px]' },
};

/**
 * Diginala Split-Folio monogram:
 * - Deep pine-charcoal squircle (#181f1b) aligned with the storefront neutral palette
 * - Warm ivory folio spine (#f6f7f5) representing curated ebooks, templates & digital files
 * - Muted editorial sage arch (#8fb39b) echoing hero photography & instant digital access
 */
export function BrandMark({ compact = false, size = 'md' }: BrandMarkProps) {
  const { box, text } = SIZE_MAP[size];

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={box}
        height={box}
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#181f1b" />
        {/* Left folio spine */}
        <rect x="8.5" y="8" width="4" height="16" rx="1.2" fill="#f6f7f5" />
        {/* Right curved page / portal arch */}
        <path
          d="M14.5 8.8a.8.8 0 0 1 .8-.8h.2a8 8 0 0 1 0 16h-.2a.8.8 0 0 1-.8-.8v-2.4a.8.8 0 0 1 .8-.8h.2a4 4 0 0 0 0-8h-.2a.8.8 0 0 1-.8-.8Z"
          fill="#8fb39b"
        />
      </svg>
      {!compact && (
        <span
          className={`font-display ${text} font-semibold leading-none tracking-[-0.025em] text-[#111111]`}
        >
          Diginala
        </span>
      )}
    </span>
  );
}
