import { useMemo, useState } from 'react';
import { Clock, SearchX, Tag, TrendingUp, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { getEffectivePrice } from '../utils/format';
import { InfiniteProductGrid } from './InfiniteProductGrid';
import { SortMenu, type SortOption } from './SortMenu';

type SortMode = 'relevance' | 'price_asc' | 'price_desc' | 'newest';

const SORT_OPTIONS: ReadonlyArray<SortOption<SortMode>> = [
  { value: 'relevance', label: 'Relevan' },
  { value: 'newest', label: 'Terbaru' },
  { value: 'price_asc', label: 'Termurah' },
  { value: 'price_desc', label: 'Termahal' },
];

interface SearchPanelProps {
  query: string;
  onSelectQuery: (term: string) => void;
  onNavigate: (href: string) => void;
}

export function SearchPanel({ query, onSelectQuery, onNavigate }: SearchPanelProps) {
  const { products, vouchers, trendingKeywords, catalogLoading, catalogError, searchHistory, removeSearchHistoryItem, clearSearchHistory, addSearchHistory, showToast } =
    useStore();
  const [sort, setSort] = useState<SortMode>('relevance');

  const trimmed = query.trim();

  useSeo({
    title: trimmed ? `Cari “${trimmed}”` : 'Pencarian',
    description: 'Temukan ebook, template Notion, UI kit Figma, software, dan kursus digital di Diginala.',
    path: trimmed ? `/?q=${encodeURIComponent(trimmed)}` : '/?search=1',
    noIndex: true,
  });

  const results = useMemo(() => {
    if (!trimmed) return [];
    const q = trimmed.toLowerCase();
    const matched = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.subcategoryName.toLowerCase().includes(q) ||
        p.formatLabel.toLowerCase().includes(q),
    );
    const list = [...matched];
    if (sort === 'price_asc') {
      list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (sort === 'price_desc') {
      list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    } else if (sort === 'newest') {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list;
  }, [trimmed, sort, products]);

  const recommendations = useMemo(
    () =>
      [...products].sort(
        (a, b) => Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller)) || b.soldCount - a.soldCount,
      ),
    [products],
  );

  const copyVoucher = (code: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(code)
        .then(() => showToast(`Kode voucher ${code} disalin.`, 'success'))
        .catch(() => showToast('Tidak dapat menyalin kode voucher otomatis.', 'error'));
    } else {
      showToast('Browser tidak mendukung salin otomatis.', 'neutral');
    }
  };

  return (
    <section
      aria-label="Hasil pencarian"
      className="space-y-4 animate-page-enter"
    >
      <h1 className="sr-only">
        {trimmed ? `Hasil pencarian untuk ${trimmed}` : 'Pencarian'}
      </h1>

      {/* Sleek micro-toolbar when results are active */}
      {trimmed && (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#e5e5e5]">
          <p className="text-xs text-[#6b6b6b] tabular-nums" role="status" aria-live="polite">
            {results.length} produk untuk “{trimmed}”
          </p>

          <div className="shrink-0">
            <SortMenu
              value={sort}
              options={SORT_OPTIONS}
              onChange={setSort}
              ariaLabel="Urutkan hasil pencarian"
            />
          </div>
        </div>
      )}
      {catalogLoading && (
        <p role="status" className="py-8 text-center text-sm text-[#525252]">Memuat katalog…</p>
      )}
      {catalogError && (
        <p role="alert" className="py-8 text-center text-sm text-[#9a3b26]">Katalog tidak dapat dimuat: {catalogError}</p>
      )}

      {/* Empty query discovery view */}
      {!trimmed ? (
        <div className="space-y-4">
          {searchHistory.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#6b6b6b]" aria-hidden="true" />
                  <span>Riwayat</span>
                </h2>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs font-medium text-[#6b6b6b] hover:text-[#111111] px-1.5 py-1 cursor-pointer shrink-0"
                >
                  Hapus
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchHistory.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1 bg-white border border-[#e5e5e5] rounded-lg text-xs text-[#111111] pl-3 pr-1 py-1"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectQuery(term)}
                      className="font-medium py-0.5 hover:text-[#262626] cursor-pointer"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSearchHistoryItem(term)}
                      aria-label={`Hapus ${term} dari riwayat`}
                      className="w-7 h-7 flex items-center justify-center rounded text-[#6b6b6b] hover:text-[#111111] hover:bg-[#f2f2f2] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </section>
          )}

          {trendingKeywords.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#6b6b6b]" aria-hidden="true" />
                <span>Trending</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {trendingKeywords.map((keyword) => (
                  <button
                    key={keyword}
                    type="button"
                    onClick={() => {
                      addSearchHistory(keyword);
                      onSelectQuery(keyword);
                    }}
                    className="px-3 py-2 rounded-lg bg-white hover:bg-[#ebebeb] border border-[#e5e5e5] text-xs font-medium text-[#111111] transition-colors cursor-pointer"
                  >
                    {keyword}
                  </button>
                ))}
              </div>
            </section>
          )}

          {vouchers.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#6b6b6b]" aria-hidden="true" />
                <span>Promo</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {vouchers.map((v) => (
                  <button
                    key={v.code}
                    type="button"
                    onClick={() => copyVoucher(v.code)}
                    className="text-left p-3.5 rounded-lg border border-[#e5e5e5] bg-white hover:border-[#a3a3a3] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-bold text-[#8f4f22] tracking-[0.04em] tabular-nums">
                      {v.code}
                    </p>
                    <p className="text-sm font-semibold text-[#111111] mt-0.5">{v.title}</p>
                    <p className="text-xs text-[#525252] mt-1 line-clamp-2">{v.description}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold text-[#111111]">Rekomendasi</h2>
            <InfiniteProductGrid
              products={recommendations}
              resetKey="search-recs"
              onNavigate={onNavigate}
            />
          </section>
        </div>
      ) : results.length > 0 ? (
        <InfiniteProductGrid
          products={results}
          resetKey={`${trimmed}-${sort}`}
          onNavigate={onNavigate}
        />
      ) : (
        <div className="py-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-lg bg-[#f2f2f2] text-[#525252] mx-auto flex items-center justify-center">
            <SearchX className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#111111]">
            Produk tidak ditemukan
          </h2>
          <p className="text-sm text-[#525252] max-w-sm mx-auto">
            Coba kata kunci lain seperti “Figma”, “Notion”, “Ebook”, atau “Preset”.
          </p>
          <button
            type="button"
            onClick={() => onSelectQuery('')}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#171717] text-white text-xs font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
          >
            Reset pencarian
          </button>
        </div>
      )}
    </section>
  );
}
