import { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, MessagesSquare, Pin, Send, Trash2 } from 'lucide-react';
import { isSupportConversation, useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';
import { formatRelativeDate, formatRupiah, formatTime, getEffectivePrice } from '../utils/format';
import { ProductCover } from '../components/ProductCover';

interface ChatPageProps {
  initialProductId: number | null;
  mobileBackInterceptRef?: React.MutableRefObject<(() => boolean) | null>;
  onNavigate: (href: string) => void;
}

type ChatFilter = 'all' | 'unread' | 'read';

const CHAT_FILTER_TABS: ReadonlyArray<{ id: ChatFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'unread', label: 'Baru' },
  { id: 'read', label: 'Terbaca' },
];

function getExitDelayMs(): number {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 0;
  }
  return 220;
}

export function ChatPage({
  initialProductId,
  mobileBackInterceptRef,
  onNavigate,
}: ChatPageProps) {
  const {
    isAuthenticated,
    conversations,
    getProductById,
    sendChatMessage,
    markConversationRead,
    setActiveChatConversation,
    deleteConversation,
    clearAllConversations,
  } = useStore();
  const [selectedConvId, setSelectedConvId] = useState<string | null>(() => {
    if (initialProductId) {
      const existing = conversations.find((c) => c.productId === initialProductId);
      return existing ? existing.id : null;
    }
    return conversations[0]?.id ?? null;
  });
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(Boolean(initialProductId));
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [clearingAll, setClearingAll] = useState(false);
  const [dismissedProductId, setDismissedProductId] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const exitTimersRef = useRef<number[]>([]);
  const deletingSetRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timers = exitTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);

  useSeo({
    title: 'Chat Bantuan',
    description: 'Tanyakan ketersediaan lisensi, format file, atau status pesanan langsung ke tim Diginala.',
    path: '/chat',
    noIndex: true,
  });

  // Sync selection only when initialProductId actually changes (avoid snapping back on new messages)
  useEffect(() => {
    if (initialProductId) {
      const existing = conversations.find((c) => c.productId === initialProductId);
      setDismissedProductId(null);
      setFilter('all');
      setSelectedConvId(existing ? existing.id : null);
      setMobileShowThread(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProductId]);

  // Register mobile header Back interceptor so there is only one Back button on mobile
  useEffect(() => {
    if (!mobileBackInterceptRef) return;
    mobileBackInterceptRef.current = () => {
      if (mobileShowThread) {
        setMobileShowThread(false);
        return true;
      }
      return false;
    };
    return () => {
      mobileBackInterceptRef.current = null;
    };
  }, [mobileBackInterceptRef, mobileShowThread]);

  const filterCounts = useMemo(() => {
    let unread = 0;
    let read = 0;
    for (const conv of conversations) {
      if (conv.unreadCount > 0) unread += 1;
      else read += 1;
    }
    return { all: conversations.length, unread, read };
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    if (filter === 'unread') return conversations.filter((c) => c.unreadCount > 0);
    if (filter === 'read') return conversations.filter((c) => c.unreadCount === 0);
    return conversations;
  }, [conversations, filter]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) ?? null,
    [conversations, selectedConvId],
  );

  const latestRef = useRef({ conversations, filteredConversations, selectedConvId });
  latestRef.current = { conversations, filteredConversations, selectedConvId };

  const deletableCount = useMemo(
    () => conversations.filter((c) => !isSupportConversation(c)).length,
    [conversations],
  );

  const isActiveExiting =
    Boolean(activeConversation && !isSupportConversation(activeConversation)) &&
    (clearingAll || Boolean(activeConversation && deletingIds.includes(activeConversation.id)));

  // Mark active thread read and report active thread ID for incoming reply unread counts
  useEffect(() => {
    setActiveChatConversation(activeConversation?.id ?? null);
    if (activeConversation && activeConversation.unreadCount > 0) {
      markConversationRead(activeConversation.id);
    }
    return () => {
      setActiveChatConversation(null);
    };
  }, [activeConversation?.id, activeConversation?.unreadCount, markConversationRead, setActiveChatConversation]);

  // Avoid leaking product context when user switches to a general support thread
  const contextProduct = useMemo(() => {
    if (activeConversation) {
      return activeConversation.productId ? getProductById(activeConversation.productId) ?? null : null;
    }
    if (initialProductId && dismissedProductId !== initialProductId) {
      return getProductById(initialProductId) ?? null;
    }
    return null;
  }, [activeConversation, initialProductId, dismissedProductId, getProductById]);

  const supportConv = useMemo(
    () => conversations.find(isSupportConversation) ?? null,
    [conversations],
  );

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [activeConversation?.id, activeConversation?.messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const messageText = draft.trim();
    if (!messageText || sending) return;
    setSending(true);
    setDraft('');
    try {
      const convId = await sendChatMessage(
        activeConversation?.id ?? null,
        messageText,
        contextProduct?.id ?? null,
      );
      if (filter === 'unread') {
        setFilter('all');
      }
      setSelectedConvId(convId);
      setMobileShowThread(true);
    } catch {
      setDraft(messageText);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteConversation = (convId: string) => {
    if (clearingAll || deletingSetRef.current.has(convId)) return;
    const target = conversations.find((c) => c.id === convId);
    if (!target || isSupportConversation(target)) return;

    deletingSetRef.current.add(convId);
    setDeletingIds((prev) => (prev.includes(convId) ? prev : [...prev, convId]));

    const delay = getExitDelayMs();
    const finalize = () => {
      const {
        conversations: latestConvs,
        filteredConversations: latestFiltered,
        selectedConvId: latestSelected,
      } = latestRef.current;

      const currentTarget = latestConvs.find((c) => c.id === convId);
      if (currentTarget && initialProductId && currentTarget.productId === initialProductId) {
        setDismissedProductId(initialProductId);
      }

      if (latestSelected === convId) {
        const nextInFilter = latestFiltered.find(
          (c) => c.id !== convId && !deletingSetRef.current.has(c.id),
        );
        const nextAny = latestConvs.find(
          (c) => c.id !== convId && !deletingSetRef.current.has(c.id),
        );
        setSelectedConvId(nextInFilter?.id ?? nextAny?.id ?? supportConv?.id ?? null);
        setMobileShowThread(false);
      }

      const remainingDeletable = latestConvs.filter(
        (c) => c.id !== convId && !isSupportConversation(c),
      ).length;
      if (remainingDeletable === 0) {
        setConfirmClearAll(false);
      }

      deletingSetRef.current.delete(convId);
      setDeletingIds((prev) => prev.filter((id) => id !== convId));
      deleteConversation(convId);
    };

    if (delay === 0) {
      finalize();
    } else {
      const timerId = window.setTimeout(finalize, delay);
      exitTimersRef.current.push(timerId);
    }
  };

  const handleClearAllConversations = () => {
    if (clearingAll || deletableCount === 0) return;
    setConfirmClearAll(false);
    setClearingAll(true);

    const delay = getExitDelayMs();
    const finalize = () => {
      if (initialProductId) {
        setDismissedProductId(initialProductId);
      }
      deletingSetRef.current.clear();
      setDeletingIds([]);
      setClearingAll(false);
      setSelectedConvId(supportConv?.id ?? null);
      setMobileShowThread(false);
      clearAllConversations();
    };

    if (delay === 0) {
      finalize();
    } else {
      const timerId = window.setTimeout(finalize, delay);
      exitTimersRef.current.push(timerId);
    }
  };

  if (!isAuthenticated) {
    return (
      <main id="main-content" className="max-w-[440px] mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-page-enter">
        <section className="bg-white border border-[#e5e5e5] rounded-lg p-6 sm:p-7 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-[#f2f2f2] text-[#171717] mx-auto flex items-center justify-center">
            <MessagesSquare className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-[#111111]">Masuk untuk mulai chat</h1>
            <p className="text-sm text-[#525252] leading-relaxed">
              Masuk ke akun Anda untuk bertanya mengenai produk digital atau status pesanan langsung ke tim Diginala.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
              className="h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => onNavigate(`/register?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
              className="h-10 rounded-lg border border-[#d4d4d4] bg-white text-[#111111] text-sm font-semibold hover:bg-[#f2f2f2] transition-colors cursor-pointer"
            >
              Daftar
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 animate-page-enter"
    >
      <h1 className="sr-only">Chat</h1>

      <section className="grid grid-cols-1 md:grid-cols-[276px_1fr] lg:grid-cols-[320px_1fr] bg-white border border-[#e5e5e5] rounded-lg overflow-hidden min-h-[calc(100dvh-88px)] md:min-h-[500px] md:h-[calc(100dvh-148px)] md:max-h-[720px]">
        {/* Conversation list */}
        <nav
          aria-label="Percakapan"
          className={`border-r border-[#ededed] flex flex-col min-h-0 overflow-y-auto ${
            mobileShowThread ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="sticky top-0 z-10 bg-white border-b border-[#ededed] px-3.5 pt-3.5 pb-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 min-h-[26px]">
              <h2 className="text-sm font-bold text-[#111111] tabular-nums">
                Pesan ({conversations.length})
              </h2>
              {deletableCount > 0 &&
                (confirmClearAll ? (
                  <div
                    key="confirm-clear"
                    className="flex items-center gap-1 shrink-0 animate-soft-fade"
                  >
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="text-[11px] font-medium text-[#6b6b6b] hover:text-[#111111] px-2 py-0.5 rounded-md transition-colors active:scale-95 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllConversations}
                      disabled={clearingAll}
                      className="text-[11px] font-semibold text-[#9a3b26] bg-[#fbf4f2] hover:bg-[#f6e8e4] border border-[#e5c9c2] disabled:opacity-60 px-2.5 py-0.5 rounded-md transition-all active:scale-95 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                ) : (
                  <button
                    key="trigger-clear"
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    disabled={clearingAll}
                    className="text-[11px] font-medium text-[#737373] hover:text-[#111111] disabled:opacity-50 px-1 py-0.5 rounded transition-colors active:scale-95 cursor-pointer shrink-0 animate-soft-fade"
                  >
                    Bersihkan
                  </button>
                ))}
            </div>
            <div
              role="tablist"
              aria-label="Filter percakapan"
              className="grid grid-cols-3 gap-1.5"
            >
              {CHAT_FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                const count = filterCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-200 ease-out active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white shadow-xs'
                        : 'bg-[#f5f5f5] text-[#525252] hover:bg-[#ededed] hover:text-[#111111]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] tabular-nums transition-colors duration-200 ${
                        active
                          ? 'text-[#d4d4d4]'
                          : tab.id === 'unread' && count > 0
                            ? 'text-[#2f4538] font-bold'
                            : 'text-[#6b6b6b]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredConversations.length === 0 ? (
            <div
              key={`empty-${filter}`}
              className="flex-1 flex flex-col items-center justify-center text-center px-4 py-12 gap-1.5 text-[#6b6b6b] animate-soft-fade"
            >
              <MessagesSquare className="w-6 h-6" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#111111]">
                {filter === 'unread'
                  ? 'Belum ada pesan baru'
                  : filter === 'read'
                    ? 'Belum ada pesan terbaca'
                    : 'Belum ada percakapan'}
              </p>
              <p className="text-[11px]">
                {filter === 'unread'
                  ? 'Semua pesan Anda sudah terbaca.'
                  : filter === 'read'
                    ? 'Pesan yang sudah dibuka akan tampil di sini.'
                    : 'Mulai obrolan dengan tim Diginala.'}
              </p>
            </div>
          ) : (
            <div key={filter} className="animate-soft-fade">
              {filteredConversations.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1];
                const active = conv.id === activeConversation?.id && !(!selectedConvId && initialProductId);
                const hasUnread = conv.unreadCount > 0;
                const isSupport = isSupportConversation(conv);
                const isDeleting = !isSupport && (clearingAll || deletingIds.includes(conv.id));
                return (
                  <div
                    key={conv.id}
                    className={`grid transition-[grid-template-rows,opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isDeleting
                        ? 'grid-rows-[0fr] opacity-0 -translate-x-2 scale-[0.98] pointer-events-none'
                        : 'grid-rows-[1fr] opacity-100 translate-x-0 scale-100'
                    }`}
                  >
                    <div className="overflow-hidden border-b border-[#ededed]">
                      <div
                        className={`group relative flex items-stretch transition-colors duration-150 ${
                          isSupport
                            ? active
                              ? 'bg-[#eef2ef]/90'
                              : 'bg-[#f6f8f6] hover:bg-[#eef2ef]/65'
                            : active
                              ? 'bg-[#f2f2f2]'
                              : hasUnread
                                ? 'bg-[#f4f6f4] hover:bg-[#ebefec]'
                                : 'hover:bg-[#fafafa]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isDeleting || clearingAll) return;
                            setSelectedConvId(conv.id);
                            setMobileShowThread(true);
                            if (hasUnread) {
                              markConversationRead(conv.id);
                            }
                          }}
                          className="flex-1 min-w-0 px-3.5 py-3 text-left transition-transform duration-150 active:scale-[0.99] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-sm truncate flex items-center gap-1 min-w-0 ${
                                  hasUnread ? 'font-bold text-[#111111]' : 'font-semibold text-[#111111]'
                                }`}
                              >
                                <span className="truncate">{conv.title}</span>
                                {isSupport && (
                                  <Pin
                                    className="w-3 h-3 text-[#2f4538] shrink-0 rotate-45"
                                    strokeWidth={1.75}
                                    aria-label="Disematkan"
                                  />
                                )}
                              </p>
                              <span
                                className={`text-[11px] text-[#6b6b6b] shrink-0 tabular-nums transition-opacity duration-150 ${
                                  isSupport ? '' : 'md:group-hover:opacity-0 md:group-focus-within:opacity-0'
                                }`}
                              >
                                {formatRelativeDate(conv.updatedAt)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-1">
                              {lastMsg ? (
                                <p className="text-xs text-[#525252] line-clamp-1 flex-1 min-w-0">
                                  {lastMsg.text}
                                </p>
                              ) : (
                                <span />
                              )}
                              {hasUnread && (
                                <span
                                  className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#2f4538] text-white text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums"
                                  aria-label={`${conv.unreadCount} pesan belum dibaca`}
                                >
                                  {conv.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                        {!isSupport && (
                          <button
                            type="button"
                            onClick={() => handleDeleteConversation(conv.id)}
                            aria-label={`Hapus percakapan ${conv.title}`}
                            title="Hapus percakapan"
                            className="hidden md:flex items-center justify-center w-7 h-7 rounded-md absolute right-2 top-[7px] text-[#737373] hover:text-[#9a3b26] hover:bg-[#fbf4f2]/90 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-all duration-150 ease-out active:scale-90 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        {/* Active chat panel */}
        <div
          className={`flex flex-col min-h-0 ${
            mobileShowThread ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div
            className={`flex-1 flex flex-col min-h-0 transition-[opacity,transform] duration-200 ease-out ${
              isActiveExiting ? 'opacity-0 translate-y-1 pointer-events-none' : 'opacity-100 translate-y-0'
            }`}
          >
            {/* Thread header */}
            <div className="px-4 py-3 border-b border-[#ededed] bg-white flex items-center justify-between gap-3">
              <div
                key={`header-${activeConversation?.id ?? (contextProduct ? `p-${contextProduct.id}` : 'support')}`}
                className="flex items-center min-w-0 animate-soft-fade"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#111111] truncate">
                    {activeConversation?.title ??
                      (contextProduct ? `Tanya ${contextProduct.name}` : 'Bantuan Umum Diginala')}
                  </p>
                  <p className="text-xs text-[#6b6b6b] truncate">
                    {contextProduct
                      ? 'Pertanyaan produk digital'
                      : 'Kontak dukungan resmi Diginala'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {contextProduct && supportConv && supportConv.id !== activeConversation?.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedConvId(supportConv.id);
                      setMobileShowThread(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d4d4d4] bg-white text-xs font-semibold text-[#111111] hover:bg-[#f2f2f2] transition-all active:scale-95 shrink-0 cursor-pointer"
                  >
                    <Headphones className="w-3.5 h-3.5 text-[#2f4538]" aria-hidden="true" />
                    <span>Bantuan Umum</span>
                  </button>
                )}
                {activeConversation && !isSupportConversation(activeConversation) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(activeConversation.id)}
                    aria-label="Hapus percakapan"
                    title="Hapus percakapan"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#737373] hover:text-[#9a3b26] hover:bg-[#fbf4f2]/80 transition-all duration-150 active:scale-90 cursor-pointer"
                  >
                    <Trash2 className="w-[17px] h-[17px]" strokeWidth={1.6} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Attached product context */}
            {contextProduct && (
              <button
                type="button"
                onClick={() => onNavigate(`/${contextProduct.categorySlug}/${contextProduct.slug}`)}
                className="w-full px-4 py-3 bg-[#fafafa] border-b border-[#ededed] flex items-center gap-3 text-left hover:bg-[#f2f2f2] transition-colors animate-soft-fade cursor-pointer"
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#e5e5e5] shrink-0">
                  <ProductCover
                    theme={contextProduct.coverTheme}
                    layout={contextProduct.coverLayout}
                    kicker={contextProduct.coverKicker}
                    title={contextProduct.coverTitle}
                    subtitle={contextProduct.coverSubtitle}
                    code={contextProduct.coverCode}
                    imageUrl={contextProduct.coverUrl}
                    size="xs"
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-semibold text-[#111111] truncate">
                    {contextProduct.name}
                  </p>
                  <p className="text-xs text-[#262626] font-semibold tabular-nums">
                    {formatRupiah(getEffectivePrice(contextProduct))}
                  </p>
                </div>
              </button>
            )}

            {/* Messages */}
            <ol
              ref={listRef}
              key={`thread-${activeConversation?.id ?? (contextProduct ? `p-${contextProduct.id}` : 'empty')}`}
              className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#fafafa] animate-thread-in"
              aria-live="polite"
            >
              {activeConversation && activeConversation.messages.length > 0 ? (
                activeConversation.messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <li
                      key={msg.id}
                      className={`flex animate-msg-in ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#171717] text-white'
                            : 'bg-white border border-[#e5e5e5] text-[#111111]'
                        }`}
                      >
                        <p>{msg.text}</p>
                        <span
                          className={`block text-[11px] mt-1 tabular-nums ${
                            isUser ? 'text-[#d4d4d4] text-right' : 'text-[#6b6b6b]'
                          }`}
                        >
                          {formatTime(msg.timestamp)}
                        </span>
                      </div>
                    </li>
                  );
                })
              ) : (
                <li className="h-full flex flex-col items-center justify-center text-center py-12 text-[#6b6b6b] gap-2 animate-soft-fade">
                  <MessagesSquare className="w-7 h-7" aria-hidden="true" />
                  <p className="text-sm font-medium text-[#111111]">Mulai percakapan</p>
                  <p className="text-xs max-w-xs">
                    {contextProduct
                      ? `Tanyakan seputar ${contextProduct.name} di bawah ini.`
                      : 'Tulis pertanyaan Anda, tim Diginala siap membantu.'}
                  </p>
                </li>
              )}
            </ol>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="p-2.5 sm:p-3 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] sm:pb-3 border-t border-[#ededed] bg-white flex items-end gap-2"
          >
            <label htmlFor="store-chat-message" className="sr-only">
              Pesan
            </label>
            <textarea
              id="store-chat-message"
              name="message"
              rows={1}
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={sending}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder="Tulis pesan..."
              className="flex-1 min-w-0 min-h-[42px] max-h-28 px-3.5 py-2.5 rounded-lg border border-[#d4d4d4] bg-[#fafafa] text-sm text-[#111111] placeholder:text-[#6b6b6b] resize-none focus:bg-white focus:border-[#171717] focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="Kirim pesan"
              className="w-[42px] h-[42px] rounded-lg bg-[#171717] text-white flex items-center justify-center hover:bg-[#262626] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 active:scale-95 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
