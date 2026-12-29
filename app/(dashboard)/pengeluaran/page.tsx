"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageIntro } from "@/components/ui/PageIntro";
import { EmptyState } from "@/components/ui/EmptyState";
import { Hint } from "@/components/ui/Hint";
import { NumberInput } from "@/components/ui/NumberInput";
import { usePermission } from "@/hooks/usePermission";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useStore } from "@/lib/store";
import { formatRp, formatDate, calcCashPosition } from "@/lib/finance";
import { findUnitFamily } from "@/lib/units";
import { redirect } from "next/navigation";
import { useState, useMemo } from "react";
import type { ExpenseItem, Product, RawMaterial } from "@/types";
import {
  Plus, X, AlertTriangle, CheckCircle2, Clock,
  TrendingDown, Wallet, CreditCard, Crown, Package, Boxes,
} from "lucide-react";

type DraftExpenseItem = ExpenseItem & { isCustomUnit?: boolean };

const STOCK_UNIT_GROUPS = [
  {
    label: "Satuan Hitungan / Umum",
    options: [
      { value: "pcs", label: "pcs (buah/biji)" },
      { value: "pasang", label: "pasang" },
      { value: "set", label: "set" },
      { value: "pack", label: "pack / bungkus" },
      { value: "box", label: "box / dus" },
      { value: "botol", label: "botol" },
      { value: "kaleng", label: "kaleng" },
      { value: "sachet", label: "sachet" },
      { value: "butir", label: "butir" },
      { value: "lusin", label: "lusin (12 pcs)" },
      { value: "kodi", label: "kodi (20 pcs)" },
    ],
  },
  {
    label: "Satuan Berat",
    options: [
      { value: "gram", label: "gram (g)" },
      { value: "kg", label: "kg" },
      { value: "ons", label: "ons" },
    ],
  },
  {
    label: "Satuan Cairan / Volume",
    options: [
      { value: "ml", label: "ml / cc" },
      { value: "liter", label: "liter (L)" },
    ],
  },
  {
    label: "Satuan Panjang & Bahan",
    options: [
      { value: "roll", label: "roll / gulung" },
      { value: "meter", label: "meter (m)" },
      { value: "cm", label: "cm" },
      { value: "yard", label: "yard" },
      { value: "lembar", label: "lembar" },
    ],
  },
] as const;

const PRESET_STOCK_UNITS = new Set<string>(
  STOCK_UNIT_GROUPS.flatMap((g) => g.options.map((o) => o.value))
);

// ============================================================
// Helpers
// ============================================================

function daysDiff(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
}

function BudgetIndicator({ used, limit }: { used: number; limit: number }) {
  const pct = limit > 0 ? Math.min((used / limit) * 100, 120) : 0;
  const remaining = Math.max(0, limit - used);
  const color =
    pct < 80 ? "bg-emerald-500" : pct <= 100 ? "bg-amber-500" : "bg-red-500";
  const textColor =
    pct < 80 ? "text-emerald-600 dark:text-emerald-400"
      : pct <= 100 ? "text-amber-600 dark:text-amber-400"
      : "text-red-600 dark:text-red-400";
  return (
    <div className="mt-1.5">
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-[hsl(var(--muted-fg))]">Terpakai bulan ini</span>
        <span className={`font-semibold ${textColor}`}>
          {formatRp(used)} / {formatRp(limit)} ({Math.round(pct)}%)
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[hsl(var(--muted))] overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <p className={`text-[11px] mt-1 font-medium ${textColor}`}>
        {used >= limit ? `Batas terlampaui ${formatRp(used - limit)}` : `Sisa batas ${formatRp(remaining)}`}
      </p>
      {pct > 100 && (
        <p className="text-[10px] text-red-500 mt-1 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> Melebihi batas anggaran
        </p>
      )}
    </div>
  );
}

const BULK_PACKAGING_UNITS = new Set([
  "pack", "box", "botol", "kaleng", "sachet", "roll",
  "dus", "karton", "sak", "ikat", "tabung", "jerigen",
]);

/**
 * Cek kecocokan satuan beli stok dengan stok/resep produk yang ada,
 * serta ingatkan jika user memilih satuan kemasan curah (pack/box/roll/dll).
 */
function getStockUnitWarning(params: {
  itemName?: string;
  unit?: string;
  isKemasan: boolean;
  rawMaterials: RawMaterial[];
  products: Product[];
}): string | null {
  const cleanUnit = (params.unit ?? "").trim();
  const unitKey = cleanUnit.toLowerCase();
  if (!unitKey) return null;

  const cleanName = (params.itemName ?? "").trim().toLowerCase();
  if (cleanName) {
    const matchedMat = params.rawMaterials.find((m) =>
      params.isKemasan
        ? m.category === "kemasan" && m.name.trim().toLowerCase() === cleanName
        : m.category !== "kemasan" && m.name.trim().toLowerCase() === cleanName
    );

    if (matchedMat) {
      const existingUnit = (matchedMat.unit ?? "").trim();
      if (existingUnit && existingUnit.toLowerCase() !== unitKey) {
        return `Stok "${matchedMat.name}" sudah tercatat dengan satuan "${existingUnit}". Gunakan satuan yang sama agar total stok dan modal rata-rata tidak tercampur.`;
      }

      for (const prod of params.products) {
        const recipeItem = prod.recipe?.find((r) => r.materialId === matchedMat.id);
        if (!recipeItem) continue;
        const recipeUnit = (recipeItem.unit ?? "").trim();
        const selectedFamily = findUnitFamily(cleanUnit);
        const recipeFamily = findUnitFamily(recipeUnit);
        const compatible =
          recipeUnit.toLowerCase() === unitKey ||
          (selectedFamily !== null && recipeFamily !== null && selectedFamily.id === recipeFamily.id);
        if (!compatible) {
          return `Produk "${prod.name}" memakai bahan ini dalam satuan "${recipeUnit}". Pilih satuan yang sama atau kompatibel saat pembuatan produk.`;
        }
      }
    }
  }

  if (BULK_PACKAGING_UNITS.has(unitKey) || (!findUnitFamily(cleanUnit) && unitKey !== "lembar")) {
    return `Pastikan satuan "${cleanUnit}" memang akan dipakai saat pembuatan produk. Jika di resep nanti memakai pcs/gram/ml, ubah Satuan ke pcs/gram/ml dan isi jumlah isinya di kolom Isi / Kemasan.`;
  }

  return null;
}

