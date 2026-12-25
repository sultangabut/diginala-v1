import { House, LayoutGrid, PackageCheck, ShoppingBag, UserRound } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { BottomBarPage } from '../types/store';

interface BottomBarProps {
  activePage: BottomBarPage;
  onNavigate: (href: string) => void;
}

const LINKS: Array<{
  page: BottomBarPage;
  href: string;
  label: string;
  Icon: typeof House;
}> = [
  { page: 'home', href: '/', label: 'Beranda', Icon: House },
  { page: 'categories', href: '/categories', label: 'Kategori', Icon: LayoutGrid },
  { page: 'orders', href: '/orders', label: 'Pesanan', Icon: PackageCheck },
  { page: 'cart', href: '/cart', label: 'Keranjang', Icon: ShoppingBag },
  { page: 'profile', href: '/profile', label: 'Akun', Icon: UserRound },
];

export function BottomBar({ activePage, onNavigate }: BottomBarProps) {
  const { cartCount } = useStore();

  return (
    <nav
      aria-label="Navigasi utama"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e5e5e5] pb-safe"
    >
      <div className="h-[58px] px-1 flex items-center justify-around">
        {LINKS.map(({ page, href, label, Icon }) => {
          const active = page === activePage;
          return (
            <a
              key={page}
              href={href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(href);
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[11px] transition-colors ${
                active ? 'font-semibold text-[#111111]' : 'font-medium text-[#666666] hover:text-[#111111]'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon
                  className="w-[19px] h-[19px]"
                  strokeWidth={active ? 2.25 : 1.75}
                  aria-hidden="true"
                />
                {page === 'cart' && cartCount > 0 && (
                  <span
                    role="status"
                    aria-live="polite"
                    className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#111111] text-white text-[10px] font-bold leading-4 text-center tabular-nums"
                  >
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
