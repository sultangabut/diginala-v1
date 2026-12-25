import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Download, PackageOpen, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { getOrderItemDownloadUrl } from '../lib/storeApi';
import type { OrderStatus } from '../types/store';
import { formatDateTime, formatRupiah } from '../utils/format';
import { ProductCover } from '../components/ProductCover';
import { StickyBar } from '../components/StickyBar';

interface OrdersPageProps {
  onNavigate: (href: string) => void;
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  paid: { label: 'Lunas', colorClass: 'text-[#2a5d42]', Icon: CheckCircle2 },
  pending: { label: 'Menunggu bayar', colorClass: 'text-[#8c6b1c]', Icon: Clock },
  cancelled: { label: 'Dibatalkan', colorClass: 'text-[#9a3b26]', Icon: XCircle },
  expired: { label: 'Kedaluwarsa', colorClass: 'text-[#6b6b6b]', Icon: XCircle },
};

const TABS: Array<{ key: 'all' | OrderStatus; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'pending', label: 'Menunggu bayar' },
  { key: 'paid', label: 'Lunas' },
  { key: 'expired', label: 'Kedaluwarsa' },
  { key: 'cancelled', label: 'Dibatalkan' },
];

export function OrdersPage({ onNavigate }: OrdersPageProps) {
  const { orders, ordersLoading, ordersError, refreshOrders, isAuthenticated } = useStore();
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');

  useSeo({
    title: 'Pesanan Saya',
    description: 'Pantau status pesanan dan unduh produk digital yang sudah Anda beli di Diginala.',
    path: '/orders',
    noIndex: true,
  });

  const counts = useMemo(() => {
    const map: Record<'all' | OrderStatus, number> = {
      all: orders.length,
      pending: 0,
      paid: 0,
      expired: 0,
      cancelled: 0,
    };
    for (const o of orders) map[o.status] += 1;
    return map;
  }, [orders]);

  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  return (
    <main
      id="main-content"
      className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-3 sm:space-y-4 animate-page-enter"
    >
      <h1 className="sr-only">Pesanan</h1>

      {!isAuthenticated && (
        <section className="bg-white border border-[#e5e5e5] rounded-lg p-5 text-center space-y-3">
          <h2 className="text-base font-semibold text-[#111111]">Masuk untuk melihat pesanan</h2>
          <p className="text-sm text-[#525252]">Riwayat pesanan akun Anda tersedia setelah masuk.</p>
          <button type="button" onClick={() => onNavigate('/login?next=%2Forders')} className="px-4 py-2 rounded-lg bg-[#171717] text-white text-xs font-semibold">
            Masuk
          </button>
        </section>
      )}
      {ordersError && (
        <section role="alert" className="bg-white border border-[#e5e5e5] rounded-lg p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-[#9a3b26]">{ordersError}</p>
          <button type="button" onClick={() => void refreshOrders().catch(() => undefined)} className="text-xs font-semibold underline">
            Coba lagi
          </button>
        </section>
      )}

      {/* Filter tabs */}
      <StickyBar>
        {({ scrollBackIfStuck }) => (
          <div role="tablist" aria-label="Filter status pesanan" className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {TABS.map((tab) => {
              const active = filter === tab.key;
              const count = counts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setFilter(tab.key);
                    scrollBackIfStuck();
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111] hover:border-[#a3a3a3]'
                  }`}
                >
                  {tab.label}
                  {count > 0 && (
                    <span className={`ml-1.5 text-[11px] ${active ? 'text-[#d4d4d4]' : 'text-[#6b6b6b]'}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </StickyBar>

      {/* Order list */}
      {!isAuthenticated ? null : ordersLoading && filtered.length === 0 ? (
        <p role="status" className="bg-white border border-[#e5e5e5] rounded-lg py-12 text-center text-sm text-[#525252]">
          Memuat pesanan…
        </p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#e5e5e5] rounded-lg py-14 px-6 text-center space-y-3">
          <PackageOpen className="w-8 h-8 text-[#6b6b6b] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#111111]">Belum ada pesanan</h2>
          <p className="text-sm text-[#525252]">
            {filter === 'all'
              ? 'Produk digital yang Anda beli akan muncul di halaman ini.'
              : 'Tidak ada pesanan dengan status ini.'}
          </p>
          <button
            type="button"
            onClick={() => (filter === 'all' ? onNavigate('/categories') : setFilter('all'))}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#171717] text-white text-xs font-semibold hover:bg-[#262626] cursor-pointer"
          >
            {filter === 'all' ? 'Jelajahi produk' : 'Tampilkan semua'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const meta = STATUS_META[order.status];
            const StatusIcon = meta.Icon;
            const orderHref = `/payment/${encodeURIComponent(order.orderNumber)}`;
            return (
              <article
                key={order.orderNumber}
                className="bg-white border border-[#e5e5e5] rounded-lg p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex items-start sm:items-center justify-between gap-2 border-b border-[#ededed] pb-3">
                  <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2 tabular-nums">
                    <a
                      href={orderHref}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(orderHref);
                      }}
                      className="text-xs font-bold text-[#111111] hover:underline truncate"
                    >
                      {order.orderNumber}
                    </a>
                    <span aria-hidden="true" className="hidden sm:inline text-xs text-[#6b6b6b]">·</span>
                    <span className="text-xs text-[#6b6b6b] whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${meta.colorClass}`}>
                    <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{meta.label}</span>
                  </span>
                </div>

                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex items-center gap-3.5">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 border border-[#e5e5e5]">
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
                      <div className="flex-1 min-w-0">
                        <a
                          href={`/${item.categorySlug}/${item.productSlug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(`/${item.categorySlug}/${item.productSlug}`);
                          }}
                          className="text-sm font-semibold text-[#111111] hover:underline line-clamp-1"
                        >
                          {item.productName}
                        </a>
                        <p className="text-xs text-[#6b6b6b]">
                          {item.formatLabel} · {item.fileSize} · Qty {item.quantity}
                        </p>
                      </div>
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
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#ededed]">
                  <div>
                    <span className="text-xs text-[#6b6b6b]">{order.paymentMethodName}</span>
                    <p className="text-base font-bold text-[#111111] tabular-nums">
                      {formatRupiah(order.total)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(orderHref)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      order.status === 'pending'
                        ? 'bg-[#171717] text-white hover:bg-[#262626]'
                        : 'border border-[#d4d4d4] bg-white text-[#111111] hover:bg-[#f2f2f2]'
                    }`}
                  >
                    <span>{order.status === 'pending' ? 'Bayar' : 'Detail'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
