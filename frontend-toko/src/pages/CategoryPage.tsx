import { useEffect, useMemo, useState } from 'react';
import { PackageOpen } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { getClientCanonicalOrigin } from '../lib/seo.ts';
import { getEffectivePrice } from '../utils/format';
import { InfiniteProductGrid } from '../components/InfiniteProductGrid';
import { StickyBar } from '../components/StickyBar';
import { SortMenu, type SortOption } from '../components/SortMenu';

interface CategoryPageProps {
  categorySlug?: string;
  subcategorySlug?: string;
  initialSort?: string;
  onNavigate: (href: string, options?: { replace?: boolean }) => void;
}

type SortKey = 'newest' | 'bestseller' | 'price_asc' | 'price_desc';

const VALID_SORTS: SortKey[] = ['bestseller', 'newest', 'price_asc', 'price_desc'];

const SORT_OPTIONS: ReadonlyArray<SortOption<SortKey>> = [
  { value: 'bestseller', label: 'Terlaris' },
  { value: 'newest', label: 'Terbaru' },
  { value: 'price_asc', label: 'Termurah' },
  { value: 'price_desc', label: 'Termahal' },
];

function parseSort(raw?: string): SortKey {
  return raw && VALID_SORTS.includes(raw as SortKey) ? (raw as SortKey) : 'bestseller';
}

