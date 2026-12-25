
import { useEffect, useState, type FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ListFilter,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { getCmsOrders } from "@/lib/cms-api";
import type { Transaction } from "./transaction-data";

const orderStatuses: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu",
  COMPLETED: "Selesai",
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
};

const paymentStatuses: Record<string, string> = {
  PENDING: "Menunggu",
  PAID: "Lunas",
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
};

const statusVariants: Record<
  string,
  "success" | "warning" | "danger" | "neutral"
> = {
  PENDING_PAYMENT: "warning",
  COMPLETED: "success",
  EXPIRED: "neutral",
  CANCELLED: "danger",
  PENDING: "warning",
  PAID: "success",
};

const paymentMethodLabels: Record<string, string> = {
  APIQRIS: "QRIS",
};

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const orderDate = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const orderTime = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatOrderDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return `${orderDate.format(date)} · ${orderTime.format(date)}`.toLocaleUpperCase(
    "id-ID",
  );
}

export function TransactionsPage() {
  const [orders, setOrders] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrders() {
      setLoading(true);
      setError("");
      try {
        const result = await getCmsOrders(
          {
            page,
            pageSize,
            search,
            ...(status ? { status } : {}),
          },
          controller.signal,
        );
        setOrders(
          result.orders.map((order) => ({
            id: order.ordersId,
            customer: order.customerName || "—",
            email: order.customerEmail || "—",
            product: order.productName || "—",
            sku: order.sku || "—",
            orderNumber: order.ordersId || "—",
            total: order.price,
            status: order.status,
            payment: order.paymentStatus,
            method: order.paymentMethod,
            date: order.createdAt,
            category: "—",
            uploader: "—",
            quantity: null,
          })),
        );
        setTotal(result.total);
        setPages(result.pages);
        if (result.page !== page) setPage(result.page);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Data pesanan tidak dapat dimuat.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOrders();
    return () => controller.abort();
  }, [page, pageSize, reloadCount, search, status]);

  const paidOrders = orders.filter((item) => item.payment === "PAID");
  const pendingOrders = orders.filter((item) => item.payment === "PENDING");
  const paidRevenue = paidOrders.reduce((sum, item) => sum + item.total, 0);

  function openFilters() {
    setDraftStatus(status);
    setFilterOpen(true);
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(draftStatus);
    setPage(1);
    setFilterOpen(false);
  }

  function resetFilters() {
    setDraftStatus("");
    setStatus("");
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <Alert variant="info" className="text-xs leading-5">
        Pesanan dan pencarian dimuat dari CMS. Kategori, pengunggah, dan jumlah
        tidak disediakan oleh API pesanan, sehingga ditampilkan sebagai em dash.
      </Alert>
      {error && (
        <Alert variant="danger" role="alert" className="flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => setReloadCount((current) => current + 1)}
          >
            Coba lagi
          </Button>
        </Alert>
      )}
      {loading && (
        <p role="status" className="m-0 text-xs text-slate-500">
          Memuat pesanan CMS…
        </p>
      )}

      <section
        aria-label="Ringkasan pesanan pada halaman ini"
        className="grid grid-cols-2 gap-3 xl:grid-cols-4"
      >
        <SummaryCard label="Total hasil" value={String(total)} />
        <SummaryCard label="Lunas di halaman ini" value={String(paidOrders.length)} />
        <SummaryCard
          label="Menunggu di halaman ini"
          value={String(pendingOrders.length)}
        />
        <SummaryCard
          label="Pendapatan di halaman ini"
          value={currency.format(paidRevenue)}
        />
      </section>

      <Card className="overflow-hidden rounded-lg">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <label className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.currentTarget.value)}
                placeholder="Cari"
                aria-label="Cari nomor, pelanggan, email, atau produk"
                className="pl-9"
              />
            </label>
            <Button
              variant="outline"
              onClick={openFilters}
              aria-label={`Filter pesanan${status ? ", 1 filter aktif" : ""}`}
            >
              <ListFilter size={16} aria-hidden="true" />
              Filter
              {status && <Badge variant="neutral">1</Badge>}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Muat ulang pesanan"
            title="Muat ulang"
            onClick={() => setReloadCount((current) => current + 1)}
            disabled={loading}
            className="ml-auto size-[34px]"
          >
            <RefreshCw size={16} aria-hidden="true" />
          </Button>
        </header>

        <Table className="min-w-[1120px]">
          <TableHeader>
            <TableRow className="hover:bg-slate-50">
              <TableHead>TANGGAL</TableHead>
              <TableHead>NOMOR</TableHead>
              <TableHead>PELANGGAN</TableHead>
              <TableHead>PRODUK</TableHead>
              <TableHead>KATEGORI</TableHead>
              <TableHead>PENGUNGGAH</TableHead>
              <TableHead>JUMLAH</TableHead>
              <TableHead>TOTAL</TableHead>
              <TableHead>STATUS</TableHead>
              <TableHead>PEMBAYARAN</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="text-xs text-slate-600">
                  {formatOrderDate(row.date)}
                </TableCell>
                <TableCell className="text-xs font-medium text-slate-800">
                  {row.orderNumber}
                </TableCell>
                <TableCell>
                  <span className="block text-xs font-medium text-slate-800">
                    {row.customer}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {row.email}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="block text-xs text-slate-800">
                    {row.product}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {row.sku}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-slate-600">
                  {row.category}
                </TableCell>
                <TableCell className="text-xs text-slate-600">
                  {row.uploader}
                </TableCell>
                <TableCell className="text-xs text-slate-700">
                  {row.quantity ?? "—"}
                </TableCell>
                <TableCell className="text-xs font-medium text-slate-800">
                  {currency.format(row.total)}
                </TableCell>
                <TableCell>
                  {orderStatuses[row.status] ? (
                    <Badge variant={statusVariants[row.status] ?? "neutral"}>
                      {orderStatuses[row.status]}
                    </Badge>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <span className="block text-xs text-slate-700">
                    {paymentStatuses[row.payment] ?? "—"}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {paymentMethodLabels[row.method] ?? "—"}
                  </span>
                </TableCell>
              </TableRow>
            ))}
            {orders.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="py-12 text-center text-sm text-slate-500"
                >
                  {loading ? "Memuat pesanan CMS…" : error ? "Data belum tersedia." : "Kosong"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-500 sm:px-4">
          <span>
            {orders.length === 0 ? 0 : (page - 1) * pageSize + 1}
            {" "}dari {total}
          </span>
          <div className="flex items-center gap-1">
            <Select
              aria-label="Pesanan per halaman"
              controlSize="sm"
              fullWidth={false}
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.currentTarget.value));
                setPage(1);
              }}
              className="w-[72px]"
            >
              {[10, 25, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
            <Button
              variant="outline"
              size="icon"
              aria-label="Sebelumnya"
              title="Sebelumnya"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Berikutnya"
              title="Berikutnya"
              disabled={page >= pages || loading}
              onClick={() => setPage((current) => Math.min(pages, current + 1))}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </footer>
      </Card>

      <Modal
        open={filterOpen}
        size="compact"
        title="Filter pesanan"
        onClose={() => setFilterOpen(false)}
      >
        <form onSubmit={applyFilters} className="grid gap-3">
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Status pesanan
            <Select
              value={draftStatus}
              onChange={(event) => setDraftStatus(event.currentTarget.value)}
            >
              <option value="">Semua</option>
              {Object.entries(orderStatuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Reset filter pesanan"
              title="Reset"
              onClick={resetFilters}
              disabled={!status}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
            <Button type="submit" size="sm" disabled={draftStatus === status}>
              Terapkan
            </Button>
          </footer>
        </form>
      </Modal>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="rounded-lg p-4">
      <p className="m-0 text-xs text-slate-500">{label}</p>
      <p className="mb-0 mt-2 text-lg font-semibold tracking-tight text-slate-900">
        {value}
      </p>
    </Card>
  );
}
