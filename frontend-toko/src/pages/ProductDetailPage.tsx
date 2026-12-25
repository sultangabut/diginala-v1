import { useMemo, useState } from 'react';
import {
  Check,
  CircleCheck,
  MessagesSquare,
  Share2,
  ShoppingCart,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { buildProductJsonLd, getClientCanonicalOrigin, truncateMetaDescription } from '../lib/seo.ts';
import type { Product } from '../types/store';
import { formatRupiah, getDiscountBadgeText, getEffectivePrice } from '../utils/format';
import { InfiniteProductGrid } from '../components/InfiniteProductGrid';
import { ProductCover } from '../components/ProductCover';

interface ProductDetailPageProps {
  product: Product;
  onNavigate: (href: string) => void;
}

export function ProductDetailPage({ product, onNavigate }: ProductDetailPageProps) {
  const { addToCart, ownedProductIds, showToast, products } = useStore();
  const [addedFeedback, setAddedFeedback] = useState(false);

  const effectivePrice = getEffectivePrice(product);
  const discountLabel = getDiscountBadgeText(product);
  const isOwned = ownedProductIds.has(product.id);
  const productUrl = `${window.location.origin}/${product.categorySlug}/${product.slug}`;

  const productMeta = useMemo(
    () => ({
      priceAmount: effectivePrice,
      priceCurrency: 'IDR',
      availability: 'in stock' as const,
    }),
    [effectivePrice],
  );

  const canonicalOrigin = getClientCanonicalOrigin();
  const hasCover = Boolean(product.coverUrl);
  const productOgImage = hasCover
    ? product.coverUrl!.startsWith('http')
      ? product.coverUrl!
      : `${canonicalOrigin}${product.coverUrl}`
    : undefined;
  const jsonLd = useMemo(() => buildProductJsonLd(canonicalOrigin, product), [canonicalOrigin, product]);

  useSeo({
    title: product.name,
    description: truncateMetaDescription(product.description, 155),
    path: `/${product.categorySlug}/${product.slug}`,
    type: 'product',
    image: productOgImage,
    imageAlt: hasCover ? `${product.name} — ${product.formatLabel} di Diginala` : undefined,
    imageWidth: hasCover ? 1200 : undefined,
    imageHeight: hasCover ? 1200 : undefined,
    productMeta,
    jsonLd,
  });

  const relatedProducts = useMemo(
    () =>
      products.filter((p) => p.id !== product.id && p.categorySlug === product.categorySlug).concat(
        products.filter((p) => p.id !== product.id && p.categorySlug !== product.categorySlug),
      ),
    [product, products],
  );

  const handleAddToCart = () => {
    addToCart(product.id);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1200);
  };

  // Direct buy-now avoids overwriting user's cart selection state
  const handleBuyNow = () => {
    onNavigate(`/checkout?buy=${product.id}`);
  };

  const handleShare = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(productUrl)
        .then(() => showToast('Tautan produk berhasil disalin.', 'success'))
        .catch(() => showToast('Tidak dapat menyalin tautan otomatis.', 'error'));
    } else {
      showToast('Browser tidak mendukung salin otomatis.', 'neutral');
    }
  };

  return (
    <>
      <main
        id="main-content"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-4 sm:space-y-5 lg:space-y-6 animate-page-enter"
      >
        {/* Unified 2-column PDP card */}
        <article className="bg-white border border-[#e5e5e5] rounded-lg overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-stretch">
            {/* Left cover pane */}
            <div className="border-b lg:border-b-0 lg:border-r border-[#e5e5e5] overflow-hidden">
              <ProductCover
                theme={product.coverTheme}
                layout={product.coverLayout}
                kicker={product.coverKicker}
                title={product.coverTitle}
                subtitle={product.coverSubtitle}
                code={product.coverCode}
                imageUrl={product.coverUrl}
                size="lg"
                className="aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[480px] w-full"
              />
            </div>

            {/* Right detail & purchase pane */}
            <div className="p-4 sm:p-6 lg:p-7 flex flex-col gap-4 sm:gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <nav aria-label="Kategori produk" className="text-xs font-medium text-[#525252] flex items-center gap-1.5 min-w-0 truncate">
                    <a
                      href={`/categories/${product.categorySlug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/categories/${product.categorySlug}`);
                      }}
                      className="hover:text-[#111111] hover:underline truncate"
                    >
                      {product.categoryName}
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href={`/categories/${product.categorySlug}/${product.subcategorySlug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/categories/${product.categorySlug}/${product.subcategorySlug}`);
                      }}
                      className="hover:text-[#111111] hover:underline truncate"
                    >
                      {product.subcategoryName}
                    </a>
                  </nav>
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Bagikan produk"
                    className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-[#525252] hover:text-[#111111] transition-colors cursor-pointer shrink-0"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bagikan</span>
                  </button>
                </div>

                <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#111111] leading-snug tracking-[-0.02em]">
                  {product.name}
                </h1>

                {(product.rating > 0 || product.reviewCount > 0 || product.soldCount > 0) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#525252] tabular-nums">
                    {(product.rating > 0 || product.reviewCount > 0) && (
                      <>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#111111]">
                          <Star className="w-3.5 h-3.5 fill-[#9a6d1f] text-[#9a6d1f]" aria-hidden="true" />
                          {product.rating.toFixed(1)}
                        </span>
                        <span>({product.reviewCount} ulasan)</span>
                      </>
                    )}
                    {product.soldCount > 0 && (
                      <>
                        {(product.rating > 0 || product.reviewCount > 0) && <span aria-hidden="true">·</span>}
                        <span>{product.soldCount.toLocaleString('id-ID')} terjual</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Price */}
              <div className="py-3.5 border-y border-[#ededed] flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <p className="text-2xl sm:text-[28px] font-bold text-[#111111] tabular-nums tracking-[-0.02em]">
                  {formatRupiah(effectivePrice)}
                </p>
                {product.promotionPreview && (
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-[#8f4f22]">{discountLabel}</span>
                    <del className="text-[#6b6b6b]">{formatRupiah(product.price)}</del>
                  </div>
                )}
              </div>

              {isOwned && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#eef5f1] border border-[#cde0d5] text-xs text-[#2a5d42]">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CircleCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Sudah Anda miliki</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/orders')}
                    className="font-semibold underline underline-offset-2 hover:text-[#1d422e] cursor-pointer whitespace-nowrap"
                  >
                    Buka pesanan
                  </button>
                </div>
              )}

              {/* Desktop Primary CTAs */}
              <div className="hidden md:flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="w-full h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
                >
                  {isOwned ? 'Beli lisensi tambahan' : 'Beli sekarang'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className={`h-10 rounded-lg border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      addedFeedback
                        ? 'bg-[#2a5d42] text-white border-[#2a5d42]'
                        : 'bg-white text-[#111111] border-[#d4d4d4] hover:bg-[#f2f2f2]'
                    }`}
                  >
                    {addedFeedback ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Ditambahkan</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                        <span>Keranjang</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/chat?product=${product.id}`)}
                    className="h-10 rounded-lg border border-[#d4d4d4] bg-white text-[#111111] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#f2f2f2] transition-colors cursor-pointer"
                  >
                    <MessagesSquare className="w-4 h-4" aria-hidden="true" />
                    <span>Tanya</span>
                  </button>
                </div>
              </div>

              {/* Product Description & Highlights */}
              <section aria-labelledby="pdp-desc-title" className="space-y-2.5 pt-3.5 border-t border-[#ededed]">
                <h2 id="pdp-desc-title" className="text-sm font-bold text-[#111111]">
                  Informasi produk
                </h2>
                <p className="text-sm text-[#525252] leading-relaxed">{product.description}</p>
                <ul className="space-y-1.5 pt-0.5">
                  {product.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-[#111111]">
                      <Check className="w-3.5 h-3.5 text-[#2f4538] mt-1 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          {/* Seamless full-width metadata strip */}
          <dl className="border-t border-[#e5e5e5] bg-[#fafafa] px-4 sm:px-6 lg:px-7 py-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <dt className="text-[#6b6b6b]">Format</dt>
              <dd className="font-semibold text-[#111111] mt-0.5">{product.formatLabel}</dd>
            </div>
            <div>
              <dt className="text-[#6b6b6b]">Ukuran</dt>
              <dd className="font-semibold text-[#111111] mt-0.5 tabular-nums">{product.fileSize}</dd>
            </div>
            <div>
              <dt className="text-[#6b6b6b]">Kode SKU</dt>
              <dd className="font-semibold text-[#111111] mt-0.5 tabular-nums">{product.sku}</dd>
            </div>
            <div>
              <dt className="text-[#6b6b6b]">Lisensi</dt>
              <dd className="font-semibold text-[#111111] mt-0.5">{product.licenseLabel}</dd>
            </div>
          </dl>
        </article>

        {/* Related Products */}
        <section aria-labelledby="related-products-title" className="space-y-2.5 sm:space-y-3">
          <h2 id="related-products-title" className="text-base sm:text-lg font-bold text-[#111111]">
            Produk terkait
          </h2>
          <InfiniteProductGrid
            products={relatedProducts}
            resetKey={product.id}
            onNavigate={onNavigate}
          />
        </section>
      </main>

      {/* Sticky Mobile Buy Bar with safe-area padding */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white/95 backdrop-blur-md border-t border-[#e5e5e5]">
        <div className="h-16 px-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/chat?product=${product.id}`)}
            aria-label="Tanyakan produk ini"
            className="w-10 h-10 rounded-lg border border-[#d4d4d4] bg-white text-[#111111] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <MessagesSquare className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            className="flex-1 h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] cursor-pointer whitespace-nowrap"
          >
            {isOwned ? 'Beli lagi' : 'Beli sekarang'}
          </button>
          <button
            type="button"
            onClick={handleAddToCart}
            aria-label="Tambah ke keranjang"
            className={`px-3.5 h-10 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
              addedFeedback
                ? 'bg-[#2a5d42] text-white border-[#2a5d42]'
                : 'bg-[#f2f2f2] text-[#111111] border-[#d4d4d4]'
            }`}
          >
            {addedFeedback ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Tambah</span>
          </button>
        </div>
      </div>
    </>
  );
}
