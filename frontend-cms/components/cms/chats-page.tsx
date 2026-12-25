
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CheckCheck,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { Avatar, Badge, Button, Card, Input, Modal } from "@/components/ui";
import {
  deleteCmsChat,
  getCmsChats,
  patchCmsChat,
  sendCmsChatReply,
  type CmsConversation,
} from "@/lib/cms-api";

type Conversation = CmsConversation;

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ChatsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [query, setQuery] = useState("");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [selectedConversationIds, setSelectedConversationIds] = useState<string[]>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const loadConversations = useCallback(async (signal?: AbortSignal) => {
    try {
      const list = await getCmsChats(signal);
      setConversations(list);
    } catch {
      // handled cleanly by empty list if unavailable
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadConversations(controller.signal);
    return () => controller.abort();
  }, [loadConversations]);

  const active = conversations.find((conversation) => conversation.id === activeId);
  const normalizedQuery = query.trim().toLowerCase();
  const visibleConversations = conversations.filter((conversation) => {
    const matchesReadState =
      readFilter === "all" ||
      (readFilter === "unread" ? conversation.unread : !conversation.unread);
    const matchesQuery =
      !normalizedQuery ||
      [
        conversation.name,
        conversation.email,
        conversation.context,
        ...conversation.messages.map((message) => message.text),
      ].join(" ").toLowerCase().includes(normalizedQuery);
    return matchesReadState && matchesQuery;
  });
  const unreadCount = conversations.filter((conversation) => conversation.unread).length;

  function openConversation(conversation: Conversation) {
    setActiveId(conversation.id);
    setSelectedConversationIds([]);
    if (conversation.unread) {
      setConversations((current) =>
        current.map((item) =>
          item.id === conversation.id ? { ...item, unread: false } : item,
        ),
      );
      void patchCmsChat(conversation.id, { unread: false }).catch(() => undefined);
    }
  }

  function toggleAllVisibleConversations(checked: boolean) {
    setSelectedConversationIds((current) =>
      checked
        ? [...new Set([...current, ...visibleConversations.map((conversation) => conversation.id)])]
        : current.filter((id) => !visibleConversations.some((conversation) => conversation.id === id)),
    );
  }

  async function deleteSelectedConversations() {
    const ids = [...selectedConversationIds];
    await Promise.allSettled(ids.map((id) => deleteCmsChat(id)));
    setConversations((current) =>
      current.filter((conversation) => !ids.includes(conversation.id)),
    );
    if (activeId && ids.includes(activeId)) setActiveId(null);
    setSelectedConversationIds([]);
    setBulkDeleteOpen(false);
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || active.status !== "OPEN" || !reply.trim()) return;
    const text = reply.trim();
    setReply("");
    const saved = await sendCmsChatReply(active.id, text);
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === active.id
          ? { ...conversation, messages: [...conversation.messages, saved] }
          : conversation,
      ),
    );
  }

  function reset() {
    setSelectedConversationIds([]);
    setReadFilter("all");
    setQuery("");
    void loadConversations();
  }

  return (
    <Card className="overflow-hidden rounded-lg">
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-hover">
            <MessageCircle size={18} aria-hidden="true" />
          </span>
          <p className="text-xs font-medium text-slate-600">
            {unreadCount > 0 ? `${unreadCount} Baru` : "Kosong"}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Muat ulang chat" onClick={reset} className="size-[34px]">
          <RefreshCw size={16} aria-hidden="true" />
        </Button>
      </header>

      <div className="grid h-[calc(100dvh-10rem)] min-h-[480px] xl:h-[680px] xl:min-h-[680px] xl:grid-cols-[280px_minmax(380px,1fr)_260px]">
        <nav
          aria-label="Daftar percakapan"
          className={`min-h-0 min-w-0 border-r border-slate-100 ${activeId ? "hidden md:block" : "block"}`}
        >
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <label className="relative block">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setSelectedConversationIds([]);
                }}
                placeholder="Cari"
                aria-label="Cari percakapan"
                className="pl-9"
              />
            </label>

            <div role="tablist" aria-label="Status baca percakapan" className="mt-2 grid h-8 w-full grid-cols-3 border-b border-slate-200">
              {([
                ["all", "Semua"],
                ["unread", "Baru"],
                ["read", "Terbaca"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={readFilter === value}
                  onClick={() => {
                    setReadFilter(value);
                    setSelectedConversationIds([]);
                  }}
                  className={`relative h-full text-xs font-normal transition ${
                    readFilter === value
                      ? "text-brand-hover"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {label}
                  {readFilter === value && (
                    <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-brand" />
                  )}
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center justify-between">
              {visibleConversations.length > 0 ? (
                <label className="inline-flex h-[34px] items-center gap-2 px-1 text-xs text-slate-500">
                  <input
                    type="checkbox"
                    checked={visibleConversations.every((conversation) => selectedConversationIds.includes(conversation.id))}
                    onChange={(event) => toggleAllVisibleConversations(event.currentTarget.checked)}
                    aria-label="Pilih semua percakapan yang terlihat"
                    className="size-4 rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  Pilih
                </label>
              ) : <span />}
              <Button
                variant="danger-ghost"
                size="icon"
                disabled={selectedConversationIds.length === 0}
                onClick={() => setBulkDeleteOpen(true)}
                aria-label={`Hapus ${selectedConversationIds.length} percakapan terpilih`}
                className="size-[34px]"
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="max-h-[610px] overflow-y-auto">
            {visibleConversations.length === 0 ? (
              <p className="px-4 py-12 text-center text-xs text-slate-500 sm:px-5">Kosong</p>
            ) : visibleConversations.map((conversation) => {
              const lastMessage = conversation.messages.at(-1);
              return (
                <article
                  key={conversation.id}
                  className={`grid grid-cols-[18px_minmax(0,1fr)] gap-2 border-b border-slate-100 px-4 transition sm:px-5 ${
                    conversation.id === activeId ? "bg-brand-soft" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start pt-4">
                    <input
                      type="checkbox"
                      checked={selectedConversationIds.includes(conversation.id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setSelectedConversationIds((current) =>
                          checked
                            ? [...current, conversation.id]
                            : current.filter((id) => id !== conversation.id),
                        );
                      }}
                      aria-label={`Pilih percakapan ${conversation.name}`}
                      className="size-4 rounded border-slate-300 text-brand focus:ring-brand"
                    />
                  </div>
                  <button
                    type="button"
                    aria-current={conversation.id === activeId}
                    onClick={() => openConversation(conversation)}
                    className="min-w-0 py-3 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {conversation.unread && <span className="size-1.5 shrink-0 rounded-full bg-brand" />}
                      <strong className={`truncate text-xs ${conversation.unread ? "text-slate-950" : "text-slate-700"}`}>
                        {conversation.name}
                      </strong>
                      <span className="ml-auto shrink-0 text-[11px] text-slate-400">{lastMessage?.time}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">{conversation.context}</p>
                    <p className="mt-1 truncate text-xs text-slate-400">{lastMessage?.text}</p>
                  </button>
                </article>
              );
            })}
          </div>
        </nav>

        <section
          aria-label="Detail percakapan"
          className={`min-h-0 min-w-0 flex-col ${activeId ? "flex" : "hidden md:flex"}`}
        >
          {active ? (
            <>
              <header className="flex h-14 items-center justify-between gap-3 border-b border-slate-100 px-4">
                <div className="flex min-w-0 items-center gap-3">
                  <Button variant="ghost" size="icon" aria-label="Kembali" onClick={() => setActiveId(null)} className="size-[34px] md:hidden">
                    <ArrowLeft size={16} aria-hidden="true" />
                  </Button>
                  <Avatar initials={getInitials(active.name)} size="sm" />
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-slate-950">{active.name}</h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <span
                        className={`size-1.5 rounded-full ${
                          active.status === "OPEN" ? "bg-[#171717]" : "bg-slate-400"
                        }`}
                      />
                      {active.status === "OPEN" ? "Terbuka" : "Tertutup"}
                    </p>
                  </div>
                </div>
              </header>

              <ol className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-4 sm:p-5">
                <li className="text-center">
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-slate-400 shadow-sm">
                    Hari ini
                  </span>
                </li>
                {active.messages.map((message, index) => (
                  <li
                    key={`${active.id}-${index}`}
                    className={`flex ${message.sender === "admin" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-lg px-3.5 py-2.5 ${
                        message.sender === "admin"
                          ? "bg-brand text-white"
                          : "border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-xs leading-5">{message.text}</p>
                      <p className="mt-1 flex items-center justify-end gap-1 text-[11px] opacity-65">
                        {message.time}
                        {message.sender === "admin" && <CheckCheck size={11} aria-hidden="true" />}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <form onSubmit={submitReply} className="border-t border-slate-100 p-3 sm:p-4">
                <div className="flex items-end gap-2">
                  <label className="sr-only" htmlFor="chat-reply">Balas</label>
                  <Input
                    id="chat-reply"
                    value={reply}
                    onChange={(event) => setReply(event.currentTarget.value)}
                    placeholder={active.status === "OPEN" ? "Tulis" : "Tertutup"}
                    disabled={active.status !== "OPEN"}
                  />
                  <Button type="submit" size="icon" aria-label="Kirim balasan" disabled={active.status !== "OPEN" || !reply.trim()} className="size-[34px]">
                    <Send size={16} aria-hidden="true" />
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center">
              <div className="grid justify-items-center">
                <span className="grid size-16 place-items-center rounded-full bg-slate-50 text-slate-300">
                  <MessageCircle size={28} aria-hidden="true" />
                </span>
                <p className="mt-4 text-sm font-medium text-slate-700">Pilih</p>
              </div>
            </div>
          )}
        </section>

        <aside className="hidden border-l border-slate-100 xl:block">
          {active ? (
            <div className="p-5">
              <div className="flex items-start justify-between">
                <p className="text-xs font-semibold text-slate-900">Pelanggan</p>
                <Button variant="ghost" size="icon" aria-label="Tutup detail" onClick={() => setActiveId(null)} className="size-8">
                  <X size={15} aria-hidden="true" />
                </Button>
              </div>
              <div className="mt-5 grid justify-items-center text-center">
                <Avatar initials={getInitials(active.name)} size="lg" className="size-16 text-base" />
                <p className="mt-3 text-sm font-semibold text-slate-950">{active.name}</p>
                <p className="mt-1 text-xs text-slate-500">{active.email}</p>
                <Badge variant={active.status === "OPEN" ? "success" : "neutral"} className="mt-3">
                  {active.status === "OPEN" ? "Terbuka" : "Tertutup"}
                </Badge>
              </div>
              <dl className="mt-6 divide-y divide-slate-100 text-xs">
                <div className="py-3">
                  <dt className="text-slate-400">Konten</dt>
                  <dd className="mt-1 font-medium leading-5 text-slate-700">{active.context}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-slate-400">Pesan</dt>
                  <dd className="font-medium text-slate-700">{active.messages.length}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-slate-400">Baca</dt>
                  <dd className="font-medium text-slate-700">{active.unread ? "Baru" : "Terbaca"}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="grid h-full place-items-center px-5 text-center">
              <div>
                <UserRound size={24} className="mx-auto text-slate-300" aria-hidden="true" />
                <p className="mt-3 text-xs text-slate-400">Pelanggan</p>
              </div>
            </div>
          )}
        </aside>
      </div>

      <Modal
        open={bulkDeleteOpen}
        title="Hapus"
        onClose={() => setBulkDeleteOpen(false)}
      >
        <p className="text-sm leading-6 text-slate-600">
          Percakapan yang dipilih akan dihapus dari daftar ini.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setBulkDeleteOpen(false)}>Batal</Button>
          <Button variant="danger" onClick={deleteSelectedConversations} disabled={selectedConversationIds.length === 0}>
            Hapus
          </Button>
        </div>
      </Modal>
    </Card>
  );
}
