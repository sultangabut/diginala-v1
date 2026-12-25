import { useEffect, useRef, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { useRouter } from './hooks/useRouter';
import { safeDecodeURIComponent } from './lib/seo.ts';
import type { BottomBarPage } from './types/store';
import { BottomBar } from './components/BottomBar';
import { DesktopHeader } from './components/DesktopHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileHomeHeader, MobilePageHeader } from './components/MobileHeader';
import { Toast } from './components/Toast';
import { AuthPage } from './pages/AuthPages';
import { CartPage } from './pages/CartPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryPage } from './pages/CategoryPage';
import { ChatPage } from './pages/ChatPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OrdersPage } from './pages/OrdersPage';
import { PaymentPage } from './pages/PaymentPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProfilePage } from './pages/ProfilePage';

function StorefrontShell() {
  const { route, navigate, goBack } = useRouter();
  const { showToast, cartCount, products, categories, catalogLoading, catalogError } = useStore();
  const [searchQuery, setSearchQuery] = useState(() => route.params.get('q') ?? '');
  const [searchOpen, setSearchOpen] = useState(
    () => route.pathname === '/' && (route.params.get('search') === '1' || Boolean(route.params.get('q'))),
  );
  // Allows ChatPage on mobile to intercept header Back to return from thread -> list
  const mobileBackInterceptRef = useRef<(() => boolean) | null>(null);

  // Fully synchronize search panel & query with URL on navigation / browser Back
  useEffect(() => {
    if (route.pathname === '/') {
      const q = route.params.get('q');
      const searchFlag = route.params.get('search') === '1';
      if (q !== null) {
        setSearchQuery(q);
        setSearchOpen(true);
      } else if (searchFlag) {
        setSearchOpen(true);
      } else {
        setSearchOpen(false);
        setSearchQuery('');
      }
    } else {
      setSearchOpen(false);
    }
  }, [route.pathname, route.search]);

  const segments = route.pathname.split('/').filter(Boolean);
  const path = route.pathname;
  const fullPath = `${route.pathname}${route.search}`;

  // Standalone Auth Routes (intentionally without header and without footer)
  if (path === '/login' || path === '/register' || path === '/forgot-password') {
    const nextParam = route.params.get('next');
    return (
      <>
        <AuthPage
          mode={path === '/login' ? 'login' : path === '/register' ? 'register' : 'forgot-password'}
          nextPath={nextParam}
          onNavigate={navigate}
        />
        <Toast onNavigate={navigate} />
      </>
    );
  }

  // Determine matched page
  let activePage = 'home';
  let bottomNavPage: BottomBarPage | null = null;
  let mobileHeaderTitle = 'Diginala';
  let mobileHeaderBack = '/';
  let mobileHeaderProps: { showSearch?: boolean; showCart?: boolean; showShare?: boolean; onShare?: () => void } = {};
  let pageContent: React.ReactNode = null;
  let bottomClearance: 'none' | 'nav' | 'pdp' | 'cart' | 'checkout' | null = null;

  if (path === '/') {
    activePage = 'home';
    bottomNavPage = 'home';
    pageContent = (
      <HomePage
        searchOpen={searchOpen}
        searchQuery={searchQuery}
        onSelectQuery={(term) => {
          setSearchQuery(term);
          setSearchOpen(true);
          navigate(term ? `/?q=${encodeURIComponent(term)}` : '/?search=1');
        }}
        onNavigate={navigate}
      />
    );
  } else if (path === '/categories') {
    activePage = 'categories';
    bottomNavPage = 'categories';
    mobileHeaderTitle = 'Kategori';
    mobileHeaderProps = { showSearch: true, showCart: false };
    pageContent = <CategoriesPage onNavigate={navigate} />;
  } else if (path === '/products') {
    activePage = 'categories';
    mobileHeaderTitle = 'Produk';
    mobileHeaderProps = { showSearch: true, showCart: true };
    const sortParam = route.params.get('sort') ?? undefined;
    pageContent = <CategoryPage initialSort={sortParam} onNavigate={navigate} />;
  } else if (segments[0] === 'categories' && (segments.length === 2 || segments.length === 3)) {
    const matchedCategory = categories.find((c) => c.slug === segments[1]);
    const matchedSub =
      segments.length === 3
        ? matchedCategory?.children.find((s) => s.slug === segments[2])
        : undefined;

    if (!matchedCategory || (segments.length === 3 && !matchedSub)) {
      activePage = catalogLoading ? 'categories' : '404';
      mobileHeaderTitle = 'Tidak ditemukan';
      mobileHeaderBack = matchedCategory ? `/categories/${matchedCategory.slug}` : '/categories';
      pageContent = catalogLoading
        ? <main id="main-content" role="status" className="p-10 text-center text-sm text-[#525252]">Memuat kategori…</main>
        : catalogError
          ? <main id="main-content" role="alert" className="p-10 text-center text-sm text-[#9a3b26]">Kategori tidak dapat dimuat: {catalogError}</main>
          : <NotFoundPage onNavigate={navigate} />;
    } else {
      activePage = 'categories';
      mobileHeaderTitle = matchedSub ? matchedSub.name : matchedCategory.name;
      mobileHeaderBack = matchedSub ? `/categories/${matchedCategory.slug}` : '/categories';
      mobileHeaderProps = { showSearch: true, showCart: true };
      const sortParam = route.params.get('sort') ?? undefined;
      pageContent = (
        <CategoryPage
          categorySlug={segments[1]}
          subcategorySlug={segments[2]}
          initialSort={sortParam}
          onNavigate={navigate}
        />
      );
    }
  } else if (path === '/cart') {
    activePage = 'cart';
    bottomNavPage = 'cart';
    mobileHeaderTitle = 'Keranjang';
    mobileHeaderProps = { showSearch: false, showCart: false };
    bottomClearance = cartCount > 0 ? 'cart' : 'nav';
    pageContent = <CartPage onNavigate={navigate} />;
  } else if (path === '/checkout') {
    activePage = 'cart';
    const rawBuy = route.params.get('buy');
    const buyProductId = rawBuy ? Number(rawBuy) : null;
    const validBuyId = buyProductId && Number.isFinite(buyProductId) ? buyProductId : null;
    mobileHeaderTitle = 'Checkout';
    mobileHeaderBack = validBuyId ? '/' : '/cart';
    mobileHeaderProps = { showSearch: false, showCart: false };
    bottomClearance = 'checkout';
    pageContent = <CheckoutPage directProductId={validBuyId} onNavigate={navigate} />;
  } else if (segments[0] === 'payment' && segments.length === 2) {
    activePage = 'orders';
    mobileHeaderTitle = 'Pembayaran';
    mobileHeaderBack = '/orders';
    mobileHeaderProps = { showSearch: false, showCart: false };
    pageContent = <PaymentPage orderNumber={safeDecodeURIComponent(segments[1])} onNavigate={navigate} />;
  } else if (path === '/orders') {
    activePage = 'orders';
    bottomNavPage = 'orders';
    mobileHeaderTitle = 'Pesanan';
    mobileHeaderProps = { showSearch: true, showCart: false };
    pageContent = <OrdersPage onNavigate={navigate} />;
  } else if (path === '/chat') {
    activePage = 'chat';
    mobileHeaderTitle = 'Chat';
    mobileHeaderProps = { showSearch: false, showCart: false };
    bottomClearance = 'none';
    const rawProductId = route.params.get('product');
    const parsedId = rawProductId ? Number(rawProductId) : null;
    pageContent = (
      <ChatPage
        initialProductId={parsedId && Number.isFinite(parsedId) ? parsedId : null}
        mobileBackInterceptRef={mobileBackInterceptRef}
        onNavigate={navigate}
      />
    );
  } else if (path === '/notifications') {
    activePage = 'notifications';
    mobileHeaderTitle = 'Notifikasi';
    mobileHeaderProps = { showSearch: false, showCart: true };
    pageContent = <NotificationsPage onNavigate={navigate} />;
  } else if (path === '/profile') {
    activePage = 'profile';
    bottomNavPage = 'profile';
    mobileHeaderTitle = 'Akun';
    mobileHeaderProps = { showSearch: false, showCart: false };
    pageContent = <ProfilePage onNavigate={navigate} />;
  } else if (segments.length === 2) {
    const matchedProduct = products.find(
      (p) => p.categorySlug === segments[0] && p.slug === segments[1],
    );
    if (matchedProduct) {
      activePage = 'categories';
      mobileHeaderTitle = 'Detail produk';
      mobileHeaderBack = `/categories/${matchedProduct.categorySlug}`;
      mobileHeaderProps = {
        showSearch: true,
        showCart: true,
        showShare: true,
        onShare: () => {
          const shareUrl = `${window.location.origin}/${matchedProduct.categorySlug}/${matchedProduct.slug}`;
          if (navigator.clipboard?.writeText) {
            navigator.clipboard
              .writeText(shareUrl)
              .then(() => showToast('Tautan produk berhasil disalin.', 'success'))
              .catch(() => showToast('Tidak dapat menyalin tautan otomatis.', 'error'));
          } else {
            showToast('Browser tidak mendukung salin otomatis.', 'neutral');
          }
        },
      };
      bottomClearance = 'pdp';
      pageContent = <ProductDetailPage product={matchedProduct} onNavigate={navigate} />;
    } else {
      activePage = catalogLoading ? 'categories' : '404';
      mobileHeaderTitle = catalogLoading ? 'Memuat produk…' : 'Tidak ditemukan';
      pageContent = catalogLoading
        ? <main id="main-content" role="status" className="p-10 text-center text-sm text-[#525252]">Memuat produk…</main>
        : catalogError
          ? <main id="main-content" role="alert" className="p-10 text-center text-sm text-[#9a3b26]">Produk tidak dapat dimuat: {catalogError}</main>
          : <NotFoundPage onNavigate={navigate} />;
    }
  } else {
    activePage = '404';
    mobileHeaderTitle = 'Tidak ditemukan';
    pageContent = <NotFoundPage onNavigate={navigate} />;
  }

  const handleGlobalSearchSubmit = (q: string) => {
    const clean = q.trim();
    setSearchQuery(clean);
    setSearchOpen(true);
    navigate(clean ? `/?q=${encodeURIComponent(clean)}` : '/?search=1');
  };

  const handleGlobalSearchClear = () => {
    setSearchQuery('');
    if (path === '/' && searchOpen) {
      setSearchOpen(false);
      navigate('/', { replace: true });
    }
  };

  const resolvedClearance = bottomClearance ?? (bottomNavPage ? 'nav' : 'none');

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f7f7]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#111111] focus:text-white focus:text-sm focus:font-semibold"
      >
        Lewati ke konten utama
      </a>

      <DesktopHeader
        activePage={activePage}
        currentPath={fullPath}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleGlobalSearchSubmit}
        onSearchClear={handleGlobalSearchClear}
        onNavigate={(href) => {
          if (href === '/') {
            setSearchOpen(false);
            setSearchQuery('');
          }
          navigate(href);
        }}
      />

      {path === '/' ? (
        <MobileHomeHeader
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          onSearchOpen={() => {
            setSearchOpen(true);
            navigate(searchQuery.trim() ? `/?q=${encodeURIComponent(searchQuery.trim())}` : '/?search=1');
          }}
          onSearchClose={() => {
            setSearchOpen(false);
            setSearchQuery('');
            navigate('/', { replace: true });
          }}
          onSearchQueryChange={setSearchQuery}
          onSearchSubmit={handleGlobalSearchSubmit}
          onNavigate={navigate}
        />
      ) : (
        <MobilePageHeader
          title={mobileHeaderTitle}
          onBack={() => {
            if (path === '/chat' && mobileBackInterceptRef.current?.()) {
              return;
            }
            goBack(mobileHeaderBack);
          }}
          onNavigate={navigate}
          {...mobileHeaderProps}
        />
      )}

      <div
        className={`flex-1 ${
          resolvedClearance === 'cart'
            ? 'pb-[calc(126px+env(safe-area-inset-bottom,0px))] md:pb-[68px] lg:pb-0'
            : resolvedClearance === 'pdp'
              ? 'pb-[calc(68px+env(safe-area-inset-bottom,0px))] md:pb-0'
              : resolvedClearance === 'checkout'
                ? 'pb-[calc(68px+env(safe-area-inset-bottom,0px))] lg:pb-0'
                : resolvedClearance === 'nav'
                  ? 'pb-[calc(60px+env(safe-area-inset-bottom,0px))] md:pb-0'
                  : ''
        }`}
      >
        {pageContent}
      </div>

      {bottomNavPage && <BottomBar activePage={bottomNavPage} onNavigate={navigate} />}

      <Toast
        onNavigate={navigate}
        bottomOffset={
          resolvedClearance === 'cart'
            ? 'cart'
            : resolvedClearance === 'pdp'
              ? 'pdp'
              : resolvedClearance === 'checkout'
                ? 'checkout'
                : 'default'
        }
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StorefrontShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
