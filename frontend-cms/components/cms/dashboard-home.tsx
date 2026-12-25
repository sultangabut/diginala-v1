
import {
  ArrowDown,
  ArrowUp,
  ChartPie,
  CreditCard,
  Minus,
  MessageSquareMore,
  Package,
  ShoppingCart,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getCmsDashboard, type CmsDashboardResponse } from "@/lib/cms-api";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Select,
} from "@/components/ui";
import { DateRangeModal } from "@/components/cms/date-range-modal";

type DashboardPeriod = "today" | "week" | "month" | "custom";
type DashboardSamplePeriod = Exclude<DashboardPeriod, "custom">;
type RevenuePoint = { day: string; current: number; previous: number };
type DashboardData = {
  dateLabel: string;
  bucketLabel: string;
  revenueByPeriod: RevenuePoint[];
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  expiredOrders: number;
  cancelledOrders: number;
  previousTotalOrders: number;
  previousPaidOrders: number;
  newCustomers: number;
  categoryRevenue: Array<{ label: string; value: number; color: string }>;
};

const emptyDashboardData: CmsDashboardResponse = {
  dateLabel: "",
  bucketLabel: "harian",
  revenueByPeriod: [],
  totalOrders: 0,
  paidOrders: 0,
  pendingOrders: 0,
  expiredOrders: 0,
  cancelledOrders: 0,
  revenue: 0,
  previousTotalOrders: 0,
  previousPaidOrders: 0,
  newCustomers: 0,
  customers: 0,
  products: 0,
  openChats: 0,
  categoryRevenue: [],
};
const today = (() => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
})();
const dateLabelFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDateRange(startDate: string, endDate: string) {
  const formatDate = (date: string) =>
    dateLabelFormatter.format(new Date(`${date}T00:00:00Z`));
  const start = formatDate(startDate);
  return startDate === endDate ? start : `${start}–${formatDate(endDate)}`;
}

