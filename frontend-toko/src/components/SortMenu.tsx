import { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, Check } from 'lucide-react';

export interface SortOption<T extends string = string> {
  value: T;
  label: string;
}

interface SortMenuProps<T extends string> {
  value: T;
  options: ReadonlyArray<SortOption<T>>;
  onChange: (value: T) => void;
  ariaLabel?: string;
}

export function SortMenu<T extends string>({
  value,
  options,
  onChange,
  ariaLabel = 'Urutkan produk',
}: SortMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeLabel = options.find((o) => o.value === value)?.label ?? options[0]?.label ?? '';

  useEffect(() => {
    if (!open) return;

    const activeIdx = Math.max(0, options.findIndex((o) => o.value === value));
    window.requestAnimationFrame(() => optionRefs.current[activeIdx]?.focus());

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, options, value]);

  const handleOptionKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      optionRefs.current[(index + 1) % options.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      optionRefs.current[(index - 1 + options.length) % options.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      optionRefs.current[options.length - 1]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${ariaLabel}: ${activeLabel}`}
        className={`inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          open
            ? 'bg-[#ebebeb] text-[#111111]'
            : 'text-[#525252] hover:bg-[#ebebeb]/80 hover:text-[#111111]'
        }`}
      >
        <ArrowDownUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{activeLabel}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 top-[calc(100%+6px)] w-40 bg-white border border-[#e5e5e5] rounded-lg shadow-[0_12px_32px_-12px_rgba(0,0,0,0.16)] py-1 z-50"
        >
          {options.map((opt, idx) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                ref={(el) => {
                  optionRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={active}
                onKeyDown={(e) => handleOptionKeyDown(idx, e)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? 'font-semibold text-[#111111]'
                    : 'font-medium text-[#525252] hover:bg-[#f7f7f7] hover:text-[#111111]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="w-3.5 h-3.5 text-[#111111] shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
