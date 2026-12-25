import { useMemo, useState } from 'react';
import { Download, Headphones, ShieldCheck, ThumbsUp } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { buildHomeJsonLd, getClientCanonicalOrigin } from '../lib/seo.ts';
import { HeroBanner } from '../components/HeroBanner';
import { InfiniteProductGrid } from '../components/InfiniteProductGrid';
import { ProductCarousel } from '../components/ProductCarousel';
import { SearchPanel } from '../components/SearchPanel';
import { StickyBar } from '../components/StickyBar';
import { SubcategoryCarousel } from '../components/SubcategoryCarousel';

interface HomePageProps {
  searchOpen: boolean;
  searchQuery: string;
  onSelectQuery: (term: string) => void;
  onNavigate: (href: string) => void;
}

export function HomePage({
  searchOpen,
  searchQuery,
  onSelectQuery,
  onNavigate,
}: HomePageProps) {
  const { products, categories, sliders, catalogLoading, catalogError } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const jsonLd = useMemo(() => buildHomeJsonLd(getClientCanonicalOrigin()), []);

  const customTitle =
    typeof document !== 'undefined'
      ? document.querySelector('meta[name="diginala-site-title"]')?.getAttribute('content') || ''
      : '';
  const customDescription =
    typeof document !== 'undefined'
      ? document.querySelector('meta[name="diginala-site-description"]')?.getAttribute('content') || ''
      : '';

  useSeo({
    title: customTitle || 'Diginala — Toko Produk Digital',
    description: customDescription || 'Jelajahi katalog produk digital Diginala.',
    path: '/',
    noIndex: searchOpen,
    jsonLd,
  });

  const newestProducts = useMemo(
    () =>
      [...products]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8),
    [products],
  );

  // Genuine best sellers sorted purely by soldCount
  const bestSellers = useMemo(
    () =>
      [...products]
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 8),
    [products],
  );

  const forYouProducts = useMemo(() => {
    if (selectedCategory === 'all') return products;
    return products.filter((p) => p.categorySlug === selectedCategory);
  }, [selectedCategory, products]);

  const allSubcategories = useMemo(
    () => categories.flatMap((category) => category.children),
    [categories],
  );

  if (searchOpen) {
    return (
      <main id="main-content" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6">
        <SearchPanel
          query={searchQuery}
          onSelectQuery={onSelectQuery}
          onNavigate={onNavigate}
        />
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-4 sm:space-y-5 lg:space-y-6 animate-page-enter"
    >
      <h1 className="sr-only">
        Diginala — Toko Produk Digital
      </h1>

      {/* Hero Carousel */}
      {sliders.length > 0 && <HeroBanner slides={sliders} onNavigate={onNavigate} />}

      {products.length > 0 && (
        <section
          aria-label="Layanan Diginala"
          className="flex items-center justify-around sm:justify-center gap-3 sm:gap-8 py-2 border-y border-[#e5e5e5]/70"
        >
          {[
            { icon: Download, label: 'Akses instan' },
            { icon: ShieldCheck, label: 'Bayar aman' },
            { icon: Headphones, label: 'Bantuan cepat' },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#525252] whitespace-nowrap"
            >
              <Icon className="w-3.5 h-3.5 text-[#2f4538] shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </div>
          ))}
        </section>
      )}

      {catalogLoading ? (
        <section role="status" className="bg-white border border-[#e5e5e5] rounded-lg py-10 px-5 text-center space-y-2">
          <h2 className="text-base font-semibold text-[#111111]">Memuat katalog…</h2>
        </section>
      ) : catalogError ? (
        <section role="alert" className="bg-white border border-[#e5e5e5] rounded-lg py-10 px-5 text-center space-y-2">
          <h2 className="text-base font-semibold text-[#111111]">Katalog tidak dapat dimuat</h2>
          <p className="text-sm text-[#525252]">{catalogError}</p>
        </section>
      ) : products.length === 0 ? (
        <section className="bg-white border border-[#e5e5e5] rounded-lg py-10 px-5 text-center space-y-2">
          <h2 className="text-base font-semibold text-[#111111]">Katalog belum tersedia</h2>
          <p className="text-sm text-[#525252]">
            Produk akan ditampilkan di sini setelah katalog diperbarui.
          </p>
        </section>
      ) : (
        <>
          {/* All Subcategories Carousel */}
          <SubcategoryCarousel items={allSubcategories} onNavigate={onNavigate} />

          {/* Produk Terbaru */}
          <section aria-labelledby="home-newest-title" className="space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 id="home-newest-title" className="text-lg sm:text-xl font-bold text-[#111111]">
            Produk terbaru
          </h2>
          <a
            href="/products?sort=newest"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/products?sort=newest');
            }}
            className="text-xs sm:text-sm font-semibold text-[#525252] hover:text-[#111111] transition-colors whitespace-nowrap"
          >
            Lihat semua
          </a>
        </div>
        <ProductCarousel products={newestProducts} label="Produk terbaru" onNavigate={onNavigate} />
          </section>

          {/* Produk Terlaris */}
          {bestSellers.some((product) => product.soldCount > 0) && (
          <section aria-labelledby="home-bestsellers-title" className="space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 id="home-bestsellers-title" className="text-lg sm:text-xl font-bold text-[#111111]">
            Produk terlaris
          </h2>
          <a
            href="/products?sort=bestseller"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/products?sort=bestseller');
            }}
            className="text-xs sm:text-sm font-semibold text-[#525252] hover:text-[#111111] transition-colors whitespace-nowrap"
          >
            Lihat semua
          </a>
        </div>
        <ProductCarousel products={bestSellers} label="Produk terlaris" onNavigate={onNavigate} />
          </section>
          )}

          {/* Produk Untukmu with sticky interactive category tabs */}
          <section aria-label="Produk untukmu" className="space-y-2.5 sm:space-y-3">
        <StickyBar deps={[searchOpen, searchQuery]}>
          {({ scrollBackIfStuck }) => (
            <div
              role="tablist"
              aria-label="Filter kategori produk"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'all'}
                onClick={() => {
                  setSelectedCategory('all');
                  scrollBackIfStuck();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#111111] text-white'
                    : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Untukmu</span>
              </button>

              {categories.map((category) => {
                const active = selectedCategory === category.slug;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSelectedCategory(category.slug);
                      scrollBackIfStuck();
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                    }`}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
          )}
        </StickyBar>

        <InfiniteProductGrid
          products={forYouProducts}
          resetKey={selectedCategory}
          onNavigate={onNavigate}
        />
          </section>
        </>
      )}
    </main>
  );
}
