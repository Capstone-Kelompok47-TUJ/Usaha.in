"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { NumberInput } from "@/components/ui/NumberInput";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { AlertPanel } from "@/components/dashboard/AlertPanel";
import { SalesLineChart, TopProductsChart } from "@/components/dashboard/Charts";
import { StrategyPlaybookCard } from "@/components/dashboard/StrategyPlaybookCard";
import { EmployeeWidgets } from "@/components/dashboard/EmployeeWidgets";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useStore } from "@/lib/store";
import { calcKpi, formatRp, calcHealthScore, calcCashPosition } from "@/lib/finance";
import {
  TrendingUp, ShoppingCart, CreditCard,
  Banknote, ShieldCheck, ChevronDown, ChevronUp,
  AlertTriangle, Activity, Wallet,
} from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";

type Period = "daily" | "weekly" | "monthly";

// ============================================================
// H2: Business Health Score
// ============================================================

function HealthScoreCard({ now }: { now: number }) {
  const rawOrders = useStore((s) => s.orders);
  const rawExpenses = useStore((s) => s.expenses);
  const rawProducts = useStore((s) => s.products);
  const expenseCategories = useStore((s) => s.expenseCategories);
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();
  const activeTenantId = useStore((s) => s.activeTenantId);
  const orders = useMemo(
    () => rawOrders.filter((o) => o.tenantId === activeTenantId),
    [rawOrders, activeTenantId]
  );
  const expenses = useMemo(
    () => rawExpenses.filter((e) => e.tenantId === activeTenantId),
    [rawExpenses, activeTenantId]
  );
  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );
  const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;

  const score = useMemo(
    () => calcHealthScore(orders, expenses, products, expenseCategories, now, initialCash),
    [orders, expenses, products, expenseCategories, now, initialCash]
  );
  const weakestComponent = score.components.reduce((weakest, component) =>
    component.score < weakest.score ? component : weakest
  );
  const advice = !score.hasData
    ? "Belum ada transaksi tercatat. Mulai catat pesanan atau pengeluaran untuk mengaktifkan analisis kesehatan usaha."
    : score.total >= 80
      ? "Pertahankan kebiasaan mencatat transaksi dan memeriksa kondisi usaha secara rutin."
      : weakestComponent.name === "Margin Bersih"
        ? "Periksa kembali harga jual dan modal barang agar laba dari setiap penjualan tetap cukup."
        : weakestComponent.name === "Perputaran Stok"
          ? "Mulai dengan memeriksa barang yang paling lama tersimpan dan sesuaikan rencana belanja."
          : weakestComponent.name === "Umur Piutang"
            ? "Dahulukan menghubungi pembeli yang tagihannya sudah lewat tempo."
            : "Tinjau biaya wajib dan pemasukan yang diperkirakan masuk dalam beberapa minggu ke depan.";

  const colorMap: Record<string, string> = {
    slate: "text-slate-500 dark:text-slate-400",
    emerald: "text-emerald-600 dark:text-emerald-400",
    amber: "text-amber-600 dark:text-amber-400",
    red: "text-red-600 dark:text-red-400",
  };
  const bgMap: Record<string, string> = {
    slate: "bg-slate-400 dark:bg-slate-600",
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
  };

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-xl shrink-0 ${bgMap[score.color]}`}>
            {score.hasData ? score.total : "—"}
          </div>
          <div className="text-left">
            <p className="text-xs text-[hsl(var(--muted-fg))]">Skor Kesehatan Usaha</p>
            <p className={`font-black text-base ${colorMap[score.color]}`}>{score.label}</p>
            <p className="text-xs text-[hsl(var(--muted-fg))]">dari 100 poin</p>
          </div>
        </div>
        <Link
          href="/analitik"
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
        >
          Lihat Analisis →
        </Link>
      </div>
      <p className="mt-3 text-xs text-[hsl(var(--muted-fg))]">{advice}</p>

      <div className="mt-4 pt-4 border-t border-[hsl(var(--border))] space-y-3">
        {score.components.map((c) => {
          const linkMap: Record<string, { href: string; label: string }> = {
            "Margin Bersih": { href: "/keuangan", label: "Buka Laba/Rugi" },
            "Perputaran Stok": { href: "/stok", label: "Kelola Stok" },
            "Perputaran Persediaan (DIO)": { href: "/stok", label: "Kelola Stok" },
            "Umur Piutang": { href: "/pembayaran", label: "Tagih Piutang" },
            "Kelancaran Piutang": { href: "/pembayaran", label: "Tagih Piutang" },
            "Kas Runway": { href: "/keuangan", label: "Arus Kas" },
            "Ketahanan Kas (Runway)": { href: "/keuangan", label: "Arus Kas" },
          };
          const target = linkMap[c.name];

          return (
            <div key={c.name}>
              <div className="flex items-center justify-between mb-1">
                <div>
                  <span className="text-xs font-semibold">{c.name}</span>
                  <span className="text-[10px] text-[hsl(var(--muted-fg))] ml-1">
                    ({typeof c.weight === "number" ? `${c.weight}%` : c.weight})
                  </span>
                </div>
                <span
                  className={`text-xs font-bold ${
                    c.score >= 80 ? "text-emerald-600" : c.score >= 60 ? "text-amber-600" : "text-red-600"
                  }`}
                >
                  {c.score}/100
                </span>
              </div>
              <div className="h-2 rounded-full bg-[hsl(var(--muted))] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    c.score >= 80 ? "bg-emerald-500" : c.score >= 60 ? "bg-amber-500" : "bg-red-500"
                  }`}
                  style={{ width: `${c.score}%` }}
                />
              </div>
              <div className="flex items-center justify-between mt-1">
                <p className="text-[10px] text-[hsl(var(--muted-fg))] truncate">{c.detail}</p>
                {target && (
                  <Link
                    href={target.href}
                    className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 ml-2"
                  >
                    {target.label} →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// H1: Kas + Uang Aman (Prive) Card & Modal
// ============================================================

function RecordPriveModal({
  onClose,
  safeAmount,
  availableCash,
}: {
  onClose: () => void;
  safeAmount: number;
  availableCash: number;
}) {
  const addExpense = useStore((s) => s.addExpense);
  const addToast = useStore((s) => s.addToast);
  const [amount, setAmount] = useState(safeAmount > 0 ? safeAmount : 0);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const exceedsCash = amount > availableCash;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (amount <= 0) {
      addToast("Nominal penarikan harus lebih dari 0", "error");
      return;
    }
    if (amount > availableCash) {
      addToast(
        `Kas usaha tidak mencukupi (tersedia ${formatRp(Math.max(0, availableCash))}).`,
        "error"
      );
      return;
    }
    addExpense({
      categoryId: "cat-prive",
      amount,
      date,
      paid: true,
      isPrive: true,
      note: note.trim() || "Pengambilan uang pribadi pemilik (Prive)",
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-3">
          <h3 className="font-bold text-base text-[hsl(var(--foreground))]">Catat Pengambilan Uang Pribadi</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]">
            <span className="text-xl">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs space-y-1">
            <div>
              Kas usaha tersedia: <strong>{formatRp(availableCash)}</strong> · Uang aman ditarik: <strong>{formatRp(safeAmount)}</strong>.
            </div>
            <div>
              Penarikan ini otomatis dicatat ke pos <strong>Prive</strong> (tidak mengurangi laba operasional).
            </div>
          </div>
          {exceedsCash && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs">
              Nominal melebihi Kas Usaha tersedia ({formatRp(Math.max(0, availableCash))}).
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[hsl(var(--foreground))]">Tanggal Penarikan</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--card))] text-xs font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[hsl(var(--foreground))]">Nominal yang Diambil (Rp)</label>
            <NumberInput
              min={1000}
              step={10000}
              value={amount}
              onChange={setAmount}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--card))] text-sm font-bold text-[hsl(var(--foreground))]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[hsl(var(--foreground))]">Catatan (Opsional)</label>
            <input
              type="text"
              placeholder="Contoh: Keperluan pribadi / belanja rumah"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--card))] text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[hsl(var(--border))]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              Simpan Penarikan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SafeWithdrawCard({ now }: { now: number }) {
  const rawOrders = useStore((s) => s.orders);
  const rawExpenses = useStore((s) => s.expenses);
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();
  const activeTenantId = useStore((s) => s.activeTenantId);
  const orders = useMemo(
    () => rawOrders.filter((o) => o.tenantId === activeTenantId),
    [rawOrders, activeTenantId]
  );
  const expenses = useMemo(
    () => rawExpenses.filter((e) => e.tenantId === activeTenantId),
    [rawExpenses, activeTenantId]
  );
  const [showPriveModal, setShowPriveModal] = useState(false);
  const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
  const monthlyFixedCosts = useMemo(
    () => (activeTenant?.businessSettings?.fixedCosts ?? []).reduce((s, fc) => s + fc.amount, 0),
    [activeTenant]
  );

  const data = useMemo(() => {
    return calcCashPosition(orders, expenses, now, initialCash, monthlyFixedCosts);
  }, [orders, expenses, now, initialCash, monthlyFixedCosts]);

  return (
    <>
      <div className={`card flex flex-col justify-between ${data.uangAman === 0 && data.kasEst <= data.totalReserved ? "border-amber-200 dark:border-amber-800/60" : ""}`}>
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className={`w-5 h-5 ${data.uangAman > 0 ? "text-emerald-500" : "text-amber-500"}`} />
            <div>
              <p className="text-sm font-bold leading-tight">Batas Aman Tarik Laba</p>
              <p className="text-[11px] text-[hsl(var(--muted-fg))]">Dana pribadi yang aman ditarik agar usaha tetap lancar</p>
            </div>
            <Link href="/keuangan" className="ml-auto text-xs text-[hsl(var(--muted-fg))] hover:text-blue-500 flex items-center gap-0.5">
              Detail <ChevronDown className="w-3 h-3 rotate-[-90deg]" />
            </Link>
          </div>
          <p className={`text-2xl font-black mb-3 ${data.uangAman > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
            {formatRp(data.uangAman)}
          </p>
          {data.uangAman === 0 && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/25 text-amber-800 dark:text-amber-300 text-xs mb-3">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>Kas usaha masih ditahan untuk menjaga modal kerja, kewajiban, dan cadangan operasional toko.</span>
            </div>
          )}
          <div className="space-y-1.5 text-xs border-t border-[hsl(var(--border))] pt-2.5">
            <div className="flex justify-between text-[hsl(var(--muted-fg))]">
              <span>Kas Usaha Tersedia</span>
              <span className="font-bold text-[hsl(var(--foreground))]">{formatRp(data.kasEst)}</span>
            </div>
            <div className="flex justify-between text-[hsl(var(--muted-fg))]">
              <span>(−) Modal Awal Ditahan</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">−{formatRp(data.protectedCapital)}</span>
            </div>
            <div className="flex justify-between text-[hsl(var(--muted-fg))]">
              <span>(−) Utang Usaha 30 Hari</span>
              <span className="font-semibold text-red-500">−{formatRp(data.upcomingDebt)}</span>
            </div>
            <div className="flex justify-between text-[hsl(var(--muted-fg))]">
              <span className="flex items-center gap-1">
                (−) Biaya Tetap Bulanan
                <Link href="/pengaturan" className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-semibold">
                  Atur
                </Link>
              </span>
              <span className="font-semibold text-red-500">−{formatRp(data.fixedCosts30)}</span>
            </div>
            <div className="flex justify-between text-[hsl(var(--muted-fg))]">
              <span>(−) Cadangan Darurat (10% Omzet)</span>
              <span className="font-semibold text-amber-600">−{formatRp(data.cadangan)}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[hsl(var(--border))]">
          <button
            onClick={() => setShowPriveModal(true)}
            className="w-full py-2 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Banknote className="w-4 h-4" /> Catat Pengambilan Uang Pribadi
          </button>
        </div>
      </div>

      {showPriveModal && (
        <RecordPriveModal
          onClose={() => setShowPriveModal(false)}
          safeAmount={data.uangAman}
          availableCash={data.kasEst}
        />
      )}
    </>
  );
}

// ============================================================
// Main Dashboard Page
// ============================================================

export default function DashboardPage() {
  const user = useCurrentUser();
  const rawOrders = useStore((s) => s.orders);
  const rawPurchases = useStore((s) => s.purchases);
  const rawExpenses = useStore((s) => s.expenses);
  const rawProducts = useStore((s) => s.products);
  const expenseCategories = useStore((s) => s.expenseCategories);
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();
  const activeTenantId = useStore((s) => s.activeTenantId);
  const orders = useMemo(
    () => rawOrders.filter((o) => o.tenantId === activeTenantId),
    [rawOrders, activeTenantId]
  );
  const purchases = useMemo(
    () => rawPurchases.filter((p) => p.tenantId === activeTenantId),
    [rawPurchases, activeTenantId]
  );
  const expenses = useMemo(
    () => rawExpenses.filter((e) => e.tenantId === activeTenantId),
    [rawExpenses, activeTenantId]
  );
  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );
  const [period, setPeriod] = useState<Period>("monthly");
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const kpi = calcKpi(orders, purchases, period, expenses, products, expenseCategories);
  const monthlyFixedCosts = useMemo(
    () => (activeTenant?.businessSettings?.fixedCosts ?? []).reduce((s, fc) => s + fc.amount, 0),
    [activeTenant]
  );
  const cashPos = useMemo(
    () =>
      calcCashPosition(
        orders,
        expenses,
        now ?? 0,
        activeTenant?.businessSettings?.initialCash ?? 0,
        monthlyFixedCosts
      ),
    [orders, expenses, now, activeTenant, monthlyFixedCosts]
  );
  const isOwner = user?.isOwner ?? false;
  const [chartsOpen, setChartsOpen] = useState(true);

  const PERIODS: { key: Period; label: string }[] = [
    { key: "daily", label: "Hari Ini" },
    { key: "weekly", label: "Minggu Ini" },
    { key: "monthly", label: "Bulan Ini" },
  ];
  const activePeriodLabel = PERIODS.find((item) => item.key === period)?.label ?? "Periode ini";
  const revenueChange = kpi.pctRevenue;
  const revenueSummary = revenueChange > 0
    ? `Omzet naik ${revenueChange}% dibanding periode sebelumnya.`
    : revenueChange < 0
      ? `Omzet turun ${Math.abs(revenueChange)}% dibanding periode sebelumnya.`
      : "Omzet tercatat sama dengan periode sebelumnya.";

  return (
    <DashboardLayout
      title={`Selamat datang, ${user?.name ?? "—"}`}
      subtitle={isOwner ? "Ringkasan performa bisnis Anda" : "Ringkasan aktivitas Anda"}
    >
      {/* Strategy Playbook / Quest Board (Owner only, always at top) */}
      {isOwner && (
        <div className="mb-5">
          <StrategyPlaybookCard now={now ?? 0} />
        </div>
      )}

      {/* Period Toggle (Owner only) */}
      {isOwner && (
        <div className="flex items-center gap-1 mb-5 p-1 bg-[hsl(var(--muted))] rounded-xl w-fit">
          {PERIODS.map((p) => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                period === p.key
                  ? "bg-[hsl(var(--card))] shadow text-[hsl(var(--foreground))]"
                  : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
              }`}>
              {p.label}
            </button>
          ))}
        </div>
      )}

      {/* Owner Dashboard */}
      {isOwner && (
        <div className="space-y-5">
          <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-blue-200 bg-gradient-to-r from-blue-50/80 to-[hsl(var(--card))] dark:border-blue-900/50 dark:from-blue-950/30">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 shrink-0">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold">Ringkasan {activePeriodLabel.toLowerCase()}</h2>
                <p className="text-sm text-[hsl(var(--foreground))] mt-1">
                  {kpi.netProfit >= 0
                    ? `Laba bersih usahamu ${formatRp(kpi.netProfit)}.`
                    : `Usahamu masih mencatat rugi ${formatRp(Math.abs(kpi.netProfit))}.`}
                  {" "}{revenueSummary}
                </p>
                {kpi.netProfit < 0 && (
                  <p className="text-xs text-[hsl(var(--muted-fg))] mt-1">
                    Tidak apa-apa, mulai dengan memeriksa penjualan dan pengeluaran untuk mencari langkah perbaikan.
                  </p>
                )}
              </div>
            </div>

            {/* Kas Usaha Tersedia Highlight */}
            <Link
              href="/keuangan"
              className="shrink-0 px-4 py-3 rounded-xl bg-[hsl(var(--card))] border border-blue-200 dark:border-blue-800/70 hover:border-blue-400 transition-colors flex items-center gap-3 shadow-2xs"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-[hsl(var(--muted-fg))]">
                  Kas Usaha Tersedia
                </div>
                <div className={`text-lg font-black leading-tight ${cashPos.kasEst > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                  {formatRp(cashPos.kasEst)}
                </div>
              </div>
            </Link>
          </div>

          {/* Four key business figures */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Omzet"
              value={kpi.revenue}
              isCurrency
              pct={kpi.pctRevenue}
              icon={<Wallet className="w-5 h-5" />}
              color="blue"
            />
            <KpiCard
              label="Laba Bersih"
              value={kpi.netProfit}
              isCurrency
              pct={kpi.pctNetProfit}
              icon={<TrendingUp className="w-5 h-5" />}
              color="green"
            />
            <KpiCard
              label="Pengeluaran"
              value={kpi.expense}
              isCurrency
              pct={kpi.pctExpense}
              icon={<CreditCard className="w-5 h-5" />}
              color="red"
            />
            <KpiCard
              label="Jumlah Pesanan"
              value={kpi.orderCount}
              pct={kpi.pctOrders}
              icon={<ShoppingCart className="w-5 h-5" />}
              color="purple"
            />
          </div>

          {/* H1: Kas + Uang Aman + H2: Skor Kesehatan */}
          {now !== null && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <SafeWithdrawCard now={now} />
                <div className="lg:col-span-2">
                  <HealthScoreCard now={now} />
                </div>
              </div>
              <AlertPanel now={now} />
            </>
          )}

          <section className="card space-y-4" aria-labelledby="dashboard-charts-title">
            <button
              type="button"
              className="w-full flex items-center justify-between gap-3 text-left"
              aria-expanded={chartsOpen}
              aria-controls="dashboard-charts-content"
              onClick={() => setChartsOpen((open) => !open)}
            >
              <span>
                <span id="dashboard-charts-title" className="block font-semibold text-sm">
                  Grafik usaha
                </span>
                <span className="block text-xs text-[hsl(var(--muted-fg))] mt-1">
                  Tren penjualan 30 hari dan produk terlaris
                </span>
              </span>
              {chartsOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
            </button>
            {chartsOpen && (
              <div id="dashboard-charts-content" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <SalesLineChart />
                </div>
                <div>
                  <TopProductsChart />
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Employee Dashboard */}
      {!isOwner && <EmployeeWidgets />}
    </DashboardLayout>
  );
}
