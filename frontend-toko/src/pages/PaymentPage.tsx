import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Copy, Download, RefreshCw, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { getOrderItemDownloadUrl } from '../lib/storeApi';
import { formatDateTime, formatRupiah } from '../utils/format';
import { ProductCover } from '../components/ProductCover';
import { QrisGraphic } from '../components/QrisGraphic';

interface PaymentPageProps {
  orderNumber: string;
  onNavigate: (href: string) => void;
}

const STATUS: Record<string, { label: string; Icon: typeof Clock; color: string }> = {
  pending: { label: 'Menunggu pembayaran', Icon: Clock, color: 'text-[#8c6b1c]' },
  paid: { label: 'Lunas', Icon: CheckCircle2, color: 'text-[#2a5d42]' },
  expired: { label: 'Kedaluwarsa', Icon: XCircle, color: 'text-[#6b6b6b]' },
  cancelled: { label: 'Dibatalkan', Icon: XCircle, color: 'text-[#9a3b26]' },
};

export function PaymentPage({ orderNumber, onNavigate }: PaymentPageProps) {
  const {
    orders, refreshOrders, ordersLoading, ordersLoaded, invoiceError,
    invoiceLoading, createInvoice,
  } = useStore();
  const [copyMessage, setCopyMessage] = useState('');
  const order = orders.find((item) => item.orderNumber === orderNumber);

  useSeo({
    title: `Pesanan ${orderNumber}`,
    description: 'Lihat status dan detail pesanan Diginala.',
    path: `/payment/${orderNumber}`,
    noIndex: true,
  });

  useEffect(() => {
    if (!order || order.status !== 'pending') return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshOrders().catch(() => undefined);
      }
    }, 5000);
    return () => {
      window.clearInterval(interval);
    };
  }, [order?.orderNumber, order?.status, refreshOrders]);

  const safeQrImageUrl =
    order?.qrisImageUrl && /^(https?:\/\/|data:image\/|\/(?!\/))/i.test(order.qrisImageUrl)
      ? order.qrisImageUrl
      : null;

  if (!order) {
    if (!ordersLoaded || ordersLoading) {
      return (
        <main id="main-content" className="max-w-[640px] mx-auto px-4 sm:px-6 py-10 text-center space-y-3">
          <p role="status" className="text-sm text-[#525252]">Memuat detail pesanan…</p>
        </main>
      );
    }
    return (
      <main id="main-content" className="max-w-[640px] mx-auto px-4 sm:px-6 py-10 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#111111]">Detail pesanan tidak tersedia</h1>
        <p className="text-sm text-[#525252]">Masuk dan muat ulang daftar pesanan untuk melihat detailnya.</p>
        <button type="button" onClick={() => void refreshOrders().catch(() => undefined)} disabled={ordersLoading} className="px-5 py-2.5 rounded-lg border border-[#d4d4d4] text-sm font-semibold disabled:opacity-50">
          {ordersLoading ? 'Memuat…' : 'Muat ulang pesanan'}
        </button>
        <button type="button" onClick={() => onNavigate('/orders')} className="ml-2 px-5 py-2.5 rounded-lg bg-[#171717] text-white text-sm font-semibold">
          Lihat pesanan
        </button>
      </main>
    );
  }

  const status = STATUS[order.status] ?? STATUS.pending;
  const StatusIcon = status.Icon;

  const copyQr = async () => {
    if (!order.qrisString || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(order.qrisString);
      setCopyMessage('Kode QRIS disalin.');
    } catch {
      setCopyMessage('Kode QRIS tidak dapat disalin.');
    }
  };

  return (
    <main id="main-content" className="max-w-[800px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4">
      <article className="bg-white border border-[#e5e5e5] rounded-lg overflow-hidden">
        <header className="p-4 sm:p-6 border-b border-[#e5e5e5] flex items-start justify-between gap-4">
          <div>
            <h1 className="text-base font-bold text-[#111111]">{order.orderNumber}</h1>
            <p className="mt-1 text-xs text-[#6b6b6b]">{formatDateTime(order.createdAt)}</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${status.color}`}>
            <StatusIcon className="w-4 h-4" aria-hidden="true" />
            {status.label}
          </span>
        </header>

        <section className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-[#525252]">Total pesanan</span>
            <strong className="text-lg text-[#111111] tabular-nums">
              {formatRupiah(order.paymentTotalAmount ?? order.total)}
            </strong>
          </div>
          <p className="text-sm text-[#525252]">
            Pembayaran melalui {order.paymentMethodName}. Status pembayaran ditampilkan dari layanan pesanan.
          </p>

          {order.status === 'pending' && (order.qrisString || safeQrImageUrl) ? (
            <div className="flex flex-col items-center gap-3 rounded-lg bg-[#fafafa] border border-[#e5e5e5] p-5">
              {safeQrImageUrl ? (
                <img src={safeQrImageUrl} alt="QR pembayaran pesanan" decoding="async" className="w-52 h-52 object-contain" />
              ) : (
                <QrisGraphic value={order.qrisString} size={204} />
              )}
              {order.qrisString && (
                <button type="button" onClick={() => void copyQr()} className="inline-flex items-center gap-2 text-xs font-semibold text-[#525252]">
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Salin kode QRIS
                </button>
              )}
              {copyMessage && <p role="status" className="text-xs text-[#525252]">{copyMessage}</p>}
            </div>
          ) : order.status === 'pending' && !order.invoiceId ? (
            <div className="rounded-lg bg-[#faf7ef] border border-[#e2d8be] p-4 text-sm text-[#6b5418]">
              <p>Invoice pembayaran belum tersedia untuk pesanan ini.</p>
              {invoiceError?.orderNumber === order.orderNumber && (
                <p role="alert" className="mt-2 text-sm text-[#9a3b26]">{invoiceError.message}</p>
              )}
              <button
                type="button"
                disabled={invoiceLoading}
                onClick={() => void createInvoice(order.orderNumber, order).catch(() => undefined)}
                className="mt-3 px-4 py-2 rounded-lg bg-[#171717] text-white text-xs font-semibold disabled:opacity-50"
              >
                {invoiceLoading ? 'Membuat invoice…' : invoiceError?.orderNumber === order.orderNumber ? 'Coba buat invoice lagi' : 'Buat invoice pembayaran'}
              </button>
            </div>
          ) : order.status === 'pending' ? (
            <p className="text-xs text-[#6b6b6b]">
              Kode invoice: {order.invoiceId}
              {order.paymentUniqueCode !== null && order.paymentUniqueCode !== undefined &&
                ` · Kode unik ${formatRupiah(order.paymentUniqueCode)}`}
              {order.expiresAt && ` · Berlaku hingga ${formatDateTime(order.expiresAt)}`}
            </p>
          ) : null}
        </section>

        <section className="border-t border-[#e5e5e5] p-4 sm:p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#111111]">Produk pesanan</h2>
          {order.items.map((item) => (
            <div key={item.productId} className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#e5e5e5] shrink-0">
                <ProductCover
                  theme={item.coverTheme}
                  layout={item.coverLayout}
                  kicker={item.coverKicker}
                  title={item.coverTitle}
                  subtitle={item.coverSubtitle}
                  code={item.coverCode}
                  imageUrl={item.coverUrl}
                  size="sm"
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111111] truncate">{item.productName}</p>
                <p className="text-xs text-[#6b6b6b]">Qty {item.quantity}</p>
              </div>
              <p className="text-sm font-semibold text-[#111111] tabular-nums">{formatRupiah(item.lineTotal)}</p>
              {order.status === 'paid' && item.hasDownload && (
                <a
                  href={getOrderItemDownloadUrl(order.orderNumber, item.productId)}
                  download={item.fileName ?? undefined}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171717] text-white text-xs font-semibold hover:bg-[#262626] transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh</span>
                </a>
              )}
            </div>
          ))}
        </section>

        <footer className="border-t border-[#e5e5e5] p-4 sm:p-6 flex justify-between gap-3">
          <button type="button" onClick={() => void refreshOrders().catch(() => undefined)} disabled={ordersLoading} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#d4d4d4] text-sm font-semibold disabled:opacity-50">
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            {ordersLoading ? 'Memuat…' : 'Perbarui status'}
          </button>
          <button type="button" onClick={() => onNavigate('/orders')} className="px-4 py-2 rounded-lg bg-[#171717] text-white text-sm font-semibold">
            Semua pesanan
          </button>
        </footer>
      </article>
    </main>
  );
}
