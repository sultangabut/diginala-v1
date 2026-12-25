import { useMemo, useState } from 'react';
import { ArrowLeft, Tag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { computeVoucherDiscount, formatRupiah, getEffectivePrice } from '../utils/format';
import { ProductCover } from '../components/ProductCover';

interface CheckoutPageProps {
  directProductId?: number | null;
  onNavigate: (href: string) => void;
}

export function CheckoutPage({ directProductId = null, onNavigate }: CheckoutPageProps) {
  const {
    cart, vouchers, appliedVoucherCode, ownedProductIds, getProductById,
    clearVoucher, placeOrder, createInvoice, isAuthenticated, showToast,
  } = useStore();
  const [directVoucherCode, setDirectVoucherCode] = useState<string | null>(null);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeVoucherCode = directVoucherCode ?? (directProductId ? null : appliedVoucherCode);

  useSeo({
    title: 'Checkout',
    description: 'Selesaikan pesanan produk digital Anda dengan metode pembayaran QRIS, Virtual Account, atau E-Wallet di Diginala.',
    path: directProductId ? `/checkout?buy=${directProductId}` : '/checkout',
    noIndex: true,
  });

  const checkoutItems = useMemo(() => {
    if (directProductId) {
      const p = getProductById(directProductId);
      return p ? [{ productId: p.id, quantity: 1, product: p }] : [];
    }
    return cart
      .filter((ci) => ci.selected)
      .map((ci) => {
        const product = getProductById(ci.productId);
        return product ? { productId: ci.productId, quantity: ci.quantity, product } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, directProductId, getProductById]);

  const totals = useMemo(() => {
    let originalSubtotal = 0;
    let effectiveSubtotal = 0;
    for (const item of checkoutItems) {
      originalSubtotal += item.product.price * item.quantity;
      effectiveSubtotal += getEffectivePrice(item.product) * item.quantity;
    }
    const promoSavings = Math.max(0, originalSubtotal - effectiveSubtotal);
    const voucher = activeVoucherCode
      ? vouchers.find((v) => v.code === activeVoucherCode) ?? null
      : null;
    const voucherEligible = Boolean(voucher && effectiveSubtotal >= voucher.minSubtotal);
    const voucherDiscount =
      voucher && voucherEligible ? computeVoucherDiscount(voucher, effectiveSubtotal) : 0;
    return {
      originalSubtotal,
      effectiveSubtotal,
      promoSavings,
      voucher,
      voucherEligible,
      voucherDiscount,
    };
  }, [checkoutItems, activeVoucherCode, vouchers]);

  const estimatedTotal = Math.max(0, totals.effectiveSubtotal - totals.voucherDiscount);

  const handleVoucher = (e?: React.FormEvent, explicitCode?: string) => {
    e?.preventDefault();
    const raw = (explicitCode ?? voucherCode).trim().toUpperCase();
    if (!raw) {
      setVoucherError('Masukkan kode voucher terlebih dahulu.');
      return;
    }
    const matched = vouchers.find((v) => v.code === raw);
    if (!matched) {
      setVoucherError('Kode voucher tidak ditemukan atau sudah tidak berlaku.');
      return;
    }
    if (totals.effectiveSubtotal < matched.minSubtotal) {
      setVoucherError(
        `Minimal belanja ${formatRupiah(matched.minSubtotal)} untuk memakai ${matched.code}.`,
      );
      return;
    }
    setDirectVoucherCode(matched.code);
    setVoucherError(null);
    setOrderError(null);
    setVoucherCode('');
  };

  const handleClearVoucher = () => {
    setDirectVoucherCode(null);
    if (!directProductId) clearVoucher();
    setVoucherError(null);
  };

  const handlePlaceOrder = async () => {
    if (submitting) return;
    setSubmitting(true);
    setOrderError(null);
    try {
      const order = await placeOrder(
        checkoutItems.map(({ productId, quantity }) => ({ productId, quantity })),
        activeVoucherCode,
        !directProductId,
      );
      try {
        const settled = await createInvoice(order.orderNumber, order);
        if (settled.status === 'paid') {
          showToast(`Pesanan ${order.orderNumber} langsung lunas dan siap diunduh.`, 'success');
        } else {
          showToast(`Pesanan ${order.orderNumber} berhasil dibuat.`, 'success');
        }
      } catch {
        showToast('Pesanan berhasil dibuat, tetapi invoice belum tersedia. Coba lagi dari halaman pembayaran.', 'error');
      }
      onNavigate(`/payment/${encodeURIComponent(order.orderNumber)}`);
    } catch (error) {
      setOrderError(error instanceof Error ? error.message : 'Pesanan tidak dapat dibuat.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <main id="main-content" className="max-w-[640px] mx-auto px-4 sm:px-6 py-10 sm:py-14 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#111111]">Masuk untuk membuat pesanan</h1>
        <p className="text-sm text-[#525252]">Pesanan hanya dapat dibuat untuk akun yang sedang masuk.</p>
        <button
          type="button"
          onClick={() => onNavigate(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
          className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] cursor-pointer"
        >
          Masuk
        </button>
      </main>
    );
  }

  if (checkoutItems.length === 0) {
    return (
      <main id="main-content" className="max-w-[640px] mx-auto px-4 sm:px-6 py-10 sm:py-14 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#111111]">Pilih produk dulu</h1>
        <p className="text-sm text-[#525252]">
          {directProductId
            ? 'Produk yang ingin dibeli tidak ditemukan.'
            : 'Pilih produk di keranjang Anda terlebih dahulu untuk melanjutkan checkout.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate(directProductId ? '/products' : '/cart')}
          className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] cursor-pointer"
        >
          {directProductId ? 'Jelajahi produk' : 'Kembali ke Keranjang'}
        </button>
      </main>
    );
  }

  const backHref = directProductId
    ? `/${checkoutItems[0].product.categorySlug}/${checkoutItems[0].product.slug}`
    : '/cart';

  return (
    <>
      <main
        id="main-content"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-4 animate-page-enter"
      >
        <h1 className="sr-only">Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_360px] gap-3.5 sm:gap-4 lg:gap-5 items-start">
          <div className="space-y-3">
            {/* Selected Items */}
            <section className="bg-white border border-[#e5e5e5] rounded-lg p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-[#111111]">
                  Produk ({checkoutItems.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate(backHref)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#525252] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{directProductId ? 'Kembali ke produk' : 'Ubah keranjang'}</span>
                </button>
              </div>
              <div className="divide-y divide-[#ededed]">
                {checkoutItems.map(({ product, quantity }) => {
                  const unitPrice = getEffectivePrice(product);
                  return (
                    <div key={product.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-[#e5e5e5]">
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
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#111111] truncate">{product.name}</p>
                        <p className="text-xs text-[#6b6b6b]">
                          {product.formatLabel} · {quantity} × {formatRupiah(unitPrice)}
                          {ownedProductIds.has(product.id) && (
                            <span className="font-semibold text-[#2a5d42]"> · Sudah dimiliki</span>
                          )}
                        </p>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        {product.promotionPreview && (
                          <del className="block text-[11px] text-[#6b6b6b]">
                            {formatRupiah(product.price * quantity)}
                          </del>
                        )}
                        <strong className="text-sm font-bold text-[#111111]">
                          {formatRupiah(unitPrice * quantity)}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-white border border-[#e5e5e5] rounded-lg p-4 sm:p-5 space-y-2">
              <h2 className="text-sm font-bold text-[#111111]">Pembayaran</h2>
              <p className="text-sm text-[#525252]">
                Metode dan instruksi pembayaran akan mengikuti respons layanan pesanan.
              </p>
            </section>
          </div>

          {/* Pricing & Voucher */}
          <aside className="space-y-3 lg:sticky lg:top-20">
            <section className="bg-white border border-[#e5e5e5] rounded-lg p-4 space-y-2.5">
              <label htmlFor="checkout-voucher-code" className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#525252]" aria-hidden="true" />
                <span>Kode voucher</span>
              </label>
              <form onSubmit={(e) => handleVoucher(e)} className="flex gap-2">
                <input
                  id="checkout-voucher-code"
                  type="text"
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.toUpperCase());
                    if (voucherError) setVoucherError(null);
                  }}
                  placeholder="Masukkan kode"
                  className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-[#d4d4d4] text-xs sm:text-sm text-[#111111] uppercase placeholder:normal-case placeholder:text-[#6b6b6b] focus:border-[#171717] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!voucherCode.trim()}
                  className="h-10 px-4 rounded-lg bg-[#171717] text-white text-xs font-semibold hover:bg-[#262626] disabled:opacity-40 cursor-pointer shrink-0"
                >
                  Pakai
                </button>
              </form>
              {totals.voucher && (
                <div
                  className={`flex items-center justify-between gap-2 text-xs rounded-lg px-3 py-2 border ${
                    totals.voucherEligible
                      ? 'bg-[#eef5f1] border-[#cde0d5] text-[#2a5d42]'
                      : 'bg-[#faf7ef] border-[#e2d8be] text-[#8c6b1c]'
                  }`}
                >
                  <span className="font-semibold min-w-0">
                    {totals.voucherEligible
                      ? `${totals.voucher.code} aktif (−${formatRupiah(totals.voucherDiscount)})`
                      : `${totals.voucher.code} min. belanja ${formatRupiah(totals.voucher.minSubtotal)}`}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearVoucher}
                    aria-label="Hapus voucher"
                    className="w-7 h-7 -mr-1 flex items-center justify-center rounded hover:bg-black/5 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
              {voucherError && (
                <p role="alert" className="text-xs font-medium text-[#9a3b26]">
                  {voucherError}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-0.5">
                {vouchers.map((v) => {
                  const active = totals.voucher?.code === v.code;
                  return (
                    <button
                      key={v.code}
                      type="button"
                      onClick={() => (active ? handleClearVoucher() : handleVoucher(undefined, v.code))}
                      aria-pressed={active}
                      className={`text-[11px] font-medium px-2 py-1 rounded-md border transition-colors cursor-pointer tabular-nums ${
                        active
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

            <section className="bg-white border border-[#e5e5e5] rounded-lg p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#111111]">Ringkasan</h2>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#525252]">Subtotal</dt>
                  <dd className="font-medium text-[#111111] tabular-nums">
                    {formatRupiah(totals.originalSubtotal)}
                  </dd>
                </div>
                {totals.promoSavings > 0 && (
                  <div className="flex justify-between gap-4 text-[#8f4f22]">
                    <dt>Diskon promo</dt>
                    <dd className="font-medium tabular-nums">−{formatRupiah(totals.promoSavings)}</dd>
                  </div>
                )}
                {totals.voucherDiscount > 0 && (
                  <div className="flex justify-between gap-4 text-[#2a5d42]">
                    <dt>Voucher ({totals.voucher?.code})</dt>
                    <dd className="font-medium tabular-nums">−{formatRupiah(totals.voucherDiscount)}</dd>
                  </div>
                )}
              </dl>

              <div className="pt-3 border-t border-[#ededed] flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-[#111111]">Estimasi subtotal</span>
                <strong className="text-xl font-bold text-[#111111] tabular-nums">
                  {formatRupiah(estimatedTotal)}
                </strong>
              </div>

              <p className="text-xs text-[#6b6b6b]">Harga dan diskon final dihitung oleh layanan pesanan.</p>
              {orderError && <p role="alert" className="text-xs font-medium text-[#9a3b26]">{orderError}</p>}
              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={submitting}
                className="hidden lg:block w-full h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Membuat pesanan…' : 'Buat pesanan'}
              </button>
            </section>
          </aside>
        </div>
      </main>

      {/* Mobile & Tablet Sticky Checkout Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white/95 backdrop-blur-md border-t border-[#e5e5e5] shadow-[0_-6px_20px_-14px_rgba(0,0,0,0.18)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#525252] truncate">Total dihitung oleh API</p>
            <strong className="text-base font-bold text-[#111111] tabular-nums">
              {formatRupiah(estimatedTotal)}
            </strong>
          </div>
          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={submitting}
            className="h-10 px-6 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            {submitting ? 'Memproses…' : 'Buat pesanan'}
          </button>
        </div>
      </div>
    </>
  );
}
