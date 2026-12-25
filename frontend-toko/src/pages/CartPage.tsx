import { useMemo, useState } from 'react';
import { Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { formatRupiah, getEffectivePrice } from '../utils/format';
import { InfiniteProductGrid } from '../components/InfiniteProductGrid';
import { ProductCover } from '../components/ProductCover';

interface CartPageProps {
  onNavigate: (href: string) => void;
}

export function CartPage({ onNavigate }: CartPageProps) {
  const {
    products,
    vouchers,
    cart,
    cartTotals,
    ownedProductIds,
    getProductById,
    updateCartQuantity,
    toggleCartItemSelected,
    toggleSelectAllCart,
    removeCartItem,
    removeSelectedCartItems,
    applyVoucher,
    clearVoucher,
  } = useStore();

  const [voucherInput, setVoucherInput] = useState('');
  const [voucherError, setVoucherError] = useState<string | null>(null);

  useSeo({
    title: 'Keranjang Belanja',
    description: 'Tinjau produk digital pilihan Anda, gunakan kode voucher, dan lanjutkan ke checkout aman di Diginala.',
    path: '/cart',
    noIndex: true,
  });

  const hydratedItems = useMemo(
    () =>
      cart
        .map((item) => {
          const product = getProductById(item.productId);
          return product ? { ...item, product } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [cart, getProductById],
  );

  const selectedRowCount = hydratedItems.filter((item) => item.selected).length;
  const allSelected = hydratedItems.length > 0 && selectedRowCount === hydratedItems.length;
  const anySelected = selectedRowCount > 0;

  const recommendations = useMemo(
    () => products.filter((p) => !cart.some((c) => c.productId === p.id)),
    [cart, products],
  );

  const handleApplyVoucher = (e?: React.FormEvent, explicitCode?: string) => {
    e?.preventDefault();
    const res = applyVoucher(explicitCode ?? voucherInput);
    if (res.ok) {
      setVoucherError(null);
      setVoucherInput('');
    } else {
      setVoucherError(res.message);
    }
  };

  if (hydratedItems.length === 0) {
    return (
      <main
        id="main-content"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-5 sm:space-y-6 animate-page-enter"
      >
        <section className="bg-white border border-[#e5e5e5] rounded-lg py-10 sm:py-12 px-5 sm:px-6 text-center space-y-4">
          <svg
            viewBox="0 0 240 150"
            role="img"
            aria-label="Ilustrasi tas belanja kosong"
            className="w-44 h-auto mx-auto stroke-[#171717] fill-none"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M68 54h104l10 74H58z" className="fill-[#f2f2f2]" />
            <path d="M94 54V42a26 26 0 0 1 52 0v12" />
            <path d="M102 74h36v36h-36z" className="fill-white" />
            <path d="M110 85h20m-20 8h14" />
            <path d="m182 34 5-10m13 20 10-2M72 32l-7-8" opacity="0.55" />
          </svg>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#111111]">Keranjang kosong</h1>
            <p className="text-sm text-[#525252] max-w-sm mx-auto">
              Mulai jelajahi ebook, template, dan aset desain pilihan untuk proyek berikutnya.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/categories')}
            className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
          >
            Cari produk
          </button>
        </section>

        <section className="space-y-2.5 sm:space-y-3">
          <h2 className="text-lg font-bold text-[#111111]">Rekomendasi</h2>
          <InfiniteProductGrid
            products={recommendations}
            resetKey="empty-recs"
            onNavigate={onNavigate}
          />
        </section>
      </main>
    );
  }

  return (
    <>
      <main
        id="main-content"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-4 sm:space-y-5 animate-page-enter"
      >
        <h1 className="sr-only">Keranjang</h1>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_360px] gap-3.5 sm:gap-4 lg:gap-5 items-start">
          {/* Items column */}
          <div className="space-y-3">
            {/* Toolbar */}
            <div className="bg-white border border-[#e5e5e5] rounded-lg px-4 py-3 flex items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#111111] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => toggleSelectAllCart(e.target.checked)}
                  className="w-4 h-4 accent-[#171717] rounded cursor-pointer"
                />
                <span>Pilih semua ({hydratedItems.length})</span>
              </label>

              <button
                type="button"
                disabled={!anySelected}
                onClick={removeSelectedCartItems}
                aria-label="Hapus produk terpilih"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525252] hover:text-[#9a3b26] disabled:opacity-35 disabled:cursor-not-allowed transition-colors py-1 px-1.5 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{anySelected ? `Hapus (${selectedRowCount})` : 'Hapus'}</span>
              </button>
            </div>

            {/* Item rows */}
            <div className="space-y-3">
              {hydratedItems.map(({ product, quantity, selected }) => {
                const unitPrice = getEffectivePrice(product);
                const href = `/${product.categorySlug}/${product.slug}`;
                const isOwned = ownedProductIds.has(product.id);
                return (
                  <article
                    key={product.id}
                    className="bg-white border border-[#e5e5e5] rounded-lg p-3.5 sm:p-4 flex gap-3 sm:gap-4 items-start"
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      aria-label={`Pilih ${product.name}`}
                      onChange={() => toggleCartItemSelected(product.id)}
                      className="w-4 h-4 mt-1 accent-[#171717] cursor-pointer shrink-0"
                    />

                    <a
                      href={href}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(href);
                      }}
                      className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-lg overflow-hidden shrink-0 border border-[#e5e5e5]"
                    >
                      <ProductCover
                        theme={product.coverTheme}
                        layout={product.coverLayout}
                        kicker={product.coverKicker}
                        title={product.coverTitle}
                        subtitle={product.coverSubtitle}
                        code={product.coverCode}
                        imageUrl={product.coverUrl}
                        size="sm"
                        className="w-full h-full"
                      />
                    </a>

                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={href}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(href);
                          }}
                          className="text-sm font-semibold text-[#111111] hover:text-[#262626] leading-snug line-clamp-2"
                        >
                          {product.name}
                        </a>
                        <button
                          type="button"
                          onClick={() => removeCartItem(product.id)}
                          aria-label={`Hapus ${product.name}`}
                          className="w-8 h-8 -mt-1 -mr-1.5 flex items-center justify-center rounded-lg text-[#6b6b6b] hover:text-[#9a3b26] hover:bg-[#fbf4f2] shrink-0 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6b6b6b]">
                        <span>
                          {product.formatLabel} · {product.fileSize}
                        </span>
                        {isOwned && (
                          <span className="font-semibold text-[#2a5d42]">· Sudah dimiliki</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 flex-nowrap">
                        <div className="tabular-nums min-w-0">
                          {product.promotionPreview && (
                            <del className="block sm:inline text-[11px] text-[#6b6b6b] sm:mr-1.5">
                              {formatRupiah(product.price)}
                            </del>
                          )}
                          <strong className="text-sm sm:text-base font-bold text-[#111111] whitespace-nowrap">
                            {formatRupiah(unitPrice)}
                          </strong>
                        </div>

                        {/* Quantity stepper (comfortable mobile touch targets) */}
                        <div className="inline-flex items-center rounded-lg border border-[#e5e5e5] bg-[#fafafa] shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, -1)}
                            aria-label={`Kurangi jumlah lisensi ${product.name}`}
                            className="w-9 h-9 flex items-center justify-center text-[#111111] hover:bg-[#ebebeb] rounded-l-lg cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className="w-7 text-center text-xs font-semibold tabular-nums text-[#111111]"
                            title="Jumlah lisensi"
                          >
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, 1)}
                            aria-label={`Tambah jumlah lisensi ${product.name}`}
                            className="w-9 h-9 flex items-center justify-center text-[#111111] hover:bg-[#ebebeb] rounded-r-lg cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {quantity > 1 && (
                        <p className="text-[11px] text-[#6b6b6b] tabular-nums">
                          {quantity} lisensi · Subtotal {formatRupiah(unitPrice * quantity)}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Summary & Voucher Sidebar */}
          <aside className="space-y-3 lg:sticky lg:top-20">
            {/* Voucher Section */}
            <section className="bg-white border border-[#e5e5e5] rounded-lg p-4 space-y-2.5">
              <label htmlFor="cart-voucher-code" className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#525252]" aria-hidden="true" />
                <span>Kode voucher</span>
              </label>

              <form onSubmit={(e) => handleApplyVoucher(e)} className="flex gap-2">
                <input
                  id="cart-voucher-code"
                  type="text"
                  maxLength={64}
                  autoComplete="off"
                  value={voucherInput}
                  onChange={(e) => {
                    setVoucherInput(e.target.value.toUpperCase());
                    if (voucherError) setVoucherError(null);
                  }}
                  placeholder="Masukkan kode"
                  className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-[#d4d4d4] bg-white text-xs sm:text-sm text-[#111111] uppercase placeholder:normal-case placeholder:text-[#6b6b6b] focus:border-[#171717] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!voucherInput.trim()}
                  className="h-10 px-4 rounded-lg bg-[#171717] text-white text-xs font-semibold hover:bg-[#262626] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                >
                  Pakai
                </button>
              </form>

              {cartTotals.voucher && (
                <div
                  className={`flex items-center justify-between gap-2 text-xs rounded-lg px-3 py-2 border ${
                    cartTotals.voucherEligible
                      ? 'bg-[#eef5f1] border-[#cde0d5] text-[#2a5d42]'
                      : 'bg-[#faf7ef] border-[#e2d8be] text-[#8c6b1c]'
                  }`}
                >
                  <span className="font-semibold min-w-0">
                    {cartTotals.voucherEligible
                      ? `${cartTotals.voucher.code} aktif (−${formatRupiah(cartTotals.voucherDiscount)})`
                      : `${cartTotals.voucher.code} belum memenuhi min. ${formatRupiah(cartTotals.voucher.minSubtotal)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearVoucher();
                      setVoucherError(null);
                    }}
                    aria-label="Hapus voucher"
                    className="w-7 h-7 -mr-1 flex items-center justify-center rounded hover:bg-black/5 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {voucherError && (
                <p role="alert" className="text-xs font-medium text-[#9a3b26]">
                  {voucherError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-0.5">
                {vouchers.map((v) => {
                  const isActive = cartTotals.voucher?.code === v.code;
                  return (
                    <button
                      key={v.code}
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          clearVoucher();
                          setVoucherError(null);
                        } else {
                          handleApplyVoucher(undefined, v.code);
                        }
                      }}
                      title={v.description}
                      aria-pressed={isActive}
                      className={`text-[11px] font-medium px-2 py-1 rounded-md border transition-colors cursor-pointer tabular-nums ${
                        isActive
                          ? 'bg-[#eef5f1] border-[#cde0d5] text-[#2a5d42]'
                          : 'bg-[#fafafa] border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                      }`}
                    >
                      {v.code}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Desktop Summary Card (mathematically consistent: Subtotal - Promo - Voucher = Total) */}
            <section className="hidden lg:block bg-white border border-[#e5e5e5] rounded-lg p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#111111]">Ringkasan</h2>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#525252]">Subtotal ({cartTotals.selectedCount} lisensi)</dt>
                  <dd className="font-medium text-[#111111] tabular-nums">
                    {formatRupiah(cartTotals.originalSubtotal)}
                  </dd>
                </div>
                {cartTotals.promoSavings > 0 && (
                  <div className="flex justify-between gap-4 text-[#8f4f22]">
                    <dt>Diskon promo</dt>
                    <dd className="font-medium tabular-nums">−{formatRupiah(cartTotals.promoSavings)}</dd>
                  </div>
                )}
                {cartTotals.voucherDiscount > 0 && (
                  <div className="flex justify-between gap-4 text-[#2a5d42]">
                    <dt>Voucher ({cartTotals.voucher?.code})</dt>
                    <dd className="font-medium tabular-nums">−{formatRupiah(cartTotals.voucherDiscount)}</dd>
                  </div>
                )}
              </dl>

              <div className="pt-3 border-t border-[#ededed] flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-[#111111]">Total</span>
                <strong className="text-xl font-bold text-[#111111] tabular-nums">
                  {formatRupiah(cartTotals.total)}
                </strong>
              </div>

              <button
                type="button"
                disabled={cartTotals.selectedCount === 0}
                onClick={() => onNavigate('/checkout')}
                className="w-full h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Lanjut checkout
              </button>
            </section>
          </aside>
        </div>

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <section className="space-y-2.5 sm:space-y-3 pt-2">
            <h2 className="text-base sm:text-lg font-bold text-[#111111]">Rekomendasi</h2>
            <InfiniteProductGrid
              products={recommendations}
              resetKey="cart-recs"
              onNavigate={onNavigate}
            />
          </section>
        )}
      </main>

      {/* Mobile & Tablet Sticky Bottom Subtotal Bar */}
      <div className="lg:hidden fixed bottom-[calc(58px+env(safe-area-inset-bottom,0px))] md:bottom-0 left-0 right-0 z-30 md:pb-safe bg-white/95 backdrop-blur-md border-t border-[#e5e5e5] shadow-[0_-6px_20px_-14px_rgba(0,0,0,0.18)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#525252]">
              Total ({cartTotals.selectedCount} lisensi)
            </p>
            <div className="flex items-baseline gap-1.5 tabular-nums flex-wrap">
              <strong className="text-base font-bold text-[#111111]">
                {formatRupiah(cartTotals.total)}
              </strong>
              {cartTotals.promoSavings + cartTotals.voucherDiscount > 0 && (
                <span className="text-[11px] font-medium text-[#2a5d42]">
                  Hemat {formatRupiah(cartTotals.promoSavings + cartTotals.voucherDiscount)}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={cartTotals.selectedCount === 0}
            onClick={() => onNavigate('/checkout')}
            className="h-10 px-6 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            Beli
          </button>
        </div>
      </div>
    </>
  );
}
