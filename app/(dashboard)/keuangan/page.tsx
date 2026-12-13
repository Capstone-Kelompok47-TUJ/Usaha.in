"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageIntro } from "@/components/ui/PageIntro";
import { Hint } from "@/components/ui/Hint";
import { usePermission } from "@/hooks/usePermission";
import { useStore } from "@/lib/store";
import { formatRp, calcCashPosition, calcTotalReceivables } from "@/lib/finance";
import { redirect } from "next/navigation";
import { useState, useMemo } from "react";
import { TrendingUp, TrendingDown, CheckCircle2, AlertTriangle, Scale } from "lucide-react";

// ============================================================
// Types & Constants
// ============================================================

type Period = "daily" | "weekly" | "monthly";
type Tab = "labarugi" | "neraca" | "aruskas";

// ============================================================
// Helpers
// ============================================================

function getPeriodStart(period: Period): Date {
  const now = new Date();
  if (period === "daily") {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (period === "weekly") {
    const d = new Date(now);
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d;
  } else {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
}

function inPeriod(dateStr: string, period: Period): boolean {
  return new Date(dateStr) >= getPeriodStart(period);
}

// ============================================================
// Row component
// ============================================================

function FinRow({
  label, value, sub, indent, bold, highlight, separator,
}: {
  label: string; value: string | number; sub?: string;
  indent?: boolean; bold?: boolean; highlight?: "pos" | "neg" | "neutral";
  separator?: boolean;
}) {
  const valStr = typeof value === "number" ? formatRp(value) : value;
  return (
    <>
      {separator && <div className="h-px bg-[hsl(var(--border))] my-1" />}
      <div className={`flex items-center justify-between py-2 ${indent ? "pl-5" : ""}`}>
        <div>
          <p className={`text-sm ${bold ? "font-bold" : "font-medium"} ${indent ? "text-[hsl(var(--muted-fg))]" : ""}`}>{label}</p>
          {sub && <p className="text-xs text-[hsl(var(--muted-fg))]">{sub}</p>}
        </div>
        <span className={`text-sm ${bold ? "font-bold text-base" : "font-medium"} ${
          highlight === "pos" ? "text-emerald-600 dark:text-emerald-400"
          : highlight === "neg" ? "text-red-600 dark:text-red-400"
          : ""
        }`}>
          {valStr}
        </span>
      </div>
    </>
  );
}

// ============================================================
// Main Page
// ============================================================

export default function KeuanganPage() {
  const { canView } = usePermission("laporan_keuangan");
  const rawOrders = useStore((s) => s.orders);
  const rawExpenses = useStore((s) => s.expenses);
  const rawProducts = useStore((s) => s.products);
  const allRawMaterials = useStore((s) => s.rawMaterials);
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
  const rawMaterials = useMemo(
    () => (allRawMaterials ?? []).filter((m) => m.tenantId === activeTenantId),
    [allRawMaterials, activeTenantId]
  );
  const expenseCategories = useStore((s) => s.expenseCategories);

  const [period, setPeriod] = useState<Period>("monthly");
  const [tab, setTab] = useState<Tab>("labarugi");

  const PERIODS: { key: Period; label: string }[] = [
    { key: "daily", label: "Hari Ini" },
    { key: "weekly", label: "Minggu Ini" },
    { key: "monthly", label: "Bulan Ini" },
  ];

  // ---- Computed Data ----
  const data = useMemo(() => {
    const periodOrders = orders.filter((o) => !o.voided && inPeriod(o.date, period));
    const paidOrders = periodOrders.filter((o) => o.paymentStatus === "lunas");
    const periodExpenses = expenses.filter((e) => !e.isPrive && inPeriod(e.date, period));
    const periodPrive = expenses.filter((e) => e.isPrive && inPeriod(e.date, period));

    // Helper: get group from category
    const getGroup = (categoryId: string) =>
      expenseCategories.find((c) => c.id === categoryId)?.group ?? "other";

    // G2: Laba/Rugi
    const revenue = paidOrders.reduce((s, o) => s + o.subtotal, 0);
    const totalDiscount = paidOrders.reduce((s, o) => s + (o.discount ?? 0), 0);
    const netRevenue = revenue - totalDiscount;

    // HPP: pakai cogsUnit jika ada, fallback avgCost produk
    const cogs = paidOrders.reduce((s, o) => {
      return s + o.items.reduce((ss, item) => {
        const cogs = item.cogsUnit ?? products.find((p) => p.id === item.productId)?.avgCost ?? 0;
        return ss + cogs * item.qty;
      }, 0);
    }, 0);
    const grossProfit = netRevenue - cogs;

    // Beban berdasarkan grup expense
    const sellingExpense = periodExpenses
      .filter((e) => getGroup(e.categoryId) === "selling")
      .reduce((s, e) => s + e.amount, 0);
    const sellingFromOrders = paidOrders.reduce((s, o) => s + o.adminFee + o.shippingCost, 0);
    const totalSelling = sellingExpense + sellingFromOrders;

    const operatingExpense = periodExpenses
      .filter((e) => getGroup(e.categoryId) === "operating")
      .reduce((s, e) => s + e.amount, 0);
    const otherExpense = periodExpenses
      .filter((e) => getGroup(e.categoryId) === "other")
      .reduce((s, e) => s + e.amount, 0);

    const netProfit = grossProfit - totalSelling - operatingExpense - otherExpense;
    const margin = netRevenue > 0 ? Math.round((netProfit / netRevenue) * 100) : 0;

    // G3: Neraca (semua data, termasuk Saldo Awal & Biaya Tetap dari Pengaturan Usaha)
    const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
    const initialReceivable = activeTenant?.businessSettings?.initialReceivable ?? 0;
    const initialPayable = activeTenant?.businessSettings?.initialPayable ?? 0;
    const monthlyFixedCosts = (activeTenant?.businessSettings?.fixedCosts ?? []).reduce(
      (s, fc) => s + fc.amount,
      0
    );
    const { kasEst: kasEstimate, uangAman } = calcCashPosition(
      orders,
      expenses,
      Date.now(),
      initialCash,
      monthlyFixedCosts
    );
    const piutang = initialReceivable + calcTotalReceivables(orders);
    const persediaanProduk = products.reduce((s, p) => {
      const cost = p.avgCost ?? p.buyPrice;
      return s + Math.max(0, p.stock) * cost;
    }, 0);
    const persediaanStokBahan = rawMaterials.reduce(
      (s, m) => s + Math.max(0, m.stock) * (m.avgCost || 0),
      0
    );
    const persediaan = persediaanProduk + persediaanStokBahan;
    const totalAset = kasEstimate + piutang + persediaan;
    const utangUsaha =
      initialPayable +
      expenses.filter((e) => !e.isPrive && !e.paid).reduce((s, e) => s + e.amount, 0);
    const ekuitas = totalAset - utangUsaha;
    const isBalanced = Math.abs(totalAset - (utangUsaha + ekuitas)) < 1;

    // G4: Arus Kas (termasuk pembayaran penuh & cicilan DP dalam periode)
    const kasMasukLunas = paidOrders.reduce(
      (s, o) => s + Math.max(0, o.subtotal - (o.discount ?? 0) - o.adminFee - o.shippingCost),
      0
    );
    const kasMasukCicilan = orders
      .filter((o) => !o.voided && o.paymentStatus === "sebagian" && o.payments && o.payments.length > 0)
      .reduce(
        (s, o) =>
          s +
          (o.payments ?? [])
            .filter((pay) => inPeriod(pay.date, period))
            .reduce((ps, pay) => ps + pay.amount, 0),
        0
      );
    const kasmasuk = kasMasukLunas + kasMasukCicilan;
    const kaskeluar = periodExpenses.filter((e) => e.paid).reduce((s, e) => s + e.amount, 0);
    const kasPrive = periodPrive.reduce((s, e) => s + e.amount, 0);
    const saldoBersih = kasmasuk - kaskeluar - kasPrive;

    return {
      revenue, totalDiscount, netRevenue, cogs, grossProfit,
      totalSelling, operatingExpense, otherExpense, netProfit, margin,
      initialCash, kasEstimate, uangAman, piutang, persediaan, totalAset, utangUsaha, ekuitas, isBalanced,
      kasmasuk, kaskeluar, kasPrive, saldoBersih,
    };
  }, [orders, expenses, expenseCategories, products, rawMaterials, activeTenant, period]);

  return (
    <DashboardLayout
      title="Laporan Keuangan"
      subtitle="Laba/Rugi · Posisi Keuangan · Arus Kas"
      requiredModule="laporan_keuangan"
    >
      {/* Page Intro with Help Tips */}
      <PageIntro
        title="Laporan Keuangan"
        description="Ringkasan performa finansial tokomu: Laba/Rugi dari penjualan, Posisi Keuangan (Neraca aset vs utang), dan Arus Kas nyata yang masuk dan keluar."
        helpTips={[
          {
            title: "Laporan Laba/Rugi",
            description: "Menghitung laba kotor dari omzet dikurangi modal pokok barang (HPP), lalu dikurangi biaya operasional untuk menghasilkan laba bersih toko.",
          },
          {
            title: "Posisi Keuangan (Neraca)",
            description: "Memantau keseimbangan antara total aset (kas toko + tagihan piutang + stok barang) dengan utang usaha dan ekuitas usahamu.",
          },
          {
            title: "Uang Masuk & Keluar (Arus Kas)",
            description: "Menampilkan arus perpindahan uang tunai nyata yang masuk dari pesanan lunas dan uang kas yang keluar untuk belanja serta prive.",
          },
        ]}
      />

      {/* Period + Tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1 p-1 bg-[hsl(var(--muted))] rounded-xl">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${period === p.key ? "bg-[hsl(var(--card))] shadow-xs text-[hsl(var(--foreground))]" : "text-[hsl(var(--muted-fg))]"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 p-1 bg-[hsl(var(--muted))] rounded-xl">
          {([
            { key: "labarugi", label: "Laba/Rugi" },
            { key: "neraca", label: "Posisi Keuangan (Neraca)" },
            { key: "aruskas", label: "Uang Masuk & Keluar (Arus Kas)" },
          ] as { key: Tab; label: string }[]).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${tab === t.key ? "bg-[hsl(var(--card))] shadow-xs text-[hsl(var(--foreground))]" : "text-[hsl(var(--muted-fg))]"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5">
        {/* ---- Tab Content ---- */}
        <div className="card">
          {/* G2: Laba/Rugi */}
          {tab === "labarugi" && (
            <>
              <div className="flex items-center gap-2 mb-4">
                <h3 className="font-bold text-sm text-[hsl(var(--foreground))]">Laporan Laba/Rugi</h3>
                <Hint term="laba_bersih" />
              </div>
              <FinRow label="Pendapatan Penjualan" value={data.revenue} highlight="pos" />
              {data.totalDiscount > 0 && (
                <FinRow label="(-) Diskon & Retur" value={`−${formatRp(data.totalDiscount)}`} indent highlight="neg" />
              )}
              <FinRow label="= Pendapatan Bersih" value={data.netRevenue} bold separator />
              <FinRow label="(-) HPP (Harga Pokok Penjualan)" value={data.cogs > 0 ? `−${formatRp(data.cogs)}` : formatRp(0)} sub="Berdasarkan modal per barang (avg cost)" indent highlight="neg" />
              <FinRow label="= Laba Kotor" value={data.grossProfit} bold separator
                highlight={data.grossProfit >= 0 ? "pos" : "neg"} />
              <FinRow label="(-) Beban Penjualan" value={data.totalSelling > 0 ? `−${formatRp(data.totalSelling)}` : formatRp(0)}
                sub="Potongan marketplace + ongkir + beban penjualan lain" indent highlight="neg" />
              <FinRow label="(-) Beban Operasional" value={data.operatingExpense > 0 ? `−${formatRp(data.operatingExpense)}` : formatRp(0)}
                sub="Gaji, sewa, utilitas, dll." indent highlight="neg" />
              {data.otherExpense > 0 && (
                <FinRow label="(-) Beban Lain-lain" value={`−${formatRp(data.otherExpense)}`} indent highlight="neg" />
              )}
              <div className="mt-4 pt-4 border-t-2 border-[hsl(var(--border))] flex items-center justify-between">
                <span className="font-bold text-base">Laba Bersih</span>
                <div className="flex items-center gap-2">
                  {data.netProfit >= 0
                    ? <TrendingUp className="w-5 h-5 text-emerald-500" />
                    : <TrendingDown className="w-5 h-5 text-red-500" />}
                  <span className={`text-xl font-black ${data.netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {formatRp(data.netProfit)}
                  </span>
                </div>
              </div>
              {data.netRevenue > 0 && (
                <p className="text-xs text-[hsl(var(--muted-fg))] mt-1.5">
                  Margin bersih: <span className={`font-bold ${data.margin >= 20 ? "text-emerald-600" : data.margin >= 10 ? "text-amber-600" : "text-red-600"}`}>{data.margin}%</span>
                </p>
              )}
            </>
          )}

          {/* G3: Neraca */}
          {tab === "neraca" && (
            <>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm">Posisi Keuangan (Neraca)</h3>
                {data.isBalanced
                  ? <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/40"><CheckCircle2 className="w-3.5 h-3.5" /> Seimbang</span>
                  : <span className="flex items-center gap-1 text-xs font-bold text-amber-600 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/40"><AlertTriangle className="w-3.5 h-3.5" /> Perlu Penyesuaian</span>
                }
              </div>

              <p className="text-xs font-bold text-[hsl(var(--muted-fg))] uppercase tracking-wider mb-2">ASET (HARTA)</p>
              <FinRow label="Kas Usaha" value={data.kasEstimate} indent highlight={data.kasEstimate >= 0 ? "pos" : "neg"} />
              <FinRow label="Tagihan Belum Dibayar (Piutang)" value={data.piutang} indent />
              <FinRow label="Persediaan Barang (Stok)" value={data.persediaan} sub="Kuantitas stok × modal per barang" indent />
              <FinRow label="Total Aset" value={data.totalAset} bold separator highlight="pos" />

              <p className="text-xs font-bold text-[hsl(var(--muted-fg))] uppercase tracking-wider mt-4 mb-2">LIABILITAS (KEWAJIBAN)</p>
              <FinRow label="Utang yang Harus Dibayar" value={data.utangUsaha} indent highlight={data.utangUsaha > 0 ? "neg" : "neutral"} />
              <FinRow label="Total Liabilitas" value={data.utangUsaha} bold separator highlight="neg" />

              <p className="text-xs font-bold text-[hsl(var(--muted-fg))] uppercase tracking-wider mt-4 mb-2">EKUITAS (MODAL BERSIH)</p>
              <FinRow label="Modal Bersih Pemilik Usaha" value={data.ekuitas} indent highlight={data.ekuitas >= 0 ? "pos" : "neg"} />
              <FinRow label="Total Ekuitas" value={data.ekuitas} bold separator highlight={data.ekuitas >= 0 ? "pos" : "neg"} />

              <div className="mt-4 pt-3 border-t-2 border-[hsl(var(--border))] flex items-center justify-between">
                <span className="font-bold">Total Liabilitas + Ekuitas</span>
                <span className="font-bold text-base">{formatRp(data.utangUsaha + data.ekuitas)}</span>
              </div>
            </>
          )}

          {/* G4: Arus Kas */}
          {tab === "aruskas" && (
            <>
              <h3 className="font-bold text-sm mb-4">Arus Kas (Uang Masuk & Keluar)</h3>
              <p className="text-xs font-bold text-[hsl(var(--muted-fg))] uppercase tracking-wider mb-2">UANG MASUK</p>
              <FinRow label="Penerimaan dari Penjualan" value={data.kasmasuk} indent highlight="pos" sub="Pendapatan bersih yang sudah diterima" />
              <FinRow label="Total Uang Masuk" value={data.kasmasuk} bold separator highlight="pos" />

              <p className="text-xs font-bold text-[hsl(var(--muted-fg))] uppercase tracking-wider mt-4 mb-2">UANG KELUAR</p>
              <FinRow label="Pengeluaran Operasional (Lunas)" value={data.kaskeluar > 0 ? `−${formatRp(data.kaskeluar)}` : formatRp(0)} indent highlight="neg" />
              {data.kasPrive > 0 && (
                <FinRow label="Prive (Pengambilan Pribadi Pemilik)" value={`−${formatRp(data.kasPrive)}`} indent highlight="neg" />
              )}
              <FinRow label="Total Uang Keluar" value={(data.kaskeluar + data.kasPrive) > 0 ? `−${formatRp(data.kaskeluar + data.kasPrive)}` : formatRp(0)} bold separator highlight="neg" />

              <div className="mt-4 pt-4 border-t-2 border-[hsl(var(--border))] space-y-2">
                <div className="flex items-center justify-between text-xs text-[hsl(var(--muted-fg))]">
                  <span>Perubahan Kas Periode Ini</span>
                  <span className={`font-bold ${data.saldoBersih >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {data.saldoBersih >= 0 ? "+" : ""}{formatRp(data.saldoBersih)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[hsl(var(--muted-fg))]">
                  <span>Kas Awal (Modal Awal)</span>
                  <span className="font-semibold text-[hsl(var(--foreground))]">{formatRp(data.initialCash)}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[hsl(var(--border))]">
                  <span className="font-bold text-base">Kas Usaha Tersedia Saat Ini</span>
                  <span className={`text-xl font-black ${data.kasEstimate >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {formatRp(data.kasEstimate)}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ---- Side: Quick KPI & Action ---- */}
        <div className="space-y-4">
          {/* Quick KPI */}
          <div className="card">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-500" /> KPI Cepat
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between pb-2 border-b border-[hsl(var(--border))]">
                <span className="text-[hsl(var(--muted-fg))] font-semibold">Kas Usaha Tersedia</span>
                <span className={`font-black ${data.kasEstimate > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                  {formatRp(data.kasEstimate)}
                </span>
              </div>
              <div className="flex justify-between pb-2 border-b border-[hsl(var(--border))]">
                <span className="text-[hsl(var(--muted-fg))]">Batas Aman Diambil</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">
                  {formatRp(data.uangAman)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[hsl(var(--muted-fg))]">Laba Kotor</span>
                <span className={`font-bold ${data.grossProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{formatRp(data.grossProfit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[hsl(var(--muted-fg))]">Margin Kotor</span>
                <span className="font-bold">
                  {data.netRevenue > 0 ? `${Math.round((data.grossProfit / data.netRevenue) * 100)}%` : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[hsl(var(--muted-fg))]">Piutang</span>
                <span className="font-bold text-amber-600">{formatRp(data.piutang)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[hsl(var(--muted-fg))]">Nilai Persediaan</span>
                <span className="font-bold text-blue-600">{formatRp(data.persediaan)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
