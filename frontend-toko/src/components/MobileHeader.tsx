import { Bell, ChevronLeft, MessagesSquare, Search, Share2, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface MobileHomeHeaderProps {
  searchOpen: boolean;
  searchQuery: string;
  onSearchOpen: () => void;
  onSearchClose: () => void;
  onSearchQueryChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigate: (href: string) => void;
}

export function MobileHomeHeader({
  searchOpen,
  searchQuery,
  onSearchOpen,
  onSearchClose,
  onSearchQueryChange,
  onSearchSubmit,
  onNavigate,
}: MobileHomeHeaderProps) {
  const { unreadNotificationCount, unreadChatCount, addSearchHistory } = useStore();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) addSearchHistory(searchQuery);
    onSearchSubmit(searchQuery);
  };

  return (
    <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5e5e5]">
      <div className="h-14 px-4 flex items-center gap-2">
        {searchOpen && (
          <button
            type="button"
            onClick={onSearchClose}
            aria-label="Kembali"
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2] shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <form role="search" onSubmit={handleSubmit} className="relative flex-1 min-w-0">
          <label htmlFor="mobile-product-query" className="sr-only">
            Cari produk
          </label>
          <Search
            className="w-4 h-4 text-[#6b6b6b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="mobile-product-query"
            name="q"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={searchQuery}
            onFocus={() => {
              if (!searchOpen) onSearchOpen();
            }}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Cari produk digital"
            className="w-full h-9 pl-9 pr-9 rounded-lg bg-[#f2f2f2] border border-[#e0e0e0] text-sm text-[#111111] placeholder:text-[#6b6b6b] focus:bg-white focus:border-[#171717] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              aria-label="Hapus kata kunci"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-md text-[#6b6b6b] hover:text-[#111111] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {!searchOpen && (
          <nav aria-label="Aksi beranda" className="flex items-center gap-0.5 shrink-0">
            <a
              href="/notifications"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/notifications');
              }}
              aria-label={`Notifikasi${unreadNotificationCount > 0 ? `, ${unreadNotificationCount} belum dibaca` : ''}`}
              className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2]"
            >
              <Bell className="w-[19px] h-[19px]" aria-hidden="true" />
              {unreadNotificationCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111111] text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                  {unreadNotificationCount}
                </span>
              )}
            </a>

            <a
              href="/chat"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/chat');
              }}
              aria-label={`Chat${unreadChatCount > 0 ? `, ${unreadChatCount} belum dibaca` : ''}`}
              className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2]"
            >
              <MessagesSquare className="w-[19px] h-[19px]" aria-hidden="true" />
              {unreadChatCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111111] text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                  {unreadChatCount}
                </span>
              )}
            </a>
          </nav>
        )}
      </div>
    </header>
  );
}

interface MobilePageHeaderProps {
  title: string;
  onBack: () => void;
  showSearch?: boolean;
  showCart?: boolean;
  showShare?: boolean;
  onShare?: () => void;
  onNavigate: (href: string) => void;
}

export function MobilePageHeader({
  title,
  onBack,
  showSearch = true,
  showCart = false,
  showShare = false,
  onShare,
  onNavigate,
}: MobilePageHeaderProps) {
  const { cartCount } = useStore();

  return (
    <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5e5e5]">
      <div className="h-14 px-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="w-9 h-9 -ml-1 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2] shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Rendered as <p> instead of <h1> so each page owns exactly one semantic <h1> */}
        <p className="text-[15px] font-semibold text-[#111111] truncate flex-1 min-w-0">
          {title}
        </p>

        <nav aria-label="Aksi halaman" className="flex items-center gap-0.5 shrink-0">
          {showShare && (
            <button
              type="button"
              onClick={onShare}
              aria-label="Bagikan halaman"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2] cursor-pointer"
            >
              <Share2 className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          )}
          {showSearch && (
            <a
              href="/?search=1"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/?search=1');
              }}
              aria-label="Cari produk"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2]"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            </a>
          )}
          {showCart && (
            <a
              href="/cart"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/cart');
              }}
              aria-label={`Keranjang, ${cartCount} produk`}
              className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#f2f2f2]"
            >
              <ShoppingBag className="w-[18px] h-[18px]" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111111] text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