function getDateRangeLength(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 1;
  return Math.floor((end - start) / 86_400_000) + 1;
}

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function DashboardHome() {
  const [period, setPeriod] = useState<DashboardPeriod>("today");
  const [customStartDate, setCustomStartDate] = useState(today);
  const [customEndDate, setCustomEndDate] = useState(today);
  const [rangeModalOpen, setRangeModalOpen] = useState(false);
  const [dashboard, setDashboard] = useState<CmsDashboardResponse>(emptyDashboardData);
  const [dashboardError, setDashboardError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setDashboardError("");
    void getCmsDashboard(
      period,
      period === "custom" ? customStartDate : undefined,
      period === "custom" ? customEndDate : undefined,
      controller.signal,
    )
      .then((res) => setDashboard(res))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setDashboardError(
          error instanceof Error ? error.message : "Data dashboard gagal dimuat.",
        );
      });
    return () => controller.abort();
  }, [period, customStartDate, customEndDate]);

  const data =
    period === "custom"
      ? {
          ...dashboard,
          dateLabel: formatDateRange(customStartDate, customEndDate),
        }
      : dashboard;
  const revenueByPeriod = data.revenueByPeriod;
  const totalRevenue = revenueByPeriod.reduce(
    (sum, item) => sum + item.current,
    0,
  );
  const previousRevenue = revenueByPeriod.reduce(
    (sum, item) => sum + item.previous,
    0,
  );
  const statusBreakdown = [
    { label: "Dibayar", value: data.paidOrders, color: "#171717" },
    { label: "Menunggu", value: data.pendingOrders, color: "#d89b2b" },
    { label: "Kedaluwarsa", value: data.expiredOrders, color: "#94a3b8" },
    { label: "Dibatalkan", value: data.cancelledOrders, color: "#dc6b6b" },
  ];
  const paymentRate = data.totalOrders > 0 ? (data.paidOrders / data.totalOrders) * 100 : 0;
  const previousPaymentRate =
    data.previousTotalOrders > 0
      ? (data.previousPaidOrders / data.previousTotalOrders) * 100
      : 0;
  const averageOrderValue = data.paidOrders > 0 ? totalRevenue / data.paidOrders : 0;
  const previousAverageOrderValue =
    data.previousPaidOrders > 0 ? previousRevenue / data.previousPaidOrders : 0;
  const changePercent = (current: number, previous: number) =>
    previous === 0
      ? "—"
      : `${current >= previous ? "+" : ""}${((current / previous - 1) * 100)
          .toFixed(1)
          .replace(".", ",")}%`;
  const changePoints = (current: number, previous: number) =>
    current === 0 && previous === 0
      ? "—"
      : `${current >= previous ? "+" : ""}${(current - previous)
          .toFixed(1)
          .replace(".", ",")} poin`;
  const getChangeDirection = (current: number, previous: number) =>
    current > previous ? "up" : current < previous ? "down" : "neutral";
  const metrics: Array<{
    label: string;
    value: string;
    change: string;
    direction: "up" | "down" | "neutral";
    detail: string;
    icon: LucideIcon;
  }> = [
    {
      label: "Pendapatan",
      value: currency.format(totalRevenue),
      change: changePercent(totalRevenue, previousRevenue),
      direction: getChangeDirection(totalRevenue, previousRevenue),
      detail: "vs periode sebelumnya",
      icon: CreditCard,
    },
    {
      label: "Terbayar",
      value: data.paidOrders.toLocaleString("id-ID"),
      change: changePercent(data.paidOrders, data.previousPaidOrders),
      direction: getChangeDirection(data.paidOrders, data.previousPaidOrders),
      detail: `${data.totalOrders.toLocaleString("id-ID")} pesanan total`,
      icon: ShoppingCart,
    },
    {
      label: "Rerata",
      value: currency.format(averageOrderValue),
      change: changePercent(averageOrderValue, previousAverageOrderValue),
      direction: getChangeDirection(averageOrderValue, previousAverageOrderValue),
      detail: "per pesanan dibayar",
      icon: ChartPie,
    },
    {
      label: "Konversi",
      value: `${paymentRate.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`,
      change: changePoints(paymentRate, previousPaymentRate),
      direction: getChangeDirection(paymentRate, previousPaymentRate),
      detail: "dari seluruh pesanan",
      icon: ArrowUp,
    },
  ];
  const categoryRevenue = data.categoryRevenue;
  const circumference = 2 * Math.PI * 44;
  const statusRing = statusBreakdown.map((segment, index) => {
    const length =
      data.totalOrders > 0
        ? (segment.value / data.totalOrders) * circumference
        : 0;
    const offset = statusBreakdown
      .slice(0, index)
      .reduce(
        (sum, previousSegment) =>
          sum +
          (data.totalOrders > 0
            ? (previousSegment.value / data.totalOrders) * circumference
            : 0),
        0,
      );
    return (
      <circle
        key={segment.label}
        cx="60"
        cy="60"
        r="44"
        fill="none"
        stroke={segment.color}
        strokeWidth="12"
        strokeDasharray={`${length} ${circumference - length}`}
        strokeDashoffset={-offset}
        transform="rotate(-90 60 60)"
      />
    );
  });

  const chartLeft = 48;
  const chartRight = 690;
  const chartTop = 24;
  const chartBottom = 180;
  const highestRevenue = Math.max(
    ...revenueByPeriod.flatMap((item) => [item.current, item.previous]),
  );
  const chartMax = Math.max(3_000_000, Math.ceil(highestRevenue / 3_000_000) * 3_000_000);
  const points = revenueByPeriod.map((item, index) => {
    const x =
      revenueByPeriod.length === 1
        ? (chartLeft + chartRight) / 2
        : chartLeft +
          (index / (revenueByPeriod.length - 1)) * (chartRight - chartLeft);
    const currentY =
      chartBottom - (item.current / chartMax) * (chartBottom - chartTop);
    const previousY =
      chartBottom - (item.previous / chartMax) * (chartBottom - chartTop);
    return { ...item, x, currentY, previousY };
  });
  const currentLine = points
    .map(({ x, currentY }) => `${x},${currentY}`)
    .join(" ");
  const previousLine = points
    .map(({ x, previousY }) => `${x},${previousY}`)
    .join(" ");
  const currentArea = `${chartLeft},${chartBottom} ${currentLine} ${chartRight},${chartBottom}`;

  return (
    <DashboardShell>
      <div className="space-y-5">
        {dashboardError && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {dashboardError}
          </p>
        )}
        <div className="flex justify-end">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              Periode
              <Select
                aria-label="Periode"
                fullWidth={false}
                value={period}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (value === "custom") {
                    setRangeModalOpen(true);
                  } else if (
                    value === "today" ||
                    value === "week" ||
                    value === "month"
                  ) {
                    setPeriod(value);
                  }
                }}
                className="min-w-[144px]"
              >
                <option value="today">Hari ini</option>
                <option value="week">Minggu ini</option>
                <option value="month">Bulan ini</option>
                <option value="custom">Rentang...</option>
              </Select>
            </label>
            {period === "custom" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRangeModalOpen(true)}
              >
                Ubah
              </Button>
            )}
          </div>
        </div>

        <section
          aria-label="Metrik utama"
          className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4"
        >
          {metrics.map(({ label, value, change, direction, detail, icon: Icon }) => (
            <MetricCard
              key={label}
              label={label}
              value={value}
              change={change}
              direction={direction}
              detail={detail}
              icon={Icon}
            />
          ))}
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
          <Card className="rounded-lg">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div>
                <CardTitle>Pendapatan</CardTitle>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-brand" />
                  Kini
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-slate-300" />
                  Lalu
                </span>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {revenueByPeriod.length === 0 && (
                <p className="mb-3 text-center text-xs text-slate-400">
                  Belum ada data pendapatan.
                </p>
              )}
              <svg
                viewBox="0 0 700 205"
                role="img"
                aria-label={`Grafik tren pendapatan ${data.bucketLabel} periode ini dibandingkan periode sebelumnya`}
                className="h-52 w-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="revenue-area" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#171717" stopOpacity=".18" />
                    <stop offset="100%" stopColor="#171717" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 1, 2, 3].map((index) => {
                  const y = chartTop + (index / 3) * (chartBottom - chartTop);
                  const amount = chartMax - index * (chartMax / 3);
                  return (
                    <g key={amount}>
                      <line
                        x1={chartLeft}
                        x2={chartRight}
                        y1={y}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray={index === 3 ? undefined : "3 5"}
                      />
                      <text
                        x="0"
                        y={y + 3}
                        fill="#94a3b8"
                        fontSize="10"
                      >
                        {amount === 0
                          ? "0"
                          : `${(amount / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} jt`}
                      </text>
                    </g>
                  );
                })}
                <polygon points={currentArea} fill="url(#revenue-area)" />
                <polyline
                  points={previousLine}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="2"
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={currentLine}
                  fill="none"
                  stroke="#171717"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {points.map((point) => (
                  <circle
                    key={point.day}
                    cx={point.x}
                    cy={point.currentY}
                    r="3.5"
                    fill="white"
                    stroke="#171717"
                    strokeWidth="2"
                  >
                    <title>
                      {point.day}: {currency.format(point.current)}
                    </title>
                  </circle>
                ))}
              </svg>
              <div
                className="ml-10 mt-1 grid text-center text-[10px] text-slate-400"
                style={{
                  gridTemplateColumns: `repeat(${revenueByPeriod.length}, minmax(0, 1fr))`,
                }}
              >
                {revenueByPeriod.map(({ day }) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div>
                <CardTitle>Pesanan</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-5 pt-5 sm:flex-row sm:items-center sm:justify-between xl:flex-col 2xl:flex-row">
              <div className="relative size-36 shrink-0">
                <svg
                  viewBox="0 0 120 120"
                  role="img"
                  aria-label="Diagram distribusi status pesanan"
                  className="size-full -rotate-0"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="44"
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="12"
                  />
                  {statusRing}
                </svg>
                <div className="absolute inset-0 grid content-center justify-items-center">
                  <strong className="text-lg font-semibold text-slate-900">
                    {data.totalOrders.toLocaleString("id-ID")}
                  </strong>
                  <span className="text-[11px] text-slate-500">pesanan</span>
                </div>
              </div>
              <div className="w-full space-y-3">
                {statusBreakdown.map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-slate-600">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="truncate">{label}</span>
                    </span>
                    <strong className="shrink-0 font-medium text-slate-800">
                      {value.toLocaleString("id-ID")}
                      <span className="ml-1 font-normal text-slate-400">
                        {data.totalOrders > 0
                          ? `${((value / data.totalOrders) * 100).toFixed(1)}%`
                          : "0%"}
                      </span>
                    </strong>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <Card className="rounded-lg">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div>
                <CardTitle>Kategori</CardTitle>
              </div>
              <Package size={17} className="text-slate-400" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-5 pt-5">
              {categoryRevenue.map(({ label, value, color }) => {
                const share = (value / totalRevenue) * 100;
                return (
                  <div key={label} className="space-y-2">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="text-slate-600">
                        <strong className="font-semibold text-slate-900">
                          {currency.format(value)}
                        </strong>
                        <span className="ml-2 text-slate-400">
                          {share.toFixed(1)}%
                        </span>
                      </span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-slate-100"
                      role="img"
                      aria-label={`${label}: ${share.toFixed(1)} persen`}
                    >
                      <div
                        className={`h-full rounded-full ${color}`}
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="flex justify-between border-t border-slate-100 pt-4 text-xs">
                <span className="font-medium text-slate-600">Total</span>
                <strong className="font-semibold text-slate-900">
                  {currency.format(totalRevenue)}
                </strong>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div>
                <CardTitle>Operasional</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 pt-4 sm:grid-cols-3">
              <OperationalMetric
                icon={Package}
                label="Produk"
                value={data.products.toLocaleString("id-ID")}
                detail="di katalog"
              />
              <OperationalMetric
                icon={UsersRound}
                label="Pelanggan"
                value={data.customers.toLocaleString("id-ID")}
                detail={`+${data.newCustomers.toLocaleString("id-ID")} periode ini`}
              />
              <OperationalMetric
                icon={MessageSquareMore}
                label="Obrolan"
                value={data.openChats.toLocaleString("id-ID")}
                detail="perlu ditangani"
              />
            </CardContent>
          </Card>
        </section>
        <DateRangeModal
          open={rangeModalOpen}
          initialStartDate={customStartDate}
          initialEndDate={customEndDate}
          maxDate={today}
          onClose={() => setRangeModalOpen(false)}
          onApply={(startDate, endDate) => {
            setCustomStartDate(startDate);
            setCustomEndDate(endDate);
            setPeriod("custom");
            setRangeModalOpen(false);
          }}
        />
      </div>
    </DashboardShell>
  );
}

function MetricCard({
  label,
  value,
  change,
  direction,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  change: string;
  direction: "up" | "down" | "neutral";
  detail: string;
  icon: LucideIcon;
}) {
  const TrendIcon =
    direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : Minus;
  const trendColor =
    direction === "up"
      ? "text-[#171717]"
      : direction === "down"
        ? "text-rose-700"
        : "text-slate-500";

  return (
    <Card className="min-w-0 rounded-lg p-3 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 min-w-0 text-xs leading-4 font-medium text-slate-500">
          {label}
        </p>
        <span className="hidden size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand sm:grid">
          <Icon size={16} aria-hidden="true" />
        </span>
      </div>
      <p className="mb-0 mt-2 truncate text-[17px] font-semibold tracking-tight text-slate-950 sm:mt-3 sm:text-xl">
        {value}
      </p>
      <div className="mt-2 flex flex-col items-start gap-0.5 text-[11px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-1.5 sm:gap-y-1">
        <span className={`inline-flex items-center gap-0.5 font-semibold ${trendColor}`}>
          <TrendIcon size={12} aria-hidden="true" />
          {change}
        </span>
        <span className="text-slate-400">{detail}</span>
      </div>
    </Card>
  );
}

function OperationalMetric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2 text-slate-500">
        <Icon size={15} aria-hidden="true" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <strong className="mt-3 block text-lg font-semibold tracking-tight text-slate-900">
        {value}
      </strong>
      <span className="mt-1 block text-[11px] text-slate-400">{detail}</span>
    </div>
  );
}