function StockUnitWarningBanner() {
  return (
    <div
      role="note"
      className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2"
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
      <p className="leading-relaxed">
        <strong>Perhatian Satuan:</strong> Pilih <strong>satuan yang akan dipakai saat pembuatan produk</strong> (mis. <span className="font-mono font-semibold">gram</span>/<span className="font-mono font-semibold">kg</span>, <span className="font-mono font-semibold">ml</span>/<span className="font-mono font-semibold">liter</span>, atau <span className="font-mono font-semibold">pcs</span>). Jika beli per pack/dus/ikat, isi jumlah kemasannya di <strong>Jumlah Beli</strong>, jumlah isinya di <strong>Isi / Kemasan</strong>, lalu pilih satuan ecerannya.
      </p>
    </div>
  );
}

function ItemUnitWarning({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11px] flex items-start gap-1.5">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
      <span className="leading-snug">{message}</span>
    </div>
  );
}

// ============================================================
// Add Expense Modal
// ============================================================

function AddExpenseModal({ onClose, isPrive = false }: { onClose: () => void; isPrive?: boolean }) {
  const rawProducts = useStore((s) => s.products);
  const allRawMaterials = useStore((s) => s.rawMaterials);
  const rawOrders = useStore((s) => s.orders);
  const rawExpenses = useStore((s) => s.expenses);
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();
  const activeTenantId = useStore((s) => s.activeTenantId);
  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );
  const rawMaterials = useMemo(
    () => (allRawMaterials ?? []).filter((m) => m.tenantId === activeTenantId),
    [allRawMaterials, activeTenantId]
  );
  const kasTersedia = useMemo(() => {
    const tenantOrders = rawOrders.filter((o) => o.tenantId === activeTenantId);
    const tenantExpenses = rawExpenses.filter((e) => e.tenantId === activeTenantId);
    const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
    return calcCashPosition(tenantOrders, tenantExpenses, Date.now(), initialCash).kasEst;
  }, [rawOrders, rawExpenses, activeTenantId, activeTenant]);
  const expenseCategories = useStore((s) => s.expenseCategories);
  const budgets = useStore((s) => s.budgets);
  const addExpense = useStore((s) => s.addExpense);
  const getExpenseSumByCategory = useStore((s) => s.getExpenseSumByCategory);

  const categories = isPrive
    ? expenseCategories.filter((c) => c.id === "cat-prive")
    : expenseCategories.filter((c) => c.group !== "non_expense");

  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    categoryId: isPrive ? "cat-prive" : "",
    amount: 0,
    paid: true,
    dueDate: "",
    vendor: "",
    note: "",
  });

  const [items, setItems] = useState<DraftExpenseItem[]>([]);
  const [showBudgetWarning, setShowBudgetWarning] = useState(false);
  const [budgetExceedReason, setBudgetExceedReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Gabungkan saran nama dari katalog produk & persediaan bahan (non-kemasan) milik tenant aktif
  const stockSuggestions = useMemo(() => {
    const names = new Map<string, string>();
    products.forEach((p) => {
      if (p.name?.trim()) names.set(p.name.trim().toLowerCase(), p.name.trim());
    });
    rawMaterials.forEach((m) => {
      if (m.category !== "kemasan" && m.name?.trim()) {
        const key = m.name.trim().toLowerCase();
        if (!names.has(key)) names.set(key, m.name.trim());
      }
    });
    return Array.from(names.values());
  }, [products, rawMaterials]);

  const selectedCat = expenseCategories.find((c) => c.id === form.categoryId);
  const isKemasanCategory = Boolean(
    selectedCat?.id === "cat-kemasan" ||
    selectedCat?.stockKind === "kemasan" ||
    selectedCat?.name.toLowerCase().includes("kemasan")
  );
  const isStockRelated = Boolean(
    selectedCat?.isStockRelated ||
    selectedCat?.stockKind ||
    selectedCat?.id === "cat-belanja-stok" ||
    isKemasanCategory
  );

  const budgetLimit = budgets[form.categoryId] ?? 0;
  const usedBudget = getExpenseSumByCategory(form.categoryId);

  function addStockItem(typeOverride?: "dagang" | "kemasan") {
    const type = typeOverride ?? (isKemasanCategory ? "kemasan" : "dagang");
    if (type === "kemasan") {
      setItems((prev) => [
        ...prev,
        {
          kind: "kemasan",
          target: "kemasan",
          productName: "",
          packageQty: 1,
          packageUnitSize: 1,
          unit: "pcs",
          qty: 1,
          unitCost: 0,
          totalCost: 0,
        },
      ]);
    } else {
      setItems((prev) => [
        ...prev,
        {
          kind: "dagang",
          target: "dagang",
          productId: "",
          productName: "",
          packageQty: 1,
          packageUnitSize: 1,
          unit: "pcs",
          qty: 1,
          unitCost: 0,
          totalCost: 0,
          isCustomUnit: false,
        },
      ]);
    }
  }

  function updateItem(idx: number, updates: Partial<DraftExpenseItem>) {
    setErrors((prev) => {
      if (!prev.items && !prev.amount) return prev;
      const next = { ...prev };
      delete next.items;
      delete next.amount;
      return next;
    });
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...updates } : it)));
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  // Active items based on current category
  const activeItems = useMemo(() => {
    if (isKemasanCategory) {
      return items.filter((it) => it.kind === "kemasan");
    }
    return items.filter((it) => it.kind !== "kemasan");
  }, [items, isKemasanCategory]);

  // Auto-calculate amount from active items
  const itemsTotal = activeItems.reduce((s, it) => {
    if (it.totalCost && it.totalCost > 0) return s + it.totalCost;
    return s + it.qty * it.unitCost;
  }, 0);
  const effectiveAmount = isStockRelated && activeItems.length > 0 ? itemsTotal : form.amount;
  const requiresCashNow = isPrive || form.paid;
  const isCashInsufficient = requiresCashNow && effectiveAmount > 0 && effectiveAmount > kasTersedia;

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.date) errs.date = "Tanggal wajib diisi";
    if (!form.categoryId) errs.categoryId = "Kategori wajib dipilih";
    if (isStockRelated && activeItems.length === 0) {
      errs.items = isKemasanCategory
        ? "Tambahkan minimal satu kemasan yang dibeli."
        : "Tambahkan minimal satu barang atau bahan yang dibeli.";
    }
    if (isStockRelated && activeItems.some((item) => {
      const hasQty = (item.packageQty ?? 0) > 0 && (item.packageUnitSize ?? 0) > 0;
      const hasUnit = Boolean(item.unit?.trim());
      return !item.productName?.trim() || !hasQty || !hasUnit || (item.totalCost ?? 0) <= 0;
    })) {
      errs.items = "Lengkapi nama, jumlah beli, isi/kemasan, satuan, dan total bayar untuk semua item.";
    }
    if (effectiveAmount <= 0) {
      errs.amount = isStockRelated
        ? "Total belanja harus lebih dari Rp0."
        : "Nominal pengeluaran harus lebih dari Rp0.";
    }
    if (requiresCashNow && effectiveAmount > kasTersedia) {
      errs.cash = isPrive
        ? `Kas usaha tidak mencukupi (tersedia ${formatRp(Math.max(0, kasTersedia))}). Nominal Prive tidak boleh melebihi sisa kas usaha.`
        : `Kas usaha tidak mencukupi (tersedia ${formatRp(Math.max(0, kasTersedia))}). Kurangi nominal, ubah status ke "Belum Lunas", atau tambah Kas Awal di Pengaturan Usaha.`;
    }
    if (!form.paid && !form.dueDate) errs.dueDate = "Tanggal jatuh tempo wajib diisi jika belum lunas";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function saveExpense() {
    if (showBudgetWarning && !budgetExceedReason.trim()) {
      setErrors((current) => ({ ...current, budgetExceedReason: "Tuliskan alasan agar pengeluaran di atas batas dapat dicatat." }));
      return;
    }

    const processedItems: ExpenseItem[] | undefined = isStockRelated && activeItems.length > 0
      ? activeItems.map(({ isCustomUnit: _ignore, ...it }) => {
          const packageQty = it.packageQty && it.packageQty > 0 ? it.packageQty : 1;
          const packageUnitSize = it.packageUnitSize && it.packageUnitSize > 0 ? it.packageUnitSize : 1;
          const totalUnits = packageQty * packageUnitSize;
          const unitCost = totalUnits > 0 ? Math.round((it.totalCost || 0) / totalUnits) : 0;
          const unit = it.unit?.trim() || "pcs";
          if (it.kind === "kemasan") {
            return {
              ...it,
              kind: "kemasan" as const,
              target: "kemasan" as const,
              packageQty,
              packageUnitSize,
              qty: totalUnits,
              unitCost,
              totalCost: it.totalCost || 0,
              unit,
            };
          }
          return {
            ...it,
            kind: "dagang" as const,
            target: "dagang" as const,
            packageQty,
            packageUnitSize,
            qty: totalUnits,
            unitCost,
            totalCost: it.totalCost || 0,
            unit,
          };
        })
      : undefined;

    addExpense({
      date: form.date,
      categoryId: form.categoryId,
      amount: effectiveAmount,
      paid: form.paid,
      dueDate: form.paid ? undefined : form.dueDate || undefined,
      vendor: form.vendor || undefined,
      note: form.note || undefined,
      items: processedItems,
      budgetExceedReason: showBudgetWarning ? budgetExceedReason : undefined,
      isPrive,
    });
    setShowBudgetWarning(false);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    if (budgetLimit > 0 && usedBudget + effectiveAmount > budgetLimit) {
      setShowBudgetWarning(true);
      return;
    }
    saveExpense();
  }

  const title = isPrive ? "Tambah Prive" : "Tambah Pengeluaran";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative bg-[hsl(var(--card))] rounded-2xl border border-[hsl(var(--border))] shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-bold text-base flex items-center gap-2">
              {isPrive && <Crown className="w-4 h-4 text-amber-500" />}
              {title}
            </h2>
            {isPrive && (
              <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5">
                Prive tidak dihitung dalam laba/rugi usaha.
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[hsl(var(--muted))] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Info Kas Usaha Tersedia */}
          <div className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            isCashInsufficient
              ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
              : "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-200"
          }`}>
            <span className="flex items-center gap-1.5 font-medium">
              <Wallet className="w-4 h-4 shrink-0" />
              Kas Usaha Tersedia:
            </span>
            <span className="font-black text-sm">
              {formatRp(kasTersedia)}
            </span>
          </div>

          {!isPrive && (
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Pilih kategori dahulu *</label>
              <select value={form.categoryId}
                onChange={(e) => {
                  const newCatId = e.target.value;
                  const cat = categories.find((c) => c.id === newCatId);
                  const isKem = Boolean(cat?.id === "cat-kemasan" || cat?.stockKind === "kemasan" || cat?.name.toLowerCase().includes("kemasan"));
                  const isStk = Boolean(cat?.isStockRelated || cat?.stockKind || isKem || newCatId === "cat-belanja-stok");

                  setShowBudgetWarning(false);
                  setBudgetExceedReason("");
                  setErrors({});
                  setForm({ ...form, categoryId: newCatId });

                  if (isKem) {
                    setItems([
                      {
                        kind: "kemasan",
                        target: "kemasan",
                        productName: "",
                        packageQty: 1,
                        packageUnitSize: 1,
                        unit: "pcs",
                        qty: 1,
                        unitCost: 0,
                        totalCost: 0,
                      },
                    ]);
                  } else if (isStk) {
                    setItems([
                      {
                        kind: "dagang",
                        target: "dagang",
                        productId: "",
                        productName: "",
                        packageQty: 1,
                        packageUnitSize: 1,
                        unit: "pcs",
                        qty: 1,
                        unitCost: 0,
                        totalCost: 0,
                        isCustomUnit: false,
                      },
                    ]);
                  } else {
                    setItems([]);
                  }
                }}
                className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${errors.categoryId ? "border-red-500" : "border-[hsl(var(--border))] focus:ring-blue-500/30"}`}>
                <option value="">Pilih kategori pengeluaran</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              {errors.categoryId && <p className="text-[11px] text-red-500 mt-0.5" role="alert">{errors.categoryId}</p>}
              {budgetLimit > 0 && form.categoryId && <BudgetIndicator used={usedBudget} limit={budgetLimit} />}
            </div>
          )}

          {!isPrive && !form.categoryId ? (
            <p className="rounded-lg bg-[hsl(var(--muted))]/60 px-3 py-3 text-xs text-[hsl(var(--muted-fg))]">
              Pilih kategori untuk menampilkan isian yang sesuai dengan pengeluaranmu.
            </p>
          ) : (
            <>
          {/* Tanggal */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Tanggal *</label>
              <input type="date" value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${errors.date ? "border-red-500 focus:ring-red-500/30" : "border-[hsl(var(--border))] focus:ring-blue-500/30"}`} />
              {errors.date && <p className="text-[11px] text-red-500 mt-0.5">{errors.date}</p>}
            </div>

            {/* Status Pembayaran */}
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Status</label>
              <div className="flex gap-2 mt-1">
                {[{ v: true, label: "Lunas" }, { v: false, label: "Belum Lunas" }].map(({ v, label }) => (
                  <button key={String(v)} type="button"
                    onClick={() => setForm({ ...form, paid: v })}
                    className={`flex-1 py-2 rounded-lg border text-xs font-semibold transition-all ${form.paid === v ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" : "border-[hsl(var(--border))] text-[hsl(var(--muted-fg))] hover:border-blue-300"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Due date jika belum lunas */}
          {!form.paid && (
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Tanggal Jatuh Tempo *</label>
              <input type="date" value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${errors.dueDate ? "border-red-500 focus:ring-red-500/30" : "border-[hsl(var(--border))] focus:ring-blue-500/30"}`} />
              {errors.dueDate && <p className="text-[11px] text-red-500 mt-0.5">{errors.dueDate}</p>}
            </div>
          )}

          {/* Items stok jika kategori stock-related */}
          {isStockRelated && !isPrive && (
            <div className="space-y-3">
              <StockUnitWarningBanner />
              {/* JIKA KATEGORI KEMASAN: Tampilkan Langsung Form Kemasan & Packing */}
              {isKemasanCategory ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <label className="text-xs font-semibold text-[hsl(var(--foreground))]">Kemasan & Perlengkapan Packing yang Dibeli</label>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">Input kardus, bubble wrap, polymailer, cup, kantong, dll. Modal per pcs otomatis dihitung & disimpan ke persediaan.</p>
                    </div>
                    <button type="button" onClick={() => addStockItem("kemasan")}
                      className="text-xs text-amber-600 hover:text-amber-700 font-semibold flex items-center gap-1 shrink-0">
                      <Plus className="w-3.5 h-3.5" /> Tambah Kemasan
                    </button>
                  </div>
                  {errors.items && <p className="text-[11px] text-red-500 mb-2">{errors.items}</p>}
                  {items.filter(it => it.kind === "kemasan").length === 0 ? (
                    <div className="text-center py-4 rounded-xl border border-dashed border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30">
                      <p className="text-xs text-[hsl(var(--muted-fg))]">Klik &quot;Tambah Kemasan&quot; untuk mencatat kardus, box, atau plastik packing</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {items.map((item, idx) => {
                        if (item.kind !== "kemasan") return null;
                        const totalUnits = (item.packageQty || 0) * (item.packageUnitSize || 0);
                        const unitCost = totalUnits > 0 && (item.totalCost ?? 0) > 0 ? Math.round((item.totalCost ?? 0) / totalUnits) : 0;
                        const unitWarning = getStockUnitWarning({
                          itemName: item.productName,
                          unit: item.unit || "pcs",
                          isKemasan: true,
                          rawMaterials,
                          products,
                        });
                        return (
                          <div key={idx} className="p-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/20 space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="flex-1">
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Nama Kemasan / Packing</label>
                                <input
                                  type="text"
                                  list="kemasan-suggestions"
                                  value={item.productName || ""}
                                  onChange={(e) => updateItem(idx, { productName: e.target.value })}
                                  placeholder="Contoh: Kardus Box Uk. 20x15 / Bubble Wrap 50m / Cup Dingin 16oz"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs focus:ring-1 focus:ring-amber-500/30"
                                />
                                <datalist id="kemasan-suggestions">
                                  {rawMaterials.filter(m => m.category === "kemasan").map(m => (
                                    <option key={m.id} value={m.name} />
                                  ))}
                                </datalist>
                              </div>
                              <button type="button" onClick={() => removeItem(idx)} className="p-1 rounded hover:bg-red-50 text-[hsl(var(--muted-fg))] hover:text-red-500 mt-4">
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Beli (Pack/Roll)</label>
                                <NumberInput
                                  min={1}
                                  value={item.packageQty ?? 0}
                                  onChange={(val) => {
                                    const pq = Math.max(0, val);
                                    const pus = item.packageUnitSize ?? 0;
                                    const tot = pq * pus;
                                    const tCost = item.totalCost || 0;
                                    updateItem(idx, {
                                      packageQty: pq,
                                      qty: tot,
                                      unitCost: tot > 0 ? Math.round(tCost / tot) : 0,
                                    });
                                  }}
                                  placeholder="1"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Isi / Kemasan</label>
                                <NumberInput
                                  min={1}
                                  value={item.packageUnitSize ?? 0}
                                  onChange={(val) => {
                                    const pus = Math.max(0, val);
                                    const pq = item.packageQty ?? 0;
                                    const tot = pq * pus;
                                    const tCost = item.totalCost || 0;
                                    updateItem(idx, {
                                      packageUnitSize: pus,
                                      qty: tot,
                                      unitCost: tot > 0 ? Math.round(tCost / tot) : 0,
                                    });
                                  }}
                                  placeholder="100"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Satuan</label>
                                <select
                                  value={item.unit || "pcs"}
                                  onChange={(e) => updateItem(idx, { unit: e.target.value })}
                                  className="w-full px-2 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                                >
                                  <option value="pcs">pcs</option>
                                  <option value="lembar">lembar</option>
                                  <option value="roll">roll</option>
                                  <option value="meter">meter</option>
                                  <option value="pack">pack</option>
                                  <option value="box">box</option>
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Total Bayar (Rp)</label>
                              <NumberInput
                                min={0}
                                value={item.totalCost ?? 0}
                                onChange={(val) => {
                                  const tCost = Math.max(0, val);
                                  const tot = (item.packageQty || 0) * (item.packageUnitSize || 0);
                                  updateItem(idx, {
                                    totalCost: tCost,
                                    unitCost: tot > 0 ? Math.round(tCost / tot) : 0,
                                  });
                                }}
                                placeholder="Contoh: 120000"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                              />
                            </div>

                            <ItemUnitWarning message={unitWarning} />

                            <div className="flex items-center justify-between text-xs pt-1 border-t border-[hsl(var(--border))]/50">
                              <span className="text-[11px] text-[hsl(var(--muted-fg))]">
                                Total Stok: <strong className="text-[hsl(var(--foreground))]">{totalUnits.toLocaleString()} {item.unit || "pcs"}</strong>
                              </span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {unitCost > 0 ? `${formatRp(unitCost)} / ${item.unit || "pcs"}` : "—"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      <div className="text-right text-xs font-semibold text-amber-600">
                        Total Belanja Kemasan: {formatRp(itemsTotal)}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* JIKA KATEGORI BELANJA STOK & BAHAN: 1 Form Terpadu (Jumlah Beli × Isi/Kemasan + Satuan Fleksibel) */
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <label className="text-xs font-semibold text-[hsl(var(--foreground))]">Barang / Bahan yang Dibeli</label>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">Input barang jadi maupun bahan baku beserta jumlah, isi per kemasan, satuan, &amp; total bayar. Modal per satuan otomatis dihitung.</p>
                    </div>
                    <button type="button" onClick={() => addStockItem("dagang")}
                      className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 shrink-0 cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Tambah Item
                    </button>
                  </div>
                  {errors.items && <p className="text-[11px] text-red-500 mb-2">{errors.items}</p>}
                  {items.filter((it) => it.kind !== "kemasan").length === 0 ? (
                    <div className="text-center py-4 rounded-xl border border-dashed border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30">
                      <p className="text-xs text-[hsl(var(--muted-fg))]">Klik &quot;Tambah Item&quot; untuk mencatat barang dagang atau bahan baku yang dibeli</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {items.map((item, idx) => {
                        if (item.kind === "kemasan") return null;
                        const pq = item.packageQty && item.packageQty > 0 ? item.packageQty : 0;
                        const pus = item.packageUnitSize && item.packageUnitSize > 0 ? item.packageUnitSize : 0;
                        const totalUnits = pq * pus;
                        const unitCost = totalUnits > 0 && (item.totalCost ?? 0) > 0 ? Math.round((item.totalCost ?? 0) / totalUnits) : 0;
                        const isCustom = Boolean(item.isCustomUnit) || (Boolean(item.unit) && !PRESET_STOCK_UNITS.has(item.unit ?? ""));
                        const displayUnit = item.unit?.trim() || "satuan";
                        const unitWarning = getStockUnitWarning({
                          itemName: item.productName,
                          unit: item.unit || "pcs",
                          isKemasan: false,
                          rawMaterials,
                          products,
                        });

                        return (
                          <div key={idx} className="p-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/20 space-y-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1">
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Nama Barang / Bahan</label>
                                <input
                                  type="text"
                                  list="stock-item-suggestions"
                                  value={item.productName || ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const matchedProd = products.find((p) => p.name.toLowerCase() === val.toLowerCase());
                                    const matchedMat = rawMaterials.find(
                                      (m) => m.category !== "kemasan" && m.name.toLowerCase() === val.toLowerCase()
                                    );
                                    if (matchedProd) {
                                      updateItem(idx, {
                                        productName: val,
                                        productId: matchedProd.id,
                                        ...(matchedMat?.unit ? {
                                          unit: matchedMat.unit,
                                          isCustomUnit: !PRESET_STOCK_UNITS.has(matchedMat.unit),
                                        } : {}),
                                        ...(item.totalCost ? {} : matchedProd.buyPrice > 0 ? {
                                          totalCost: matchedProd.buyPrice * Math.max(1, totalUnits),
                                          unitCost: matchedProd.buyPrice,
                                        } : {}),
                                      });
                                    } else if (matchedMat) {
                                      updateItem(idx, {
                                        productName: val,
                                        productId: "",
                                        unit: matchedMat.unit || item.unit || "pcs",
                                        isCustomUnit: matchedMat.unit ? !PRESET_STOCK_UNITS.has(matchedMat.unit) : false,
                                      });
                                    } else {
                                      updateItem(idx, {
                                        productName: val,
                                        productId: "",
                                      });
                                    }
                                  }}
                                  placeholder="Contoh: Biji Kopi, Kemeja Flannel, Benang Jahit"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs focus:ring-1 focus:ring-blue-500/30"
                                />
                                <datalist id="stock-item-suggestions">
                                  {stockSuggestions.map((name) => (
                                    <option key={name} value={name} />
                                  ))}
                                </datalist>
                              </div>
                              <button type="button" onClick={() => removeItem(idx)} className="p-1 rounded hover:bg-red-50 text-[hsl(var(--muted-fg))] hover:text-red-500 mt-4 cursor-pointer">
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Jumlah Beli</label>
                                <NumberInput
                                  min={1}
                                  value={item.packageQty ?? 0}
                                  onChange={(val) => {
                                    const nextPq = Math.max(0, val);
                                    const nextPus = item.packageUnitSize ?? 0;
                                    const tot = nextPq * nextPus;
                                    const tCost = item.totalCost || 0;
                                    updateItem(idx, {
                                      packageQty: nextPq,
                                      qty: tot,
                                      unitCost: tot > 0 ? Math.round(tCost / tot) : 0,
                                    });
                                  }}
                                  placeholder="1"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Isi / Kemasan</label>
                                <NumberInput
                                  min={1}
                                  value={item.packageUnitSize ?? 0}
                                  onChange={(val) => {
                                    const nextPus = Math.max(0, val);
                                    const nextPq = item.packageQty ?? 0;
                                    const tot = nextPq * nextPus;
                                    const tCost = item.totalCost || 0;
                                    updateItem(idx, {
                                      packageUnitSize: nextPus,
                                      qty: tot,
                                      unitCost: tot > 0 ? Math.round(tCost / tot) : 0,
                                    });
                                  }}
                                  placeholder="1"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Satuan</label>
                                <select
                                  value={isCustom ? "__custom__" : (item.unit || "pcs")}
                                  onChange={(e) => {
                                    const selected = e.target.value;
                                    if (selected === "__custom__") {
                                      updateItem(idx, {
                                        isCustomUnit: true,
                                        unit: PRESET_STOCK_UNITS.has(item.unit ?? "") ? "" : (item.unit ?? ""),
                                      });
                                    } else {
                                      updateItem(idx, {
                                        isCustomUnit: false,
                                        unit: selected,
                                      });
                                    }
                                  }}
                                  className="w-full px-2 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs cursor-pointer"
                                >
                                  {STOCK_UNIT_GROUPS.map((group) => (
                                    <optgroup key={group.label} label={group.label}>
                                      {group.options.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                  <optgroup label="Kustom">
                                    <option value="__custom__">Lainnya (ketik sendiri)...</option>
                                  </optgroup>
                                </select>
                              </div>
                            </div>

                            {isCustom && (
                              <div>
                                <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Nama Satuan Kustom</label>
                                <input
                                  type="text"
                                  value={item.unit || ""}
                                  onChange={(e) => updateItem(idx, { unit: e.target.value, isCustomUnit: true })}
                                  placeholder="Contoh: ikat, ekor, sak, rim, porsi, tabung"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-blue-300 dark:border-blue-800 bg-[hsl(var(--background))] text-xs focus:outline-none focus:ring-1 focus:ring-blue-500/40"
                                />
                              </div>
                            )}

                            <div>
                              <label className="text-[10px] font-semibold text-[hsl(var(--muted-fg))] uppercase">Total Bayar (Rp)</label>
                              <NumberInput
                                min={0}
                                value={item.totalCost ?? 0}
                                onChange={(val) => {
                                  const tCost = Math.max(0, val);
                                  const tot = (item.packageQty || 0) * (item.packageUnitSize || 0);
                                  updateItem(idx, {
                                    totalCost: tCost,
                                    unitCost: tot > 0 ? Math.round(tCost / tot) : 0,
                                  });
                                }}
                                placeholder="Contoh: 150000"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs"
                              />
                            </div>

                            <ItemUnitWarning message={unitWarning} />

                            <div className="flex items-center justify-between text-xs pt-1 border-t border-[hsl(var(--border))]/50">
                              <span className="text-[11px] text-[hsl(var(--muted-fg))]">
                                Total Stok: <strong className="text-[hsl(var(--foreground))]">{totalUnits.toLocaleString()} {displayUnit}</strong>
                              </span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {unitCost > 0 ? `${formatRp(unitCost)} / ${displayUnit}` : "—"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      <div className="text-right text-xs font-semibold text-blue-600">
                        Total Belanja: {formatRp(itemsTotal)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Nominal (hanya jika bukan stock-related atau tidak ada items) */}
          {!isStockRelated && (
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Nominal (Rp) *</label>
              <NumberInput min={0} value={form.amount}
                onChange={(val) => setForm({ ...form, amount: val })}
                className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${errors.amount ? "border-red-500 focus:ring-red-500/30" : "border-[hsl(var(--border))] focus:ring-blue-500/30"}`}
                placeholder="Contoh: 25000" />
              {errors.amount && <p className="text-[11px] text-red-500 mt-0.5">{errors.amount}</p>}
            </div>
          )}

          {/* Vendor & Catatan */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Vendor/Pemasok <span className="font-normal">(opsional)</span></label>
              <input type="text" value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                placeholder="Contoh: Toko Sumber Makmur" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">Catatan <span className="font-normal">(opsional)</span></label>
              <input type="text" value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                placeholder="Contoh: Beli 20 kg tepung terigu" />
            </div>
          </div>

          {/* Peringatan Kas Usaha Tidak Cukup */}
          {(isCashInsufficient || errors.cash) && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <div className="space-y-1">
                <p className="font-bold">Kas usaha tidak mencukupi</p>
                <p className="leading-relaxed">
                  {errors.cash ||
                    (isPrive
                      ? `Sisa kas tersedia ${formatRp(Math.max(0, kasTersedia))}, sedangkan nominal penarikan ${formatRp(effectiveAmount)}.`
                      : `Sisa kas tersedia ${formatRp(Math.max(0, kasTersedia))}, sedangkan pengeluaran lunas ${formatRp(effectiveAmount)}. Ubah status ke "Belum Lunas" jika dibayar tempo, atau kurangi nominal.`)}
                </p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[hsl(var(--border))] text-sm font-semibold hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer">
              Batal
            </button>
            <button type="submit"
              disabled={isCashInsufficient}
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors cursor-pointer">
              {isCashInsufficient
                ? "Kas Tidak Cukup"
                : showBudgetWarning
                ? "Simpan (Melebihi Batas)"
                : "Simpan Pengeluaran"}
            </button>
          </div>
            </>
          )}
        </form>
        {showBudgetWarning && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50" role="presentation">
            <section className="w-full max-w-md rounded-2xl border border-red-200 dark:border-red-900 bg-[hsl(var(--card))] p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="expense-budget-title">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 id="expense-budget-title" className="font-semibold text-sm text-red-700 dark:text-red-300">Pengeluaran melewati batas anggaran</h3>
                  <p className="text-xs text-[hsl(var(--muted-fg))] mt-1">
                    Setelah disimpan, kategori {selectedCat?.name} akan mencapai {formatRp(usedBudget + effectiveAmount)} dari batas {formatRp(budgetLimit)}. Tulis alasan untuk tetap mencatat pengeluaran ini.
                  </p>
                  <textarea
                    value={budgetExceedReason}
                    onChange={(e) => {
                      setBudgetExceedReason(e.target.value);
                      setErrors((current) => ({ ...current, budgetExceedReason: "" }));
                    }}
                    placeholder="Contoh: Perlu tambahan stok untuk pesanan besar"
                    rows={3}
                    className="mt-3 w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm"
                    aria-invalid={Boolean(errors.budgetExceedReason)}
                  />
                  {errors.budgetExceedReason && <p className="text-xs text-red-600 mt-1" role="alert">{errors.budgetExceedReason}</p>}
                  <div className="flex gap-2 mt-3">
                    <button type="button" onClick={() => setShowBudgetWarning(false)}
                      className="flex-1 min-h-11 rounded-lg border border-[hsl(var(--border))] text-sm font-semibold">
                      Kembali
                    </button>
                    <button type="button" onClick={saveExpense}
                      className="flex-1 min-h-11 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold">
                      Simpan dengan alasan
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Tab: Semua Pengeluaran
// ============================================================

type TabKey = "semua" | "utang" | "prive";

const GROUP_LABEL: Record<string, string> = {
  cogs: "Harga Pokok",
  selling: "Beban Penjualan",
  operating: "Operasional",
  other: "Lain-lain",
  non_expense: "Non-Beban",
};

const GROUP_COLOR: Record<string, string> = {
  cogs: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  selling: "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  operating: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  other: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  non_expense: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
};

// ============================================================
// Main Page
// ============================================================

export default function PengeluaranPage() {
  const { canView, canManage } = usePermission("pengeluaran");
  const user = useCurrentUser();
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
  const expenseCategories = useStore((s) => s.expenseCategories);
  const markExpensePaid = useStore((s) => s.markExpensePaid);

  const cashPosition = useMemo(() => {
    const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
    return calcCashPosition(orders, expenses, Date.now(), initialCash);
  }, [orders, expenses, activeTenant]);

  const [activeTab, setActiveTab] = useState<TabKey>("semua");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPriveModal, setShowPriveModal] = useState(false);
  const [filterCat, setFilterCat] = useState("all");

  // Filter by tenant
  const tenantExpenses = expenses.filter((e) =>
    !e.tenantId || e.tenantId === activeTenantId
  );

  // Semua (non-prive)
  const allExpenses = tenantExpenses
    .filter((e) => !e.isPrive)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Utang (belum lunas)
  const utangExpenses = allExpenses
    .filter((e) => !e.paid)
    .sort((a, b) => {
      // Overdue dulu
      if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      return 0;
    });

  // Prive
  const priveExpenses = tenantExpenses
    .filter((e) => e.isPrive)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Filtered for semua tab
  const filteredExpenses = filterCat === "all"
    ? allExpenses
    : allExpenses.filter((e) => e.categoryId === filterCat);

  // Summary
  const totalBulanIni = (() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return tenantExpenses
      .filter((e) => !e.isPrive && e.date.startsWith(ym))
      .reduce((s, e) => s + e.amount, 0);
  })();

  const totalUtang = utangExpenses.reduce((s, e) => s + e.amount, 0);
  const totalPrive = priveExpenses.reduce((s, e) => s + e.amount, 0);

  const getCat = (id: string) => expenseCategories.find((c) => c.id === id);

  const TABS = [
    { key: "semua" as TabKey, label: "Semua Pengeluaran", count: allExpenses.length },
    { key: "utang" as TabKey, label: "Utang Usaha", count: utangExpenses.length },
    ...(user?.isOwner ? [{ key: "prive" as TabKey, label: "Prive", count: priveExpenses.length }] : []),
  ];

  return (
    <DashboardLayout
      title="Pengeluaran"
      subtitle="Kelola semua beban operasional dan utang usaha"
      requiredModule="pengeluaran"
    >
      {/* Page Intro with Help Tips & Single Primary Action */}
      <PageIntro
        title="Pengeluaran Toko"
        description="Catat seluruh pengeluaran operasional tokomu, belanja stok barang, serta pantau jadwal pelunasan utang usaha ke supplier."
        helpTips={[
          {
            title: "Belanja Stok vs Beban Operasional",
            description: "Kategori 'Belanja Stok' otomatis menambah persediaan produk dan tidak langsung memotong laba bersih sebagai beban.",
          },
          {
            title: "Batas Anggaran Bulanan",
            description: "Setiap kategori biaya memiliki batas anggaran. Jika melebihi batas, sistem akan meminta alasan pengeluaran sebagai kontrol keuangan.",
          },
          {
            title: "Utang Usaha & Jatuh Tempo",
            description: "Pengeluaran yang belum lunas otomatis masuk ke tab Utang Usaha dengan penanda waktu jatuh tempo agar kas toko tetap terjaga.",
          },
          {
            title: "Penarikan Pribadi (Prive)",
            description: "Catat penarikan dana pribadi pemilik di tab Prive agar tidak tercampur dan tidak merusak perhitungan laba/rugi usaha.",
          },
        ]}
        primaryAction={
          canManage ? (
            activeTab === "prive" && user?.isOwner ? (
              <button
                onClick={() => setShowPriveModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer"
              >
                <Crown className="w-4 h-4" /> Catat Prive
              </button>
            ) : (
              <button
                onClick={() => setShowAddModal(true)}
                id="add-expense-btn"
                data-shortcut="new"
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Catat Pengeluaran
              </button>
            )
          ) : undefined
        }
      />

      {/* Summary Cards */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${user?.isOwner ? "lg:grid-cols-4" : "lg:grid-cols-3"} gap-4 mb-6`}>
        <div className="card flex items-center gap-4 border-blue-200/80 dark:border-blue-900/60 bg-blue-50/30 dark:bg-blue-950/20">
          <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <div className="text-xs text-[hsl(var(--muted-fg))] font-medium">
              Kas Usaha Tersedia
            </div>
            <p className={`text-lg font-black ${cashPosition.kasEst > 0 ? "text-blue-600 dark:text-blue-400" : "text-red-600 dark:text-red-400"}`}>
              {formatRp(cashPosition.kasEst)}
            </p>
            <p className="text-[10px] text-[hsl(var(--muted-fg))]">
              Modal awal {formatRp(cashPosition.initialCash)}
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <div className="text-xs text-[hsl(var(--muted-fg))] font-medium flex items-center gap-1">
              <span>Total Biaya Bulan Ini</span>
            </div>
            <p className="text-lg font-black text-red-600 dark:text-red-400">{formatRp(totalBulanIni)}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <div className="text-xs text-[hsl(var(--muted-fg))] font-medium flex items-center gap-1">
              <Hint term="utang_usaha" text="Utang yang Harus Dibayar" />
            </div>
            <p className="text-lg font-black text-amber-600 dark:text-amber-400">{formatRp(totalUtang)}</p>
            <p className="text-[10px] text-[hsl(var(--muted-fg))]">{utangExpenses.length} tagihan belum lunas</p>
          </div>
        </div>
        {user?.isOwner && (
          <div className="card flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <div className="text-xs text-[hsl(var(--muted-fg))] font-medium flex items-center gap-1">
                <Hint term="prive" text="Uang Pribadi Ditarik (Prive)" />
              </div>
              <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatRp(totalPrive)}</p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex gap-1 bg-[hsl(var(--muted))] rounded-xl p-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === tab.key
                  ? "bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-xs"
                  : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
              }`}
            >
              {tab.key === "prive" && <Crown className="w-3.5 h-3.5 text-amber-500" />}
              {tab.label}
              {tab.count > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.key ? "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300" : "bg-[hsl(var(--border))] text-[hsl(var(--muted-fg))]"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ====== TAB: SEMUA PENGELUARAN ====== */}
      {activeTab === "semua" && (
        <div>
          {/* Filter kategori */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <button
              onClick={() => setFilterCat("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${filterCat === "all" ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" : "border-[hsl(var(--border))] text-[hsl(var(--muted-fg))] hover:border-blue-300"}`}
            >
              Semua
            </button>
            {expenseCategories.filter(c => c.group !== "non_expense").map((cat) => (
              <button
                key={cat.id}
                onClick={() => setFilterCat(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${filterCat === cat.id ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" : "border-[hsl(var(--border))] text-[hsl(var(--muted-fg))] hover:border-blue-300"}`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {filteredExpenses.length === 0 ? (
            <EmptyState
              icon={<TrendingDown className="w-7 h-7" />}
              title="Belum Ada Catatan Pengeluaran"
              description="Catat seluruh biaya operasional toko, sewa, listrik, gaji, atau belanja stok barang untuk menjaga laporan laba/rugi tetap akurat."
              actionText={canManage ? "Catat Pengeluaran Pertama" : undefined}
              onAction={canManage ? () => setShowAddModal(true) : undefined}
            />
          ) : (
            <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50">
                      {["Tanggal", "Kategori", "Vendor / Toko", "Nominal", "Status", "Catatan"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.map((exp) => {
                      const cat = getCat(exp.categoryId);
                      return (
                        <tr key={exp.id} className="border-b border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]/50 transition-colors">
                          <td className="px-4 py-3 text-xs text-[hsl(var(--muted-fg))] whitespace-nowrap">{formatDate(exp.date)}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit ${GROUP_COLOR[cat?.group ?? "other"]}`}>
                                {GROUP_LABEL[cat?.group ?? "other"]}
                              </span>
                              <span className="text-xs font-medium">{cat?.name ?? exp.categoryId}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm">{exp.vendor ?? <span className="text-[hsl(var(--muted-fg))]">—</span>}</td>
                          <td className="px-4 py-3 font-bold text-red-600 dark:text-red-400 whitespace-nowrap">{formatRp(exp.amount)}</td>
                          <td className="px-4 py-3">
                            {exp.paid ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" /> Lunas
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                                <Clock className="w-3 h-3" /> Belum Lunas
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-[hsl(var(--muted-fg))] max-w-[180px] truncate">
                            {exp.note ?? "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====== TAB: UTANG USAHA ====== */}
      {activeTab === "utang" && (
        <div>
          {utangExpenses.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-7 h-7 text-emerald-500" />}
              title="Tidak Ada Utang Usaha yang Belum Lunas"
              description="Hebat! Seluruh tagihan operasional dan belanja persediaan barang usahamu saat ini berstatus lunas."
            />
          ) : (
            <div className="space-y-3">
              {utangExpenses.map((exp) => {
                const cat = getCat(exp.categoryId);
                const isOverdue = exp.dueDate && new Date(exp.dueDate) < new Date();
                const dueAge = exp.dueDate ? daysDiff(exp.dueDate) : null;
                const age = daysDiff(exp.date);
                return (
                  <div
                    key={exp.id}
                    className={`p-4 rounded-2xl border bg-[hsl(var(--card))] flex flex-col sm:flex-row sm:items-center gap-4 shadow-2xs ${
                      isOverdue
                        ? "border-red-200 dark:border-red-800/60 bg-red-50/30 dark:bg-red-950/10"
                        : "border-[hsl(var(--border))]"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                          {isOverdue ? `⚠ Lewat Tempo +${dueAge} Hari` : `Jatuh Tempo: ${exp.dueDate ? formatDate(exp.dueDate) : "—"}`}
                        </span>
                        <span className="text-[10px] text-[hsl(var(--muted-fg))]">Umur tagihan: {age} hari</span>
                      </div>
                      <p className="font-semibold text-sm mt-1">{cat?.name ?? exp.categoryId}</p>
                      {exp.vendor && <p className="text-xs text-[hsl(var(--muted-fg))]">Vendor: {exp.vendor}</p>}
                      {exp.note && <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5 italic">{exp.note}</p>}
                      <p className="text-xs text-[hsl(var(--muted-fg))] mt-1">Tanggal Transaksi: {formatDate(exp.date)}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <p className="font-black text-lg text-red-600 dark:text-red-400">{formatRp(exp.amount)}</p>
                      {canManage && (
                        <button
                          onClick={() => markExpensePaid(exp.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Tandai Lunas
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ====== TAB: PRIVE (Owner only) ====== */}
      {activeTab === "prive" && user?.isOwner && (
        <div>
          {priveExpenses.length === 0 ? (
            <EmptyState
              icon={<Wallet className="w-7 h-7 text-amber-500" />}
              title="Belum Ada Catatan Penarikan Pribadi (Prive)"
              description="Saat kamu mengambil uang kas usaha untuk keperluan pribadi, catat di sini agar pemisahan uang usaha dan uang pribadi tetap rapi."
              actionText="Catat Prive Sekarang"
              onAction={() => setShowPriveModal(true)}
            />
          ) : (
            <div className="space-y-3">
              {priveExpenses.map((exp) => (
                <div key={exp.id} className="p-4 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] flex items-center justify-between gap-4 shadow-2xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                        Prive Pemilik
                      </span>
                      <span className="text-xs text-[hsl(var(--muted-fg))]">{formatDate(exp.date)}</span>
                    </div>
                    {exp.note && <p className="text-sm font-medium mt-1">{exp.note}</p>}
                  </div>
                  <p className="font-black text-lg text-amber-600 dark:text-amber-400 shrink-0">{formatRp(exp.amount)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showAddModal && <AddExpenseModal onClose={() => setShowAddModal(false)} />}
      {showPriveModal && <AddExpenseModal onClose={() => setShowPriveModal(false)} isPrive />}
    </DashboardLayout>
  );
}
