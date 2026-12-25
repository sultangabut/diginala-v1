import { useMemo, useState } from 'react';
import { Bell, CheckCheck, PackageCheck, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { formatRelativeDate } from '../utils/format';
import { StickyBar } from '../components/StickyBar';

interface NotificationsPageProps {
  onNavigate: (href: string) => void;
}

type NotificationFilter = 'all' | 'pesanan' | 'promo' | 'sistem';

const FILTER_TABS: Array<{ id: NotificationFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pesanan', label: 'Pesanan' },
  { id: 'promo', label: 'Promo' },
  { id: 'sistem', label: 'Sistem' },
];

export function NotificationsPage({ onNavigate }: NotificationsPageProps) {
  const { notifications, unreadNotificationCount, markNotificationRead, markAllNotificationsRead } =
    useStore();
  const [filter, setFilter] = useState<NotificationFilter>('all');

  useSeo({
    title: 'Notifikasi',
    description: 'Informasi pesanan, promo voucher, dan pembaruan produk digital terbaru dari Diginala.',
    path: '/notifications',
    noIndex: true,
  });

  const counts = useMemo(() => {
    const map: Record<NotificationFilter, number> = {
      all: notifications.length,
      pesanan: 0,
      promo: 0,
      sistem: 0,
    };
    for (const item of notifications) {
      map[item.category] += 1;
    }
    return map;
  }, [notifications]);

  const filtered = useMemo(
    () => (filter === 'all' ? notifications : notifications.filter((item) => item.category === filter)),
    [notifications, filter],
  );

  const getIcon = (category: 'pesanan' | 'promo' | 'sistem') => {
    if (category === 'pesanan') return PackageCheck;
    if (category === 'promo') return Tag;
    return Bell;
  };

  return (
    <main
      id="main-content"
      className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 space-y-3 animate-page-enter"
    >
      <h1 className="sr-only">Notifikasi</h1>

      <StickyBar>
        {({ scrollBackIfStuck }) => (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Filter notifikasi">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setFilter(tab.id);
                      scrollBackIfStuck();
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'bg-white border border-[#e5e5e5] text-[#525252] hover:text-[#111111]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-[#d4d4d4]' : 'text-[#6b6b6b]'
                      }`}
                    >
                      {counts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            {unreadNotificationCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4d4d4] bg-white text-xs font-semibold text-[#111111] hover:bg-[#f2f2f2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#2f4538]" aria-hidden="true" />
                <span className="hidden sm:inline">Tandai dibaca</span>
                <span className="sm:hidden">Dibaca</span>
              </button>
            )}
          </div>
        )}
      </StickyBar>

      {filtered.length === 0 ? (
        <section className="bg-white border border-[#e5e5e5] rounded-lg px-6 py-14 text-center space-y-2.5">
          <div className="w-11 h-11 rounded-full bg-[#f2f2f2] text-[#6b6b6b] mx-auto flex items-center justify-center">
            <Bell className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#111111]">Belum ada notifikasi</p>
          <p className="text-xs text-[#6b6b6b]">
            Tidak ada pemberitahuan pada kategori ini saat ini.
          </p>
        </section>
      ) : (
        <div className="bg-white border border-[#e5e5e5] rounded-lg divide-y divide-[#ededed] overflow-hidden">
          {filtered.map((item) => {
            const Icon = getIcon(item.category);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  markNotificationRead(item.id);
                  onNavigate(item.href);
                }}
                className={`w-full text-left p-4 sm:p-5 flex items-start gap-3.5 transition-colors cursor-pointer ${
                  item.read ? 'bg-white hover:bg-[#fafafa]' : 'bg-[#f4f6f4] hover:bg-[#eaefeb]'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    item.read ? 'bg-[#f2f2f2] text-[#6b6b6b]' : 'bg-[#2f4538] text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {!item.read && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#2f4538] shrink-0"
                          aria-label="Belum dibaca"
                        />
                      )}
                      <p
                        className={`text-sm leading-snug ${
                          item.read ? 'font-medium text-[#111111]' : 'font-bold text-[#111111]'
                        }`}
                      >
                        {item.title}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#6b6b6b] shrink-0 tabular-nums">
                      {formatRelativeDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#525252] leading-relaxed">{item.body}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
}
