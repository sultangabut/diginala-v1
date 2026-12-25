import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  LayoutGrid,
  MessagesSquare,
  PackageCheck,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, getEffectivePrice } from '../utils/format';
import { BrandMark } from './BrandMark';

interface DesktopHeaderProps {
  activePage: string;
  currentPath: string;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onSearchClear: () => void;
  onNavigate: (href: string) => void;
}

export function DesktopHeader({
  activePage,
  currentPath,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onSearchClear,
  onNavigate,
}: DesktopHeaderProps) {
  const { products, cartCount, unreadNotificationCount, unreadChatCount, isAuthenticated, user, addSearchHistory } = useStore();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [profileOpen, setProfileOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
        setHighlightedIdx(-1);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        setHighlightedIdx(-1);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.subcategoryName.toLowerCase().includes(q) ||
        p.formatLabel.toLowerCase().includes(q),
    ).slice(0, 5);
  }, [searchQuery, products]);

  useEffect(() => {
    setHighlightedIdx(-1);
  }, [searchQuery]);

  const authNext =
    currentPath && !['/login', '/register', '/forgot-password'].includes(currentPath)
      ? `?next=${encodeURIComponent(currentPath)}`
      : '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (highlightedIdx >= 0 && highlightedIdx < suggestions.length) {
      const product = suggestions[highlightedIdx];
      addSearchHistory(product.name);
      setShowSuggestions(false);
      setHighlightedIdx(-1);
      onNavigate(`/${product.categorySlug}/${product.slug}`);
      return;
    }
    const q = searchQuery.trim();
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    if (q) addSearchHistory(q);
    onSearchSubmit(q);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    }
  };

  return (
    <header className="hidden md:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5e5e5]">
      <div className="max-w-[1280px] mx-auto px-6 lg:px-8 h-16 flex items-center gap-3.5 lg:gap-6">
        {/* Brand Zone */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onSearchClear();
            onNavigate('/');
          }}
          aria-label="Diginala Beranda"
          className="shrink-0"
        >
          <BrandMark />
        </a>

        {/* Category link */}
        <a
          href="/categories"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/categories');
          }}
          aria-label="Kategori"
          title="Kategori"
          className={`inline-flex items-center gap-1.5 text-sm font-medium h-9 px-2 lg:px-2.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'categories'
              ? 'text-[#111111] bg-[#f2f2f2]'
              : 'text-[#525252] hover:text-[#111111] hover:bg-[#f7f7f7]'
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline">Kategori</span>
        </a>

        {/* Search combobox */}
        <div
          ref={searchRef}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setShowSuggestions(false);
              setHighlightedIdx(-1);
            }
          }}
          className="relative flex-1 max-w-xl"
        >
          <form role="search" onSubmit={handleSubmit} className="relative">
            <label htmlFor="desktop-product-query" className="sr-only">
              Cari produk digital
            </label>
            <Search
              className="w-4 h-4 text-[#6b6b6b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="desktop-product-query"
              name="q"
              type="search"
              role="combobox"
              aria-expanded={showSuggestions && searchQuery.trim().length > 0}
              aria-controls="desktop-search-listbox"
              aria-autocomplete="list"
              aria-activedescendant={
                highlightedIdx >= 0 && suggestions[highlightedIdx]
                  ? `desktop-search-opt-${suggestions[highlightedIdx].id}`
                  : undefined
              }
              autoComplete="off"
              maxLength={120}
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onKeyDown={handleInputKeyDown}
              onChange={(e) => {
                onSearchQueryChange(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Cari produk digital"
              className="w-full h-10 pl-10 pr-10 rounded-lg bg-[#f2f2f2] border border-[#e0e0e0] text-sm text-[#111111] placeholder:text-[#6b6b6b] transition-colors focus:bg-white focus:border-[#171717] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setShowSuggestions(false);
                  setHighlightedIdx(-1);
                  onSearchClear();
                }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-md text-[#6b6b6b] hover:text-[#111111] hover:bg-[#e5e5e5]/60 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {showSuggestions && searchQuery.trim().length > 0 && (
            <div
              id="desktop-search-listbox"
              role="listbox"
              aria-label="Saran pencarian"
              className="absolute top-[calc(100%+6px)] left-0 right-0 bg-white border border-[#e5e5e5] rounded-lg shadow-[0_18px_40px_-16px_rgba(0,0,0,0.22)] overflow-hidden z-50"
            >
              {suggestions.length > 0 ? (
                <div className="divide-y divide-[#ededed]">
                  {suggestions.map((product, idx) => {
                    const href = `/${product.categorySlug}/${product.slug}`;
                    const active = idx === highlightedIdx;
                    return (
                      <button
                        key={product.id}
                        id={`desktop-search-opt-${product.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => {
                          addSearchHistory(product.name);
                          setShowSuggestions(false);
                          setHighlightedIdx(-1);
                          onNavigate(href);
                        }}
                        className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          active ? 'bg-[#f2f2f2]' : 'hover:bg-[#f7f7f7]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111111] truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#6b6b6b] truncate">
                            {product.categoryName} · {product.formatLabel}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#111111] tabular-nums shrink-0">
                          {formatRupiah(getEffectivePrice(product))}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      addSearchHistory(searchQuery);
                      setShowSuggestions(false);
                      setHighlightedIdx(-1);
                      onSearchSubmit(searchQuery);
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#262626] hover:bg-[#f2f2f2] transition-colors cursor-pointer"
                  >
                    Lihat semua hasil untuk “{searchQuery.trim()}”
                  </button>
                </div>
              ) : (
                <p className="px-4 py-3 text-sm text-[#6b6b6b]">
                  Tidak ada saran cocok untuk “{searchQuery.trim()}”.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Actions Zone */}
        <nav aria-label="Aksi toko" className="ml-auto flex items-center gap-1.5 lg:gap-2 shrink-0">
          <a
            href="/notifications"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/notifications');
            }}
            aria-label={`Notifikasi${unreadNotificationCount > 0 ? `, ${unreadNotificationCount} belum dibaca` : ''}`}
            title="Notifikasi"
            className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activePage === 'notifications'
                ? 'bg-[#f2f2f2] text-[#111111]'
                : 'text-[#525252] hover:bg-[#f7f7f7] hover:text-[#111111]'
            }`}
          >
            <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
            {unreadNotificationCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold leading-4 text-center tabular-nums">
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
            aria-label={`Chat Diginala${unreadChatCount > 0 ? `, ${unreadChatCount} belum dibaca` : ''}`}
            title="Chat"
            className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activePage === 'chat'
                ? 'bg-[#f2f2f2] text-[#111111]'
                : 'text-[#525252] hover:bg-[#f7f7f7] hover:text-[#111111]'
            }`}
          >
            <MessagesSquare className="w-[18px] h-[18px]" aria-hidden="true" />
            {unreadChatCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold leading-4 text-center tabular-nums">
                {unreadChatCount}
              </span>
            )}
          </a>

          <a
            href="/cart"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/cart');
            }}
            aria-label={`Keranjang belanja, ${cartCount} produk`}
            title="Keranjang"
            className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activePage === 'cart'
                ? 'bg-[#f2f2f2] text-[#111111]'
                : 'text-[#525252] hover:bg-[#f7f7f7] hover:text-[#111111]'
            }`}
          >
            <ShoppingBag className="w-[18px] h-[18px]" aria-hidden="true" />
            {cartCount > 0 && (
              <span
                role="status"
                aria-live="polite"
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold leading-[18px] text-center tabular-nums"
              >
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </a>

          <span className="w-px h-5 bg-[#e5e5e5] mx-1.5" aria-hidden="true" />

          {isAuthenticated ? (
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 h-9 px-2.5 rounded-lg hover:bg-[#f2f2f2] transition-colors cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-[#171717] text-white flex items-center justify-center text-xs font-semibold">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden lg:inline text-sm font-medium text-[#111111] max-w-[110px] truncate whitespace-nowrap">
                  {user.name.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#525252]" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+6px)] w-44 bg-white border border-[#e5e5e5] rounded-lg shadow-[0_16px_36px_-14px_rgba(0,0,0,0.22)] py-1 z-50"
                >
                  {[
                    { label: 'Pesanan', href: '/orders', icon: PackageCheck },
                    { label: 'Profil', href: '/profile', icon: UserRound },
                  ].map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onNavigate(item.href);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm text-[#111111] hover:bg-[#f2f2f2] transition-colors cursor-pointer"
                    >
                      <item.icon className="w-4 h-4 text-[#525252]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate(`/login${authNext}`)}
                className="px-3 py-1.5 text-sm font-medium text-[#111111] hover:bg-[#f2f2f2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => onNavigate(`/register${authNext}`)}
                className="px-3.5 py-1.5 text-sm font-semibold text-white bg-[#171717] hover:bg-[#262626] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Daftar
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
