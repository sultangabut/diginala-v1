import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { buildCategoriesJsonLd, getClientCanonicalOrigin } from '../lib/seo.ts';
import { CategoryIcon } from '../components/CategoryIcon';
import { StickyBar } from '../components/StickyBar';

interface CategoriesPageProps {
  onNavigate: (href: string) => void;
}

export function CategoriesPage({ onNavigate }: CategoriesPageProps) {
  const { categories, catalogLoading, catalogError } = useStore();
  const [activeSlug, setActiveSlug] = useState<string>('all');
  const jsonLd = useMemo(() => buildCategoriesJsonLd(getClientCanonicalOrigin()), []);

  useSeo({
    title: 'Kategori Produk Digital',
    description: 'Jelajahi kategori produk digital di Diginala.',
    path: '/categories',
    jsonLd,
  });

  const visibleCategories =
    activeSlug === 'all' ? categories : categories.filter((c) => c.slug === activeSlug);

  return (
    <main
      id="main-content"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-3 sm:space-y-4 animate-page-enter"
    >
      <h1 className="sr-only">Kategori</h1>

      {catalogLoading ? (
        <section role="status" className="bg-white border border-[#e5e5e5] rounded-lg py-10 px-5 text-center space-y-2">
          <h2 className="text-base font-semibold text-[#111111]">Memuat kategori…</h2>
        </section>
      ) : catalogError ? (
        <section role="alert" className="bg-white border border-[#e5e5e5] rounded-lg py-10 px-5 text-center space-y-2">
          <h2 className="text-base font-semibold text-[#111111]">Kategori tidak dapat dimuat</h2>
          <p className="text-sm text-[#525252]">{catalogError}</p>
        </section>
      ) : categories.length === 0 ? (
        <section className="bg-white border border-[#e5e5e5] rounded-lg py-10 px-5 text-center space-y-2">
          <h2 className="text-base font-semibold text-[#111111]">Kategori belum tersedia</h2>
          <p className="text-sm text-[#525252]">
            Kategori akan ditampilkan di sini setelah katalog diperbarui.
          </p>
        </section>
      ) : (
        <>
          <StickyBar>
            {({ scrollBackIfStuck }) => (
              <nav
                aria-label="Filter kategori"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveSlug('all');
                    scrollBackIfStuck();
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeSlug === 'all'
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111]'
                  }`}
                >
                  Semua
                </button>
                {categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      setActiveSlug(category.slug);
                      scrollBackIfStuck();
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      activeSlug === category.slug
                        ? 'bg-[#111111] text-white'
                        : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111]'
                    }`}
                  >
                    {category.name}
                  </button>
                ))}
              </nav>
            )}
          </StickyBar>

          <div className="space-y-5 sm:space-y-6 pt-1">
            {visibleCategories.map((category) => (
              <section
                key={category.id}
                id={`store-category-${category.id}`}
                aria-labelledby={`cat-title-${category.id}`}
                className="space-y-2.5 sm:space-y-3"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id={`cat-title-${category.id}`}
                    className="text-sm sm:text-base font-bold text-[#111111] truncate"
                  >
                    {category.name}
                  </h2>
                  <a
                    href={`/categories/${category.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/categories/${category.slug}`);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#525252] hover:text-[#111111] whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>Lihat semua</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-2.5 lg:gap-3">
                  {category.children.map((sub) => {
                    const href = `/categories/${category.slug}/${sub.slug}`;
                    return (
                      <a
                        key={sub.id}
                        href={href}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(href);
                        }}
                        className="group flex items-center gap-2.5 sm:gap-3 p-3 sm:p-3.5 rounded-lg bg-white border border-[#e5e5e5] hover:border-[#a3a3a3] transition-colors"
                      >
                        <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#f2f2f2] text-[#262626] flex items-center justify-center shrink-0 group-hover:bg-[#171717] group-hover:text-white transition-colors">
                          <CategoryIcon name={sub.iconName} className="w-4 h-4" />
                        </span>
                        <span className="text-xs sm:text-sm font-semibold text-[#111111] leading-snug truncate">
                          {sub.name}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
