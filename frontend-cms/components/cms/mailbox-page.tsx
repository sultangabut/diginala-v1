
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Inbox,
  Mail,
  MailOpen,
  Plus,
  Reply,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
} from "@/components/ui";
import {
  deleteCmsMail,
  getCmsMailbox,
  patchCmsMail,
  sendCmsMail,
  type CmsMailMessage,
} from "@/lib/cms-api";

type MailMessage = CmsMailMessage;

type ComposeState = {
  to: string;
  subject: string;
  text: string;
  title: string;
};

const emptyCompose: ComposeState = {
  to: "",
  subject: "",
  text: "",
  title: "Tulis",
};

export function MailboxPage() {
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [accountEmail, setAccountEmail] = useState("admin@diginala.com");
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [folder, setFolder] = useState<MailMessage["folder"]>("INBOX");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [compose, setCompose] = useState<ComposeState | null>(null);
  const [sentNotice, setSentNotice] = useState(false);
  const [query, setQuery] = useState("");
  const [messageStatus, setMessageStatus] = useState<"all" | "new" | "read">(
    "all",
  );
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void getCmsMailbox(controller.signal)
      .then((res) => {
        setMessages(res.messages ?? []);
        setAccountEmail(res.accountEmail || "admin@diginala.com");
        setSmtpConfigured(Boolean(res.smtpConfigured));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const activeMessage = messages.find((message) => message.id === activeId);
  const normalizedQuery = query.trim().toLowerCase();
  const visibleMessages = messages.filter((message) => {
    const matchesFolder = message.folder === folder;
    const matchesStatus =
      messageStatus === "all" ||
      (messageStatus === "new" && message.unread === true) ||
      (messageStatus === "read" && message.unread !== true);
    const matchesQuery =
      !normalizedQuery ||
      [message.sender, message.senderEmail, message.recipients, message.subject, message.text]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    return matchesFolder && matchesStatus && matchesQuery;
  });

  function switchFolder(nextFolder: MailMessage["folder"]) {
    setFolder(nextFolder);
    setActiveId(null);
    setCompose(null);
    setSentNotice(false);
    setQuery("");
    setMessageStatus("all");
    setSelectedMessageIds([]);
  }

  function openComposer(values: Partial<ComposeState> = {}) {
    setSentNotice(false);
    setSelectedMessageIds([]);
    setCompose({ ...emptyCompose, ...values });
  }

  function reply() {
    if (!activeMessage) return;
    const subject = activeMessage.subject;
    openComposer({
      title: "Balas",
      to: activeMessage.senderEmail,
      subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`,
      text: `\n\n> ${activeMessage.text.split("\n").join("\n> ")}`,
    });
  }

  async function sendEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!compose) return;
    const formData = new FormData(event.currentTarget);
    const recipient = String(formData.get("to") ?? "").trim();
    const subject = String(formData.get("subject") ?? "").trim();
    const text = String(formData.get("text") ?? "").trim();
    const res = await sendCmsMail({ to: recipient, subject, text });
    setMessages((current) => [res.message, ...current]);
    setFolder("Sent");
    setCompose(null);
    setActiveId(null);
    setSelectedMessageIds([]);
    setSentNotice(true);
  }

  function toggleAllVisibleMessages(checked: boolean) {
    setSelectedMessageIds((current) =>
      checked
        ? [
            ...new Set([
              ...current,
              ...visibleMessages.map((message) => message.id),
            ]),
          ]
        : current.filter(
            (id) => !visibleMessages.some((message) => message.id === id),
          ),
    );
  }

  async function deleteSelectedMessages() {
    const ids = [...selectedMessageIds];
    await Promise.allSettled(ids.map((id) => deleteCmsMail(id)));
    setMessages((current) =>
      current.filter((message) => !ids.includes(message.id)),
    );
    setSelectedMessageIds([]);
    setBulkDeleteOpen(false);
  }

  return (
    <Card className="overflow-hidden rounded-lg">
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-hover">
            <Mail size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-950">{accountEmail}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
              <Badge variant={smtpConfigured ? "success" : "neutral"} className="px-1.5 py-0 text-[11px]">
                {smtpConfigured ? "SMTP Aktif" : "Lokal"}
              </Badge>
            </p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={() => openComposer()}
          className="h-[34px] px-3"
        >
          <Plus size={16} aria-hidden="true" />
          Tulis
        </Button>
      </header>

      {sentNotice && (
        <p role="status" className="border-b border-[#e5e5e5] bg-[#fafafa] px-4 py-2.5 text-xs text-[#111111] sm:px-5">
          Terkirim
        </p>
      )}

      <div className="flex border-b border-slate-100 px-4 xl:hidden sm:px-5">
        {(["INBOX", "Sent"] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={folder === item}
            onClick={() => switchFolder(item)}
            className={`relative flex h-8 flex-1 items-center justify-center gap-2 text-xs font-normal ${
              folder === item ? "text-brand-hover" : "text-slate-500"
            }`}
          >
            {item === "INBOX" ? <Inbox size={15} /> : <Send size={15} />}
            {item === "INBOX" ? "Masuk" : "Terkirim"}
            {folder === item && <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-brand" />}
          </button>
        ))}
      </div>

      <div className="grid min-h-[680px] xl:grid-cols-[190px_minmax(300px,0.75fr)_minmax(420px,1.25fr)]">
        <aside className="hidden border-r border-slate-100 px-3 py-4 xl:block">
          <nav aria-label="Folder email" className="space-y-1">
            {(["INBOX", "Sent"] as const).map((item) => {
              const active = folder === item;
              const count = item === "INBOX"
                ? messages.filter((message) => message.folder === "INBOX" && message.unread).length
                : messages.filter((message) => message.folder === "Sent").length;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => switchFolder(item)}
                  className={`flex h-[34px] w-full items-center gap-3 rounded-lg px-3 text-xs font-medium transition ${
                    active
                      ? "bg-brand-soft text-brand-hover"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                  }`}
                >
                  {item === "INBOX" ? <Inbox size={16} /> : <Send size={16} />}
                  <span className="flex-1 text-left">{item === "INBOX" ? "Masuk" : "Terkirim"}</span>
                  {count > 0 && <span className="text-[11px] text-slate-400">{count}</span>}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0 border-r border-slate-100">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <div className="flex gap-2">
              <label className="relative min-w-0 flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.currentTarget.value);
                    setSelectedMessageIds([]);
                  }}
                  placeholder="Cari"
                  aria-label="Cari email"
                  className="pl-9"
                />
              </label>
            </div>
            {folder === "INBOX" && (
              <div
                role="tablist"
                aria-label="Status email"
                className="mt-2 grid h-8 w-full grid-cols-3 border-b border-slate-200"
              >
                {([
                  ["all", "Semua"],
                  ["new", "Baru"],
                  ["read", "Terbaca"],
                ] as const).map(([status, label]) => (
                  <button
                    key={status}
                    type="button"
                    role="tab"
                    aria-selected={messageStatus === status}
                    onClick={() => {
                      setMessageStatus(status);
                      setSelectedMessageIds([]);
                    }}
                    className={`relative h-full text-xs font-normal transition ${
                      messageStatus === status
                        ? "text-brand-hover"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {label}
                    {messageStatus === status && (
                      <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-brand" />
                    )}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 flex items-center justify-between">
              <label className="inline-flex h-[34px] items-center gap-2 px-1 text-xs text-slate-500">
                <input
                  type="checkbox"
                  checked={visibleMessages.length > 0 && visibleMessages.every((message) => selectedMessageIds.includes(message.id))}
                  onChange={(event) => toggleAllVisibleMessages(event.currentTarget.checked)}
                  aria-label="Pilih semua email yang terlihat"
                  className="size-4 rounded border-slate-300 text-brand focus:ring-brand"
                />
                Pilih
              </label>
              <div className="flex items-center">
                <Button
                  variant="danger-ghost"
                  size="icon"
                  disabled={selectedMessageIds.length === 0}
                  onClick={() => setBulkDeleteOpen(true)}
                  aria-label={`Hapus ${selectedMessageIds.length} email terpilih`}
                  title="Hapus"
                  className="size-[34px]"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          <div className="max-h-[610px] overflow-y-auto">
            {visibleMessages.length === 0 ? (
              <div className="grid justify-items-center gap-2 px-4 py-16 text-center">
                <MailOpen size={24} className="text-slate-300" aria-hidden="true" />
                <strong className="text-sm text-slate-800">
                  Kosong
                </strong>
              </div>
            ) : (
              visibleMessages.map((message) => (
                <article
                  key={message.id}
                  className={`grid grid-cols-[18px_minmax(0,1fr)] gap-2 border-b border-slate-100 px-4 transition sm:px-5 ${
                    activeId === message.id
                      ? "bg-brand-soft"
                      : message.unread
                        ? "bg-white"
                        : "bg-slate-50/40"
                  } hover:bg-slate-50`}
                >
                  <div className="flex items-start pt-4">
                    <input
                      type="checkbox"
                      checked={selectedMessageIds.includes(message.id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setSelectedMessageIds((current) =>
                          checked ? [...current, message.id] : current.filter((id) => id !== message.id),
                        );
                      }}
                      aria-label={`Pilih email dari ${message.sender}: ${message.subject}`}
                      className="size-4 rounded border-slate-300 text-brand focus:ring-brand"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`${message.unread ? "Baru. " : ""}${message.sender}: ${message.subject}`}
                    onClick={() => {
                      setActiveId(message.id);
                      setSelectedMessageIds([]);
                      if (message.unread) {
                        setMessages((current) =>
                          current.map((item) => item.id === message.id ? { ...item, unread: false } : item),
                        );
                        void patchCmsMail(message.id, { unread: false }).catch(() => undefined);
                      }
                    }}
                    className="min-w-0 py-3 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {message.unread && <span className="size-1.5 shrink-0 rounded-full bg-brand" />}
                      <strong className={`truncate text-xs ${message.unread ? "text-slate-950" : "text-slate-700"}`}>
                        {message.sender}
                      </strong>
                      <time className="ml-auto shrink-0 text-[11px] text-slate-400">{message.date.split(",")[0]}</time>
                    </div>
                    <p className={`mt-1 truncate text-xs ${message.unread ? "font-semibold text-slate-800" : "font-medium text-slate-600"}`}>
                      {message.subject}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-400">{message.text}</p>
                  </button>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="hidden min-w-0 bg-white xl:block">
          {compose ? (
            <form onSubmit={sendEmail} className="flex h-full min-h-[680px] flex-col">
              <div className="flex h-12 items-center justify-between border-b border-slate-100 px-5">
                <h2 className="text-sm font-semibold text-slate-950">{compose.title}</h2>
                <Button variant="ghost" size="icon" aria-label="Tutup penulisan email" onClick={() => setCompose(null)} className="size-[34px]">
                  <ArrowLeft size={16} aria-hidden="true" />
                </Button>
              </div>
              <div className="grid flex-1 content-start gap-4 p-5">
                <label className="grid gap-1.5 text-xs font-medium text-slate-700">
                  Kepada
                  <Input name="to" type="email" defaultValue={compose.to} required />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-slate-700">
                  Subjek
                  <Input name="subject" defaultValue={compose.subject} required />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-slate-700">
                  Pesan
                  <textarea
                    name="text"
                    rows={12}
                    defaultValue={compose.text}
                    required
                    className="resize-none rounded-lg border border-slate-200 px-3 py-3 text-sm leading-6 outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
                  />
                </label>
              </div>
              <footer className="flex justify-between border-t border-slate-100 px-5 py-3">
                <Button variant="outline" onClick={() => setCompose(null)}>Batal</Button>
                <Button type="submit"><Send size={15} aria-hidden="true" />Kirim</Button>
              </footer>
            </form>
          ) : activeMessage ? (
            <article className="min-h-[680px]">
              <div className="flex h-12 items-center border-b border-slate-100 px-5">
                <Button variant="ghost" size="sm" onClick={() => setActiveId(null)} className="-ml-2">
                  <ArrowLeft size={15} aria-hidden="true" /> Kembali
                </Button>
              </div>
              <div className="px-5 py-6">
                <h2 className="text-xl font-semibold leading-7 text-slate-950">{activeMessage.subject || "(Tanpa subjek)"}</h2>
                <div className="mt-5 flex items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand-hover">
                    {(folder === "Sent" ? "AD" : activeMessage.sender.slice(0, 2).toUpperCase())}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {folder === "Sent" ? "Admin Diginala" : activeMessage.sender}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {folder === "Sent" ? `Kepada ${activeMessage.recipients}` : `kepada admin@diginala.id`}
                    </p>
                  </div>
                  <time className="shrink-0 text-xs text-slate-400">{activeMessage.date}</time>
                </div>
                <p className="whitespace-pre-wrap px-0 py-8 text-[15px] leading-7 text-slate-700 sm:px-13">
                  {activeMessage.text}
                </p>
                {folder === "INBOX" && (
                  <Button onClick={reply}><Reply size={15} aria-hidden="true" />Balas</Button>
                )}
              </div>
            </article>
          ) : (
            <div className="grid min-h-[680px] place-items-center px-8 text-center">
              <div className="grid justify-items-center">
                <span className="grid size-16 place-items-center rounded-full bg-slate-50 text-slate-300">
                  <MailOpen size={28} aria-hidden="true" />
                </span>
                <p className="mt-4 text-sm font-medium text-slate-700">Pilih</p>
              </div>
            </div>
          )}
        </section>

        {compose && (
          <section className="border-t border-slate-100 bg-white xl:hidden">
            <form onSubmit={sendEmail} className="grid gap-3 p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-950">{compose.title}</h2>
                <Button variant="ghost" size="icon" aria-label="Tutup penulisan email" onClick={() => setCompose(null)} className="size-[34px]">
                  <ArrowLeft size={16} />
                </Button>
              </div>
              <label className="grid gap-1.5 text-xs font-medium text-slate-700">Kepada<Input name="to" type="email" defaultValue={compose.to} required /></label>
              <label className="grid gap-1.5 text-xs font-medium text-slate-700">Subjek<Input name="subject" defaultValue={compose.subject} required /></label>
              <label className="grid gap-1.5 text-xs font-medium text-slate-700">Pesan<textarea name="text" rows={8} defaultValue={compose.text} required className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" /></label>
              <div className="flex justify-end gap-2">              <Button variant="outline" onClick={() => setCompose(null)}>Batal</Button><Button type="submit"><Send size={15} />Kirim</Button></div>
            </form>
          </section>
        )}

        {activeMessage && !compose && (
          <section className="border-t border-slate-100 bg-white xl:hidden">
            <div className="flex h-12 items-center justify-between border-b border-slate-100 px-4">
              <Button variant="ghost" size="sm" onClick={() => setActiveId(null)}><ArrowLeft size={15} />Kembali</Button>
              {folder === "INBOX" && <Button onClick={reply}><Reply size={15} />Balas</Button>}
            </div>
            <article className="p-4">
              <h2 className="text-lg font-semibold text-slate-950">{activeMessage.subject}</h2>
              <p className="mt-2 text-xs font-medium text-slate-700">{folder === "Sent" ? activeMessage.recipients : activeMessage.sender}</p>
              <time className="mt-1 block text-xs text-slate-400">{activeMessage.date}</time>
              <p className="whitespace-pre-wrap py-6 text-sm leading-7 text-slate-700">{activeMessage.text}</p>
            </article>
          </section>
        )}
      </div>
      <Modal
        open={bulkDeleteOpen}
        title="Hapus"
        onClose={() => setBulkDeleteOpen(false)}
      >
        <div className="space-y-5">
          <p className="text-sm leading-6 text-slate-600">
            Email yang dipilih akan dihapus dari daftar ini. Tindakan ini
            tidak menghapus email dari server.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkDeleteOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger-ghost"
              size="icon"
              onClick={deleteSelectedMessages}
              disabled={selectedMessageIds.length === 0}
              aria-label="Hapus email terpilih"
              title="Hapus"
            >
              <Trash2 size={17} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
