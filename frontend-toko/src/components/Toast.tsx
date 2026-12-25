import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface ToastProps {
  onNavigate: (href: string) => void;
  bottomOffset?: 'default' | 'cart' | 'pdp' | 'checkout';
}

const OFFSET_CLASS = {
  default: 'bottom-[calc(72px+env(safe-area-inset-bottom,0px))] md:bottom-6',
  pdp: 'bottom-[calc(76px+env(safe-area-inset-bottom,0px))] md:bottom-6',
  checkout: 'bottom-[calc(76px+env(safe-area-inset-bottom,0px))] lg:bottom-6',
  cart: 'bottom-[calc(134px+env(safe-area-inset-bottom,0px))] md:bottom-[76px] lg:bottom-6',
};

export function Toast({ onNavigate, bottomOffset = 'default' }: ToastProps) {
  const { toast, dismissToast } = useStore();
  if (!toast) return null;

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'error'
        ? XCircle
        : Info;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className={`fixed ${OFFSET_CLASS[bottomOffset]} left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md animate-toast`}
    >
      <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-[#111111] text-[#f7f7f7] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45)] border border-white/10">
        <Icon
          className={`w-4 h-4 shrink-0 ${
            toast.tone === 'success'
              ? 'text-[#6fd39b]'
              : toast.tone === 'error'
                ? 'text-[#f2a28d]'
                : 'text-[#d4d4d4]'
          }`}
          aria-hidden="true"
        />
        <p className="text-xs sm:text-sm leading-snug flex-1 min-w-0">{toast.text}</p>
        {toast.actionLabel && (toast.onAction || toast.actionHref) && (
          <button
            type="button"
            onClick={() => {
              const fn = toast.onAction;
              const href = toast.actionHref;
              dismissToast();
              if (fn) fn();
              else if (href) onNavigate(href);
            }}
            className="text-xs font-semibold text-[#f7f7f7] hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0 px-1 py-0.5 cursor-pointer"
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Tutup notifikasi"
          className="w-7 h-7 -mr-1.5 flex items-center justify-center rounded-md text-[#b8b8b8] hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