export function CategoryPage({
  categorySlug,
  subcategorySlug,
  initialSort,
  onNavigate,
}: CategoryPageProps) {
  const { products, categories, catalogLoading, catalogError } = useStore();
  const [sort, setSort] = useState<SortKey>(() => parseSort(initialSort));

  useEffect(() => {
    setSort(parseSort(initialSort));
  }, [initialSort]);

  const isAllProducts = !categorySlug;
  const category = categories.find((c) => c.slug === categorySlug);
  const subcategory = category?.children.find((s) => s.slug === subcategorySlug);

  const basePath = isAllProducts
    ? '/products'
    : subcategory
      ? `/categories/${categorySlug}/${subcategorySlug}`
      : `/categories/${categorySlug}`;

  const pageTitle = isAllProducts
    ? 'Produk'
    : subcategory
      ? subcategory.name
      : category?.name ?? 'Kategori';

  const pageDescription = isAllProducts
    ? 'Katalog lengkap produk digital pilihan Diginala: ebook, template kerja, aset desain, software, kursus, dan preset.'
    : category?.description ?? `Temukan produk digital terbaik pada kategori ${pageTitle} di Diginala.`;

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (categorySlug) {
      list = list.filter((p) => p.categorySlug === categorySlug);
    }
    if (subcategorySlug) {
      list = list.filter((p) => p.subcategorySlug === subcategorySlug);
    }
    if (sort === 'bestseller') {
      list.sort((a, b) => b.soldCount - a.soldCount);
    } else if (sort === 'newest') {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === 'price_asc') {
      list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (sort === 'price_desc') {
      list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    }
    return list;
  }, [categorySlug, subcategorySlug, sort, products]);

  const jsonLd = useMemo(() => {
    const origin = getClientCanonicalOrigin();
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: pageTitle,
        description: pageDescription,
        url: `${origin}${basePath}`,
        inLanguage: 'id-ID',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: filteredProducts.length,
          itemListElement: filteredProducts.map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: p.name,
            url: `${origin}/${p.categorySlug}/${p.slug}`,
          })),
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: origin },
          ...(isAllProducts
            ? [{ '@type': 'ListItem', position: 2, name: 'Produk', item: `${origin}/products` }]
            : [
                { '@type': 'ListItem', position: 2, name: 'Kategori', item: `${origin}/categories` },
                ...(category
                  ? [{ '@type': 'ListItem', position: 3, name: category.name, item: `${origin}/categories/${category.slug}` }]
                  : []),
                ...(subcategory && category
                  ? [{ '@type': 'ListItem', position: 4, name: subcategory.name, item: `${origin}/categories/${category.slug}/${subcategory.slug}` }]
                  : []),
              ]),
        ],
      },
    ];
  }, [isAllProducts, category, subcategory, pageTitle, pageDescription, basePath, filteredProducts]);

  const categoryOgCover = filteredProducts.find((p) => Boolean(p.coverUrl))?.coverUrl;
  const categoryOrigin = getClientCanonicalOrigin();
  useSeo({
    title: pageTitle,
    description: pageDescription,
    path: basePath,
    image: categoryOgCover
      ? categoryOgCover.startsWith('http')
        ? categoryOgCover
        : `${categoryOrigin}${categoryOgCover}`
      : undefined,
    imageAlt: categoryOgCover ? `${pageTitle} — Diginala` : undefined,
    imageWidth: categoryOgCover ? 1200 : undefined,
    imageHeight: categoryOgCover ? 1200 : undefined,
    jsonLd,
  });

  const handleSortChange = (next: SortKey) => {
    setSort(next);
    const suffix = next === 'bestseller' ? '' : `?sort=${next}`;
    onNavigate(`${basePath}${suffix}`, { replace: true });
  };

  return (
    <main
      id="main-content"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-3 sm:space-y-4 animate-page-enter"
    >
      <h1 className="sr-only">{pageTitle}</h1>

      {/* Compact Sticky Filter + Sort Row */}
      <StickyBar deps={[categorySlug, subcategorySlug, isAllProducts]}>
        {({ scrollBackIfStuck }) => (
          <div className="flex items-center justify-between gap-2.5">
            {category && category.children.length > 0 ? (
              <nav aria-label="Subkategori" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(`/categories/${category.slug}`);
                    scrollBackIfStuck();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    !subcategorySlug
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                  }`}
                >
                  Semua
                </button>
                {category.children.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      onNavigate(`/categories/${category.slug}/${sub.slug}`);
                      scrollBackIfStuck();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      subcategorySlug === sub.slug
                        ? 'bg-[#111111] text-white'
                        : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </nav>
            ) : (
              <nav aria-label="Kategori" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('/products');
                    scrollBackIfStuck();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isAllProducts
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                  }`}
                >
                  Semua
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onNavigate(`/categories/${cat.slug}`)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3] transition-colors cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </nav>
            )}

            <div className="flex items-center gap-1.5 shrink-0 pl-1.5 border-l border-[#e5e5e5]">
              <span className="hidden md:inline text-xs text-[#6b6b6b] tabular-nums whitespace-nowrap px-1.5">
                {filteredProducts.length} produk
              </span>
              <SortMenu
                value={sort}
                options={SORT_OPTIONS}
                onChange={handleSortChange}
                ariaLabel="Urutkan produk"
              />
            </div>
          </div>
        )}
      </StickyBar>

      {/* Grid or empty */}
      {catalogLoading ? (
        <p role="status" className="py-16 text-center bg-white border border-[#e5e5e5] rounded-lg text-sm text-[#525252]">
          Memuat katalog…
        </p>
      ) : catalogError ? (
        <p role="alert" className="py-16 text-center bg-white border border-[#e5e5e5] rounded-lg text-sm text-[#9a3b26]">
          Katalog tidak dapat dimuat: {catalogError}
        </p>
      ) : filteredProducts.length > 0 ? (
        <InfiniteProductGrid
          products={filteredProducts}
          resetKey={`${categorySlug ?? 'all'}-${subcategorySlug ?? 'all'}-${sort}`}
          onNavigate={onNavigate}
        />
      ) : (
        <div className="py-16 text-center bg-white border border-[#e5e5e5] rounded-lg space-y-3">
          <PackageOpen className="w-8 h-8 text-[#6b6b6b] mx-auto" aria-hidden="true" />
          <p className="text-base font-semibold text-[#111111]">Belum ada produk pada kategori ini.</p>
          <button
            type="button"
            onClick={() => onNavigate('/products')}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#171717] text-white text-xs font-semibold hover:bg-[#262626] cursor-pointer"
          >
            Lihat semua produk
          </button>
        </div>
      )}
    </main>
  );
}
