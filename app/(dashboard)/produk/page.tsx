"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageIntro } from "@/components/ui/PageIntro";
import { EmptyState } from "@/components/ui/EmptyState";
import { NumberInput } from "@/components/ui/NumberInput";
import { usePermission } from "@/hooks/usePermission";
import { useStore } from "@/lib/store";
import { formatRp } from "@/lib/finance";
import {
  getCompatibleUnits,
  getDefaultRecipeUnit,
  convertUnit,
  calcConvertedSubtotal,
} from "@/lib/units";
import {
  AlertTriangle,
  Boxes,
  Calculator,
  Edit2,
  History,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import type { Product, RawMaterial, RecipeItem } from "@/types";

// ============================================================
// Stock Ledger Drawer (Riwayat Mutasi Stok Produk)
// ============================================================

function StockLedgerDrawer({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const rawMovements = useStore((s) => s.stockMovements);
  const activeTenantId = useStore((s) => s.activeTenantId);
  const movements = useMemo(
    () =>
      rawMovements
        .filter((m) => m.productId === product.id && m.tenantId === activeTenantId)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 25),
    [rawMovements, product.id, activeTenantId]
  );
  const { canView: canViewFinance } = usePermission("laporan_keuangan");

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="w-full max-w-md bg-[hsl(var(--card))] border-l border-[hsl(var(--border))] h-full overflow-y-auto p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-bold text-base">{product.name}</h2>
            <p className="text-xs text-[hsl(var(--muted-fg))] font-mono">{product.sku}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="card !p-3 text-center">
            <p className="text-xs text-[hsl(var(--muted-fg))]">Stok</p>
            <p
              className={`text-xl font-bold ${
                product.stock < 0
                  ? "text-red-600"
                  : product.stock <= product.minStock
                  ? "text-amber-500"
                  : ""
              }`}
            >
              {product.stock}
            </p>
          </div>
          <div className="card !p-3 text-center">
            <p className="text-xs text-[hsl(var(--muted-fg))]">Min Stok</p>
            <p className="text-xl font-bold">{product.minStock}</p>
          </div>
          <div className="card !p-3 text-center">
            <p className="text-xs text-[hsl(var(--muted-fg))]">Harga Jual</p>
            <p className="text-sm font-bold">{formatRp(product.sellPrice)}</p>
          </div>
        </div>

        {canViewFinance && (
          <div className="rounded-xl bg-[hsl(var(--muted))] p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-[hsl(var(--muted-fg))]">Modal (HPP)</span>
              <span className="font-semibold">{formatRp(product.avgCost ?? product.buyPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[hsl(var(--muted-fg))]">Margin / Unit</span>
              <span className="font-semibold text-emerald-600">
                {formatRp(product.sellPrice - (product.avgCost ?? product.buyPrice))}
              </span>
            </div>
          </div>
        )}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[hsl(var(--muted-fg))] mb-2 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" /> Riwayat Mutasi Stok
          </h3>
          {movements.length === 0 ? (
            <p className="text-xs text-[hsl(var(--muted-fg))] py-6 text-center rounded-xl border border-dashed border-[hsl(var(--border))]">
              Belum ada riwayat mutasi stok untuk produk ini.
            </p>
          ) : (
            <div className="space-y-2">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[hsl(var(--muted))]/60 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {m.qty > 0 ? (
                      <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-red-500 shrink-0" />
                    )}
                    <div>
                      <p className="font-medium capitalize">
                        {m.type === "sale"
                          ? "Penjualan"
                          : m.type === "purchase"
                          ? "Belanja Stok"
                          : "Penyesuaian"}
                      </p>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">
                        {m.date}
                        {m.note ? ` · ${m.note}` : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-bold ${
                      m.qty > 0 ? "text-emerald-600" : "text-red-500"
                    }`}
                  >
                    {m.qty > 0 ? `+${m.qty}` : m.qty}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Quick Adjust Product Stock Modal
// ============================================================

function AdjustProductStockModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const adjustStock = useStore((s) => s.adjustStock);
  const activeTenantId = useStore((s) => s.activeTenantId);
  const allRawMaterials = useStore((s) => s.rawMaterials);
  const [delta, setDelta] = useState(0);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const maxCraftable = useMemo(() => {
    const recipe = product.recipe ?? [];
    if (recipe.length === 0) return null;
    const materials = (allRawMaterials ?? []).filter((m) => m.tenantId === activeTenantId);
    const reqByMat = new Map<string, number>();
    for (const row of recipe) {
      const mat = materials.find((m) => m.id === row.materialId);
      if (!mat || row.qty <= 0) return 0;
      const qtyInStock = convertUnit(row.qty, row.unit, mat.unit || "pcs");
      reqByMat.set(mat.id, (reqByMat.get(mat.id) ?? 0) + qtyInStock);
    }
    let minUnits = Infinity;
    for (const [matId, need] of reqByMat.entries()) {
      const mat = materials.find((m) => m.id === matId);
      if (!mat || need <= 0) return 0;
      const possible = Math.floor((mat.stock + 1e-9) / need);
      if (possible < minUnits) minUnits = possible;
    }
    return Number.isFinite(minUnits) ? Math.max(0, minUnits) : 0;
  }, [product.recipe, allRawMaterials, activeTenantId]);

  const newStock = product.stock + delta;
  const exceedsMaterials = maxCraftable !== null && newStock > maxCraftable;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (delta === 0) errs.delta = "Jumlah penyesuaian tidak boleh 0.";
    if (newStock < 0) errs.delta = "Stok baru tidak boleh minus.";
    if (maxCraftable !== null && newStock > maxCraftable) {
      errs.delta = `Stok produk tidak boleh melebihi sisa stok bahan & kemasan (maks. ${maxCraftable} unit).`;
    }
    if (!note.trim()) errs.note = "Catatan wajib diisi (misal: hasil produksi / stok opname).";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    adjustStock(product.id, delta, note.trim());
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative bg-[hsl(var(--card))] rounded-2xl border border-[hsl(var(--border))] shadow-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto p-6 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-blue-500" /> Sesuaikan Stok Produk
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[hsl(var(--muted))] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="card !p-3 mb-4">
          <p className="text-sm font-semibold">{product.name}</p>
          <p className="text-xs text-[hsl(var(--muted-fg))] font-mono">{product.sku}</p>
          <p className="text-xs mt-1">
            Stok saat ini: <strong>{product.stock}</strong>
            {maxCraftable !== null && (
              <span className="ml-2 text-[hsl(var(--muted-fg))]">
                · Maks. dari bahan: <strong className="text-blue-600 dark:text-blue-400">{maxCraftable} unit</strong>
              </span>
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-2">
              Penyesuaian (+/-)
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDelta((d) => d - 1)}
                className="w-9 h-9 rounded-lg border border-[hsl(var(--border))] flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="flex-1">
                <NumberInput
                  allowNegative
                  value={delta}
                  onChange={setDelta}
                  className={`w-full px-3 py-2 rounded-lg border text-center font-bold text-lg bg-[hsl(var(--background))] focus:outline-none focus:ring-2 ${
                    errors.delta
                      ? "border-red-500 focus:ring-red-500/30"
                      : "border-[hsl(var(--border))] focus:ring-blue-500/30"
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={() => setDelta((d) => d + 1)}
                className="w-9 h-9 rounded-lg border border-[hsl(var(--border))] flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-950/30 hover:text-emerald-600 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {errors.delta && (
              <p className="text-[11px] text-red-500 mt-1 text-center">{errors.delta}</p>
            )}
            {delta !== 0 && (
              <p className="text-xs text-center mt-2 font-semibold text-blue-600 dark:text-blue-400">
                Stok baru: {newStock}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
              Catatan *
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Tambah stok siap jual / opname"
              className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${
                errors.note
                  ? "border-red-500 focus:ring-red-500/30"
                  : "border-[hsl(var(--border))] focus:ring-blue-500/30"
              }`}
            />
            {errors.note && <p className="text-[11px] text-red-500 mt-0.5">{errors.note}</p>}
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[hsl(var(--border))] text-xs font-semibold hover:bg-[hsl(var(--muted))] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={exceedsMaterials || newStock < 0}
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// Add / Edit Product Modal (Susun Produk dari Stok & Kemasan)
// ============================================================

function ProductFormModal({
  editingProduct,
  onClose,
}: {
  editingProduct: Product | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const addProduct = useStore((s) => s.addProduct);
  const updateProduct = useStore((s) => s.updateProduct);
  const activeTenantId = useStore((s) => s.activeTenantId);
  const allRawMaterials = useStore((s) => s.rawMaterials);

  const rawMaterials = useMemo(
    () => (allRawMaterials ?? []).filter((m) => m.tenantId === activeTenantId),
    [allRawMaterials, activeTenantId]
  );

  const stokBahanList = useMemo(
    () => rawMaterials.filter((m) => m.category !== "kemasan"),
    [rawMaterials]
  );

  const kemasanList = useMemo(
    () => rawMaterials.filter((m) => m.category === "kemasan"),
    [rawMaterials]
  );

  const materialMap = useMemo(() => {
    const map = new Map<string, RawMaterial>();
    rawMaterials.forEach((m) => map.set(m.id, m));
    return map;
  }, [rawMaterials]);

  const [name, setName] = useState(editingProduct?.name ?? "");
  const [sku, setSku] = useState(editingProduct?.sku ?? "");
  const [recipe, setRecipe] = useState<RecipeItem[]>(editingProduct?.recipe ?? []);
  const [manualBuyPrice, setManualBuyPrice] = useState(
    editingProduct?.buyPrice ?? 0
  );
  const [sellPrice, setSellPrice] = useState(editingProduct?.sellPrice ?? 0);
  const [stock, setStock] = useState(editingProduct?.stock ?? 0);
  const [minStock, setMinStock] = useState(editingProduct?.minStock ?? 5);
  const [selectedMarkupPct, setSelectedMarkupPct] = useState<number | null>(null);
  const [customMarkupPct, setCustomMarkupPct] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Total modal otomatis dari semua komponen Stok & Bahan + Kemasan
  const recipeTotal = useMemo(
    () => recipe.reduce((sum, item) => sum + Math.round(item.subtotal || 0), 0),
    [recipe]
  );

  const effectiveBuyPrice = recipe.length > 0 ? recipeTotal : manualBuyPrice;

  // Estimasi maksimal unit produk yang bisa dibuat dari sisa stok komponen (dengan konversi satuan otomatis)
  const craftCapacity = useMemo(() => {
    if (recipe.length === 0) return null;
    const reqByMat = new Map<string, number>();
    for (const row of recipe) {
      const mat = materialMap.get(row.materialId);
      if (!mat || row.qty <= 0) return { maxUnits: 0, limitingName: row.materialName };
      const qtyInStockUnit = convertUnit(row.qty, row.unit, mat.unit || "pcs");
      if (qtyInStockUnit <= 0) return { maxUnits: 0, limitingName: mat.name };
      reqByMat.set(mat.id, (reqByMat.get(mat.id) ?? 0) + qtyInStockUnit);
    }
    let minUnits = Infinity;
    let limitingName = "";
    for (const [matId, need] of reqByMat.entries()) {
      const mat = materialMap.get(matId);
      if (!mat || need <= 0) return { maxUnits: 0, limitingName: "" };
      const possible = Math.floor((mat.stock + 1e-9) / need);
      if (possible < minUnits) {
        minUnits = possible;
        limitingName = mat.name;
      }
    }
    return {
      maxUnits: Number.isFinite(minUnits) ? Math.max(0, minUnits) : 0,
      limitingName,
    };
  }, [recipe, materialMap]);

  const maxCraftableUnits = craftCapacity?.maxUnits ?? null;
  const limitingMaterialName = craftCapacity?.limitingName ?? "";
  const exceedsMaterialStock = maxCraftableUnits !== null && stock > maxCraftableUnits;

  function syncSellPriceWithRecipe(nextRecipe: RecipeItem[]) {
    if (selectedMarkupPct !== null) {
      const nextTotal = nextRecipe.reduce((s, r) => s + Math.round(r.subtotal || 0), 0);
      if (nextTotal > 0) {
        setSellPrice(Math.round(nextTotal * (1 + selectedMarkupPct / 100)));
      }
    }
  }

  function addComponentRow(preferredCategory?: "stok_bahan" | "kemasan") {
    const sourceList =
      preferredCategory === "kemasan"
        ? kemasanList.length > 0
          ? kemasanList
          : rawMaterials
        : preferredCategory === "stok_bahan"
        ? stokBahanList.length > 0
          ? stokBahanList
          : rawMaterials
        : rawMaterials;

    if (sourceList.length === 0) return;

    // Pilih item pertama yang belum ada di daftar komponen jika tersedia
    const usedIds = new Set(recipe.map((r) => r.materialId));
    const candidate = sourceList.find((m) => !usedIds.has(m.id)) ?? sourceList[0];
    const stockUnit = candidate.unit || "pcs";
    const recipeUnit = getDefaultRecipeUnit(stockUnit);
    const defaultQty = 1;
    const costPerRecipeUnit = (candidate.avgCost || 0) * convertUnit(1, recipeUnit, stockUnit);
    const subtotal = calcConvertedSubtotal(defaultQty, recipeUnit, stockUnit, candidate.avgCost || 0);

    const nextRecipe: RecipeItem[] = [
      ...recipe,
      {
        materialId: candidate.id,
        materialName: candidate.name,
        qty: defaultQty,
        unit: recipeUnit,
        costPerUnit: costPerRecipeUnit,
        subtotal,
      },
    ];
    setRecipe(nextRecipe);
    syncSellPriceWithRecipe(nextRecipe);
  }

  function updateComponentMaterial(idx: number, materialId: string) {
    const mat = materialMap.get(materialId);
    if (!mat) return;
    const stockUnit = mat.unit || "pcs";
    const recipeUnit = getDefaultRecipeUnit(stockUnit);
    const costPerRecipeUnit = (mat.avgCost || 0) * convertUnit(1, recipeUnit, stockUnit);

    const nextRecipe = recipe.map((row, i) => {
      if (i !== idx) return row;
      const subtotal = calcConvertedSubtotal(row.qty || 0, recipeUnit, stockUnit, mat.avgCost || 0);
      return {
        ...row,
        materialId: mat.id,
        materialName: mat.name,
        unit: recipeUnit,
        costPerUnit: costPerRecipeUnit,
        subtotal,
      };
    });
    setRecipe(nextRecipe);
    syncSellPriceWithRecipe(nextRecipe);
  }

  function updateComponentUnit(idx: number, nextUnit: string) {
    const nextRecipe = recipe.map((row, i) => {
      if (i !== idx) return row;
      const mat = materialMap.get(row.materialId);
      const stockUnit = mat?.unit || row.unit || "pcs";
      const stockAvgCost = mat?.avgCost ?? row.costPerUnit ?? 0;
      const costPerRecipeUnit = stockAvgCost * convertUnit(1, nextUnit, stockUnit);
      const subtotal = calcConvertedSubtotal(row.qty || 0, nextUnit, stockUnit, stockAvgCost);
      return {
        ...row,
        unit: nextUnit,
        costPerUnit: costPerRecipeUnit,
        subtotal,
      };
    });
    setRecipe(nextRecipe);
    syncSellPriceWithRecipe(nextRecipe);
  }

  function updateComponentQty(idx: number, qty: number) {
    const cleanQty = Math.max(0, qty);
    const nextRecipe = recipe.map((row, i) => {
      if (i !== idx) return row;
      const mat = materialMap.get(row.materialId);
      const subtotal = mat
        ? calcConvertedSubtotal(cleanQty, row.unit, mat.unit || "pcs", mat.avgCost || 0)
        : Math.round(cleanQty * (row.costPerUnit || 0));
      return {
        ...row,
        qty: cleanQty,
        subtotal,
      };
    });
    setRecipe(nextRecipe);
    syncSellPriceWithRecipe(nextRecipe);
  }

  function removeComponentRow(idx: number) {
    const nextRecipe = recipe.filter((_, i) => i !== idx);
    setRecipe(nextRecipe);
    syncSellPriceWithRecipe(nextRecipe);
  }

  function applyMarkup(pct: number) {
    setSelectedMarkupPct(pct);
    setCustomMarkupPct(String(pct));
    if (effectiveBuyPrice > 0) {
      setSellPrice(Math.round(effectiveBuyPrice * (1 + pct / 100)));
    }
  }

  function handleCustomMarkupChange(val: string) {
    setCustomMarkupPct(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0) {
      setSelectedMarkupPct(num);
      if (effectiveBuyPrice > 0) {
        setSellPrice(Math.round(effectiveBuyPrice * (1 + num / 100)));
      }
    } else {
      setSelectedMarkupPct(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Nama produk wajib diisi.";
    if (sellPrice <= 0) errs.sellPrice = "Harga jual harus lebih dari Rp0.";
    if (recipe.some((r) => r.qty <= 0)) {
      errs.recipe = "Jumlah/takaran setiap komponen stok harus lebih dari 0.";
    }
    if (maxCraftableUnits !== null && stock > maxCraftableUnits) {
      errs.stock = `Stok siap jual tidak boleh melebihi kapasitas stok bahan & kemasan (maks. ${maxCraftableUnits} unit${limitingMaterialName ? `, dibatasi oleh ${limitingMaterialName}` : ""}).`;
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const finalSku =
      sku.trim() ||
      `PRD-${name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 4) || "ITEM"}-${String(Date.now()).slice(-3)}`;

    const payload = {
      name: name.trim(),
      sku: finalSku,
      productType: (recipe.length > 0 ? "produksi" : "dagang") as "dagang" | "produksi",
      trackStock: true,
      buyPrice: effectiveBuyPrice,
      avgCost: effectiveBuyPrice,
      sellPrice,
      stock: Math.max(0, stock),
      minStock: Math.max(0, minStock),
      recipe: recipe.length > 0 ? recipe : undefined,
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
    } else {
      addProduct(payload);
    }
    onClose();
  }

  const profit = sellPrice - effectiveBuyPrice;
  const marginPct = sellPrice > 0 ? Math.round((profit / sellPrice) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative bg-[hsl(var(--card))] rounded-2xl border border-[hsl(var(--border))] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-3 mb-5">
          <div>
            <h2 className="font-bold text-base flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-600" />
              {editingProduct ? "Ubah Produk" : "Buat Produk Baru"}
            </h2>
            <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5">
              Gabungkan komponen dari Stok &amp; Bahan serta Kemasan untuk membentuk 1 produk siap jual.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[hsl(var(--muted))] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Nama & SKU */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[hsl(var(--foreground))] block mb-1">
                Nama Produk <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                }}
                placeholder="Contoh: Es Kopi Susu Gula Aren / Paket Kemeja Box"
                className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${
                  errors.name
                    ? "border-red-500 focus:ring-red-500/30"
                    : "border-[hsl(var(--border))] focus:ring-blue-500/30"
                }`}
              />
              {errors.name && <p className="text-[11px] text-red-500 mt-0.5">{errors.name}</p>}
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--foreground))] block mb-1">
                Kode SKU <span className="font-normal text-[hsl(var(--muted-fg))]">(opsional)</span>
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Otomatis jika kosong"
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          {/* KOMPOSISI DARI STOK & KEMASAN */}
          <div className="p-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-[hsl(var(--foreground))] flex items-center gap-1.5">
                  <Boxes className="w-3.5 h-3.5 text-blue-600" />
                  Komposisi Produk (dari Stok &amp; Kemasan)
                </h3>
                <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-0.5">
                  Pilih barang, bahan baku, dan kemasan yang dipakai untuk membuat 1 unit produk ini.
                </p>
              </div>
              {rawMaterials.length > 0 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => addComponentRow("stok_bahan")}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Bahan / Barang
                  </button>
                  {kemasanList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => addComponentRow("kemasan")}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Kemasan
                    </button>
                  )}
                </div>
              )}
            </div>

            {errors.recipe && <p className="text-[11px] text-red-500">{errors.recipe}</p>}

            {rawMaterials.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[hsl(var(--border))] bg-[hsl(var(--card))] text-center space-y-2">
                <p className="text-xs text-[hsl(var(--muted-fg))]">
                  Belum ada stok &amp; kemasan yang tercatat. Catat belanja stok dulu di Pengeluaran, atau kamu juga bisa isi modal secara manual di bawah.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push("/pengeluaran");
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Ke Menu Pengeluaran →
                </button>
              </div>
            ) : recipe.length === 0 ? (
              <div className="p-3.5 rounded-xl border border-dashed border-[hsl(var(--border))] bg-[hsl(var(--card))] text-center">
                <p className="text-xs text-[hsl(var(--muted-fg))]">
                  Klik tombol <strong>+ Bahan / Barang</strong> atau <strong>+ Kemasan</strong> di atas untuk menyusun produk ini dari stok toko.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recipe.map((row, idx) => {
                  const mat = materialMap.get(row.materialId);
                  const isKemasan = mat?.category === "kemasan";
                  const compatibleUnits = getCompatibleUnits(mat?.unit || row.unit);
                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-center"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isKemasan ? "bg-amber-500" : "bg-blue-500"
                          }`}
                        />
                        <select
                          value={row.materialId}
                          onChange={(e) => updateComponentMaterial(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs font-medium cursor-pointer"
                        >
                          {stokBahanList.length > 0 && (
                            <optgroup label="Stok & Bahan">
                              {stokBahanList.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} (Sisa: {m.stock.toLocaleString()} {m.unit} · {formatRp(m.avgCost)}/{m.unit})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {kemasanList.length > 0 && (
                            <optgroup label="Kemasan">
                              {kemasanList.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} (Sisa: {m.stock.toLocaleString()} {m.unit} · {formatRp(m.avgCost)}/{m.unit})
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <NumberInput
                          min={0}
                          allowDecimal
                          value={row.qty}
                          onChange={(val) => updateComponentQty(idx, val)}
                          className="w-20 px-2 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs text-right font-semibold"
                        />
                        {compatibleUnits.length > 1 ? (
                          <select
                            value={row.unit}
                            onChange={(e) => updateComponentUnit(idx, e.target.value)}
                            aria-label="Satuan takaran"
                            className="px-2 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-xs font-mono font-semibold text-[hsl(var(--foreground))] cursor-pointer"
                          >
                            {compatibleUnits.map((u) => (
                              <option key={u.value} value={u.value}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] text-[hsl(var(--muted-fg))] font-mono w-12 truncate">
                            {row.unit}
                          </span>
                        )}
                      </div>

                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 text-right sm:w-24">
                        {formatRp(row.subtotal)}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeComponentRow(idx)}
                        className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[hsl(var(--muted-fg))] hover:text-red-500 justify-self-end cursor-pointer"
                        title="Hapus komponen"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}

                <div className="pt-2 border-t border-[hsl(var(--border))] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-[hsl(var(--muted-fg))]">
                    Total Modal Komposisi (Stok &amp; Kemasan):{" "}
                    <strong className="text-[hsl(var(--foreground))] text-sm">
                      {formatRp(recipeTotal)}
                    </strong>
                  </div>
                  {maxCraftableUnits !== null && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[hsl(var(--muted-fg))]">
                        Bisa dibuat dari stok:{" "}
                        <strong className="text-blue-600 dark:text-blue-400">
                          {maxCraftableUnits} unit
                        </strong>
                      </span>
                      {maxCraftableUnits > 0 && stock === 0 && (
                        <button
                          type="button"
                          onClick={() => setStock(maxCraftableUnits)}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 cursor-pointer"
                        >
                          Pakai sebagai Stok
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* MODAL & HARGA JUAL + KALKULATOR MARKUP */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[hsl(var(--foreground))] block mb-1">
                  Modal (HPP) per Produk (Rp)
                  {recipe.length > 0 && (
                    <span className="ml-1.5 text-[10px] font-normal text-blue-600 dark:text-blue-400">
                      (otomatis dari stok)
                    </span>
                  )}
                </label>
                {recipe.length > 0 ? (
                  <div className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-sm font-bold text-[hsl(var(--foreground))]">
                    {formatRp(effectiveBuyPrice)}
                  </div>
                ) : (
                  <NumberInput
                    min={0}
                    value={manualBuyPrice}
                    onChange={(val) => {
                      setManualBuyPrice(val);
                      if (selectedMarkupPct !== null && val > 0) {
                        setSellPrice(Math.round(val * (1 + selectedMarkupPct / 100)));
                      }
                    }}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-[hsl(var(--foreground))] block mb-1">
                  Harga Jual (Rp) <span className="text-red-500">*</span>
                </label>
                <NumberInput
                  min={0}
                  value={sellPrice}
                  onChange={(val) => {
                    setSellPrice(val);
                    setSelectedMarkupPct(null);
                    if (errors.sellPrice) setErrors((p) => ({ ...p, sellPrice: "" }));
                  }}
                  placeholder="0"
                  className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm font-bold focus:outline-none focus:ring-2 ${
                    errors.sellPrice
                      ? "border-red-500 focus:ring-red-500/30"
                      : "border-[hsl(var(--border))] focus:ring-blue-500/30"
                  }`}
                />
                {errors.sellPrice && (
                  <p className="text-[11px] text-red-500 mt-0.5">{errors.sellPrice}</p>
                )}
              </div>
            </div>

            {/* Shortcut Markup */}
            <div className="p-3 rounded-xl bg-[hsl(var(--muted))]/60 border border-[hsl(var(--border))] space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] font-semibold text-[hsl(var(--muted-fg))] flex items-center gap-1">
                  <Calculator className="w-3.5 h-3.5 text-blue-500" />
                  Bantu Hitung Harga Jual (Markup):
                </span>
                {sellPrice > 0 && (
                  <span
                    className={`text-xs font-bold ${
                      profit >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-500"
                    }`}
                  >
                    Untung: {formatRp(profit)} ({marginPct}%)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[10, 20, 30, 50, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyMarkup(pct)}
                    disabled={effectiveBuyPrice <= 0}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                      selectedMarkupPct === pct
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-[hsl(var(--card))] border-[hsl(var(--border))] hover:border-blue-400"
                    }`}
                  >
                    +{pct}%
                  </button>
                ))}
                <div className="flex items-center gap-1 ml-auto">
                  <input
                    type="number"
                    min={0}
                    value={customMarkupPct}
                    onChange={(e) => handleCustomMarkupChange(e.target.value)}
                    disabled={effectiveBuyPrice <= 0}
                    placeholder="Custom"
                    className="w-16 px-2 py-1 text-xs rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-right disabled:opacity-40"
                  />
                  <span className="text-xs text-[hsl(var(--muted-fg))] font-semibold">%</span>
                </div>
              </div>
            </div>
          </div>

          {/* STOK SIAP JUAL & MIN STOK */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[hsl(var(--foreground))]">
                  Stok Siap Jual
                </label>
                {maxCraftableUnits !== null && (
                  <span className="text-[10px] font-semibold text-[hsl(var(--muted-fg))]">
                    Maks: {maxCraftableUnits} unit
                  </span>
                )}
              </div>
              <NumberInput
                min={0}
                max={maxCraftableUnits ?? undefined}
                value={stock}
                onChange={(val) => {
                  setStock(val);
                  if (errors.stock) setErrors((p) => ({ ...p, stock: "" }));
                }}
                className={`w-full px-3 py-2 rounded-lg border bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 ${
                  exceedsMaterialStock || errors.stock
                    ? "border-red-500 focus:ring-red-500/30"
                    : "border-[hsl(var(--border))] focus:ring-blue-500/30"
                }`}
              />
              {(exceedsMaterialStock || errors.stock) && (
                <div className="mt-1 flex items-start justify-between gap-2 text-[11px] text-red-500">
                  <span>
                    {errors.stock ||
                      `Melebihi sisa stok bahan & kemasan (maks. ${maxCraftableUnits} unit${limitingMaterialName ? `, dibatasi oleh ${limitingMaterialName}` : ""}).`}
                  </span>
                  {maxCraftableUnits !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setStock(maxCraftableUnits);
                        setErrors((p) => ({ ...p, stock: "" }));
                      }}
                      className="shrink-0 font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Set {maxCraftableUnits}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--foreground))] block mb-1">
                Batas Minimum (Alert)
              </label>
              <NumberInput
                min={0}
                value={minStock}
                onChange={setMinStock}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-3 border-t border-[hsl(var(--border))]">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[hsl(var(--border))] text-sm font-semibold hover:bg-[hsl(var(--muted))] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={exceedsMaterialStock}
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {exceedsMaterialStock
                ? `Maks. ${maxCraftableUnits} Unit`
                : editingProduct
                ? "Simpan Perubahan"
                : "Simpan Produk"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// Main Produk Page (Katalog Produk Tunggal)
// ============================================================

export default function ProdukPage() {
  const { canManage } = usePermission("produk");
  const { canView: canViewFinance } = usePermission("laporan_keuangan");
  const rawProducts = useStore((s) => s.products);
  const allRawMaterials = useStore((s) => s.rawMaterials);
  const deleteProduct = useStore((s) => s.deleteProduct);
  const activeTenantId = useStore((s) => s.activeTenantId);

  const [search, setSearch] = useState("");
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [ledgerProduct, setLedgerProduct] = useState<Product | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);

  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );

  const materialMap = useMemo(() => {
    const map = new Map<string, RawMaterial>();
    (allRawMaterials ?? [])
      .filter((m) => m.tenantId === activeTenantId)
      .forEach((m) => map.set(m.id, m));
    return map;
  }, [allRawMaterials, activeTenantId]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.recipe ?? []).some((r) => r.materialName.toLowerCase().includes(q))
    );
  }, [products, search]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.trackStock !== false && p.stock <= p.minStock).length,
    [products]
  );

  const avgMarginPct = useMemo(() => {
    const valid = products.filter((p) => p.sellPrice > 0);
    if (valid.length === 0) return 0;
    const sumPct = valid.reduce((s, p) => {
      const cost = p.avgCost ?? p.buyPrice;
      return s + ((p.sellPrice - cost) / p.sellPrice) * 100;
    }, 0);
    return Math.round(sumPct / valid.length);
  }, [products]);

  return (
    <DashboardLayout
      title="Produk"
      subtitle={`${products.length} produk siap jual`}
      requiredModule="produk"
    >
      <div className="space-y-5 animate-fade-in pb-12">
        <PageIntro
          title="Katalog Produk"
          description="Buat dan kelola produk siap jual dengan menggabungkan komponen dari Stok & Bahan serta Kemasan toko Anda."
          badge={`${products.length} Produk`}
          guideTitle="Panduan Katalog Produk"
          guideSteps={[
            "Klik 'Tambah Produk' untuk membuat produk siap jual baru dari stok yang sudah kamu beli di menu Pengeluaran.",
            "Pilih satu atau beberapa item dari Stok & Bahan serta Kemasan (misal biji kopi + susu + cup + box) — Modal (HPP) langsung dihitung otomatis.",
            "Gunakan kalkulator markup (+10%, +20%, +30%, dll.) untuk menentukan harga jual dengan margin aman.",
            "Saat produk ini terjual di menu Penjualan, stok produk serta stok bahan & kemasan penyusunnya otomatis ikut terpotong.",
          ]}
          actions={
            canManage ? (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setShowProductModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Produk
              </button>
            ) : undefined
          }
        />

        {/* Ringkasan KPI Produk */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card !p-4">
            <p className="text-xs text-[hsl(var(--muted-fg))] font-medium">Total Produk Siap Jual</p>
            <p className="text-2xl font-extrabold mt-1">{products.length}</p>
            <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
              Tersedia untuk dipilih saat transaksi Penjualan
            </p>
          </div>
          <div className="card !p-4">
            <p className="text-xs text-[hsl(var(--muted-fg))] font-medium">Rata-rata Margin Laba</p>
            <p className="text-2xl font-extrabold mt-1 text-emerald-600 dark:text-emerald-400">
              {avgMarginPct}%
            </p>
            <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
              Dihitung dari harga jual dikurangi modal komposisi
            </p>
          </div>
          <div className="card !p-4">
            <p className="text-xs text-[hsl(var(--muted-fg))] font-medium">Stok Produk Menipis</p>
            <p
              className={`text-2xl font-extrabold mt-1 ${
                lowStockCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-[hsl(var(--foreground))]"
              }`}
            >
              {lowStockCount}
            </p>
            <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
              {lowStockCount > 0 ? "Produk di bawah batas minimum alert" : "Semua stok produk aman"}
            </p>
          </div>
        </div>

        {/* Search */}
        {products.length > 0 && (
          <div className="flex justify-end">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[hsl(var(--muted-fg))] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama produk, SKU, atau bahan..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>
        )}

        {/* Daftar Produk */}
        {filteredProducts.length === 0 ? (
          <EmptyState
            icon={<Package className="w-7 h-7 text-blue-600" />}
            title={products.length === 0 ? "Belum Ada Produk" : "Produk Tidak Ditemukan"}
            description={
              products.length === 0
                ? "Buat produk siap jual pertamamu dengan mengambil komponen dari Stok & Bahan serta Kemasan toko."
                : "Coba ubah kata kunci pencarianmu."
            }
            actionLabel={products.length === 0 && canManage ? "Tambah Produk Pertama" : undefined}
            onAction={
              products.length === 0 && canManage
                ? () => {
                    setEditingProduct(null);
                    setShowProductModal(true);
                  }
                : undefined
            }
          />
        ) : (
          <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50">
                    <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">
                      Produk
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">
                      Komposisi (Stok &amp; Kemasan)
                    </th>
                    {canViewFinance && (
                      <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">
                        Modal (HPP)
                      </th>
                    )}
                    <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">
                      Harga Jual &amp; Margin
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">
                      Stok
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const cost = p.avgCost ?? p.buyPrice;
                    const profit = p.sellPrice - cost;
                    const margin = p.sellPrice > 0 ? Math.round((profit / p.sellPrice) * 100) : 0;
                    const isLow = p.trackStock !== false && p.stock <= p.minStock;
                    const components = p.recipe ?? [];

                    return (
                      <tr
                        key={p.id}
                        className="border-b border-[hsl(var(--border))] last:border-b-0 hover:bg-[hsl(var(--muted))]/40 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[hsl(var(--foreground))]">{p.name}</div>
                          <div className="text-[11px] font-mono text-[hsl(var(--muted-fg))]">{p.sku}</div>
                        </td>

                        <td className="px-4 py-3">
                          {components.length === 0 ? (
                            <span className="text-xs text-[hsl(var(--muted-fg))] italic">
                              Modal manual
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {components.map((comp, i) => {
                                const mat = materialMap.get(comp.materialId);
                                const isKemasan = mat?.category === "kemasan";
                                return (
                                  <span
                                    key={`${comp.materialId}-${i}`}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                      isKemasan
                                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                        : "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                                    }`}
                                  >
                                    {comp.materialName} ({comp.qty} {comp.unit})
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        {canViewFinance && (
                          <td className="px-4 py-3 font-medium text-xs">
                            {formatRp(cost)}
                          </td>
                        )}

                        <td className="px-4 py-3">
                          <div className="font-bold text-[hsl(var(--foreground))]">
                            {formatRp(p.sellPrice)}
                          </div>
                          {canViewFinance && (
                            <div
                              className={`text-[11px] font-semibold ${
                                profit >= 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-500"
                              }`}
                            >
                              +{formatRp(profit)} ({margin}%)
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold">{p.stock}</span>
                            {isLow && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400"
                                title={`Di bawah batas minimum (${p.minStock})`}
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setLedgerProduct(p)}
                              title="Riwayat mutasi stok"
                              className="p-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-blue-600 transition-colors cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setAdjustTarget(p)}
                                  title="Sesuaikan stok produk"
                                  className="p-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-emerald-600 transition-colors cursor-pointer"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(p);
                                    setShowProductModal(true);
                                  }}
                                  title="Ubah produk & komposisi"
                                  className="p-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-blue-600 transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`Hapus produk "${p.name}" dari katalog?`)) {
                                      deleteProduct(p.id);
                                    }
                                  }}
                                  title="Hapus produk"
                                  className="p-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-red-50 dark:hover:bg-red-950/40 text-[hsl(var(--muted-fg))] hover:text-red-600 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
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

      {showProductModal && (
        <ProductFormModal
          editingProduct={editingProduct}
          onClose={() => {
            setShowProductModal(false);
            setEditingProduct(null);
          }}
        />
      )}

      {ledgerProduct && (
        <StockLedgerDrawer
          product={ledgerProduct}
          onClose={() => setLedgerProduct(null)}
        />
      )}

      {adjustTarget && (
        <AdjustProductStockModal
          product={adjustTarget}
          onClose={() => setAdjustTarget(null)}
        />
      )}
    </DashboardLayout>
  );
}
