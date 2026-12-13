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
  AlertTriangle,
  Boxes,
  Edit2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { RawMaterial } from "@/types";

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

const PRESET_UNITS = new Set<string>(
  STOCK_UNIT_GROUPS.flatMap((g) => g.options.map((o) => o.value))
);

// ============================================================
// Edit Stock Item Modal
// ============================================================

function EditStockModal({
  material,
  onClose,
}: {
  material: RawMaterial;
  onClose: () => void;
}) {
  const updateRawMaterial = useStore((s) => s.updateRawMaterial);
  const initialCategory: "dagang" | "kemasan" =
    material.category === "kemasan" ? "kemasan" : "dagang";
  const initialUnit = material.unit || "pcs";

  const [name, setName] = useState(material.name);
  const [category, setCategory] = useState<"dagang" | "kemasan">(initialCategory);
  const [unit, setUnit] = useState(initialUnit);
  const [isCustomUnit, setIsCustomUnit] = useState(!PRESET_UNITS.has(initialUnit));
  const [stock, setStock] = useState(material.stock);
  const [minStock, setMinStock] = useState(material.minStock);
  const [avgCost, setAvgCost] = useState(material.avgCost);
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Nama barang / bahan wajib diisi.");
      return;
    }
    if (!unit.trim()) {
      setError("Satuan wajib diisi.");
      return;
    }
    updateRawMaterial(material.id, {
      name: name.trim(),
      category,
      unit: unit.trim(),
      stock: Math.max(0, stock),
      minStock: Math.max(0, minStock),
      avgCost: Math.max(0, avgCost),
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative bg-[hsl(var(--card))] rounded-2xl border border-[hsl(var(--border))] shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 border-b border-[hsl(var(--border))] pb-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Edit2 className="w-4 h-4 text-blue-500" />
            Ubah Data Stok
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
              Nama Barang / Bahan / Kemasan *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
                Kategori Stok
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as "dagang" | "kemasan")}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm cursor-pointer"
              >
                <option value="dagang">Stok &amp; Bahan</option>
                <option value="kemasan">Kemasan</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
                Satuan
              </label>
              <select
                value={isCustomUnit ? "__custom__" : unit}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__custom__") {
                    setIsCustomUnit(true);
                    if (PRESET_UNITS.has(unit)) setUnit("");
                  } else {
                    setIsCustomUnit(false);
                    setUnit(val);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm cursor-pointer"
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

          {isCustomUnit && (
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
                Nama Satuan Kustom *
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Contoh: ikat, ekor, sak, rim"
                className="w-full px-3 py-2 rounded-lg border border-blue-300 dark:border-blue-800 bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
                Sisa Stok ({unit || "satuan"})
              </label>
              <NumberInput
                min={0}
                allowDecimal
                value={stock}
                onChange={setStock}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
                Batas Minimum Alert
              </label>
              <NumberInput
                min={0}
                value={minStock}
                onChange={setMinStock}
                className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[hsl(var(--muted-fg))] block mb-1">
              Modal Dasar / {unit || "satuan"} (Rp)
            </label>
            <NumberInput
              min={0}
              value={avgCost}
              onChange={setAvgCost}
              className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex gap-2.5 pt-2 border-t border-[hsl(var(--border))]">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[hsl(var(--border))] text-xs font-semibold hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// Main Stok Page (2 Categories: Stok & Bahan | Kemasan)
// ============================================================

export default function StokPage() {
  const router = useRouter();
  const { canManage } = usePermission("stok");
  const allRawMaterials = useStore((s) => s.rawMaterials);
  const deleteRawMaterial = useStore((s) => s.deleteRawMaterial);
  const activeTenantId = useStore((s) => s.activeTenantId);

  const [categoryFilter, setCategoryFilter] = useState<"all" | "stok_bahan" | "kemasan">("all");
  const [search, setSearch] = useState("");
  const [editingMaterial, setEditingMaterial] = useState<RawMaterial | null>(null);

  const materials = useMemo(
    () => (allRawMaterials ?? []).filter((m) => m.tenantId === activeTenantId),
    [allRawMaterials, activeTenantId]
  );

  const stokBahanCount = useMemo(
    () => materials.filter((m) => m.category !== "kemasan").length,
    [materials]
  );

  const kemasanCount = useMemo(
    () => materials.filter((m) => m.category === "kemasan").length,
    [materials]
  );

  const lowStockCount = useMemo(
    () => materials.filter((m) => m.stock <= m.minStock).length,
    [materials]
  );

  const totalAssetValue = useMemo(
    () => materials.reduce((sum, m) => sum + Math.max(0, m.stock) * (m.avgCost || 0), 0),
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      const isKemasan = m.category === "kemasan";
      if (categoryFilter === "stok_bahan" && isKemasan) return false;
      if (categoryFilter === "kemasan" && !isKemasan) return false;
      if (q && !m.name.toLowerCase().includes(q) && !(m.unit || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [materials, categoryFilter, search]);

  return (
    <DashboardLayout
      title="Stok"
      subtitle={`${stokBahanCount} stok & bahan · ${kemasanCount} kemasan`}
      requiredModule="stok"
    >
      <div className="space-y-5 animate-fade-in pb-12">
        <PageIntro
          title="Stok & Persediaan"
          description="Daftar seluruh stok hasil belanja dari menu Pengeluaran, terbagi ke dalam 2 kategori: Stok & Bahan serta Kemasan."
          badge={`${materials.length} Item Stok`}
          guideTitle="Panduan Manajemen Stok"
          guideSteps={[
            "Stok otomatis bertambah setiap kali kamu mencatat belanja pada menu Pengeluaran dengan kategori 'Belanja Stok & Bahan' atau 'Kemasan'.",
            "Gunakan kategori 'Stok & Bahan' untuk barang dagangan/bahan baku, dan 'Kemasan' untuk cup, box, plastik, atau perlengkapan packing.",
            "Seluruh item di halaman ini dapat langsung dipilih untuk menyusun komposisi produk siap jual di halaman Produk.",
            "Stok otomatis berkurang saat produk yang menggunakan komponen ini terjual di menu Penjualan.",
          ]}
          actions={
            <button
              type="button"
              onClick={() => router.push("/pengeluaran")}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Belanja Stok di Pengeluaran
            </button>
          }
        />

        {/* Ringkasan KPI Stok */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card !p-4">
            <p className="text-xs text-[hsl(var(--muted-fg))] font-medium">Total Item Tersimpan</p>
            <p className="text-2xl font-extrabold mt-1">{materials.length}</p>
            <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
              {stokBahanCount} Stok &amp; Bahan · {kemasanCount} Kemasan
            </p>
          </div>
          <div className="card !p-4">
            <p className="text-xs text-[hsl(var(--muted-fg))] font-medium">Total Nilai Aset Stok</p>
            <p className="text-2xl font-extrabold mt-1 text-emerald-600 dark:text-emerald-400">
              {formatRp(totalAssetValue)}
            </p>
            <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
              Akumulasi sisa stok × modal dasar per satuan
            </p>
          </div>
          <div className="card !p-4">
            <p className="text-xs text-[hsl(var(--muted-fg))] font-medium">Perlu Segera Restock</p>
            <p className={`text-2xl font-extrabold mt-1 ${lowStockCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-[hsl(var(--foreground))]"}`}>
              {lowStockCount}
            </p>
            <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
              {lowStockCount > 0 ? "Item di bawah batas minimum alert" : "Semua persediaan dalam kondisi aman"}
            </p>
          </div>
        </div>

        {/* Filter 2 Kategori + Pencarian */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { value: "all" as const, label: `Semua (${materials.length})` },
              { value: "stok_bahan" as const, label: `Stok & Bahan (${stokBahanCount})` },
              { value: "kemasan" as const, label: `Kemasan (${kemasanCount})` },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setCategoryFilter(tab.value)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  categoryFilter === tab.value
                    ? tab.value === "kemasan"
                      ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 shadow-xs"
                      : "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 shadow-xs"
                    : "border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[hsl(var(--muted-fg))] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang / satuan..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
        </div>

        {/* Tabel Stok */}
        {filteredMaterials.length === 0 ? (
          <EmptyState
            icon={<Boxes className="w-7 h-7 text-blue-500" />}
            title={
              materials.length === 0
                ? "Belum Ada Stok Tersimpan"
                : "Tidak Ada Stok yang Cocok"
            }
            description={
              materials.length === 0
                ? "Stok barang, bahan baku, dan kemasan akan otomatis muncul di sini setiap kali kamu mencatat belanja kategori 'Belanja Stok & Bahan' atau 'Kemasan' di menu Pengeluaran."
                : "Coba ubah filter kategori atau kata kunci pencarian."
            }
            actionLabel={materials.length === 0 ? "Catat Belanja di Pengeluaran" : undefined}
            onAction={materials.length === 0 ? () => router.push("/pengeluaran") : undefined}
          />
        ) : (
          <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50">
                    {[
                      "Nama Barang / Bahan / Kemasan",
                      "Kategori",
                      "Satuan",
                      "Sisa Stok",
                      "Modal Dasar / Satuan",
                      "Total Nilai Aset",
                      "Status",
                      ...(canManage ? ["Aksi"] : []),
                    ].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredMaterials.map((m) => {
                    const isKemasan = m.category === "kemasan";
                    const isLow = m.stock <= m.minStock;
                    const totalAsset = Math.max(0, m.stock) * (m.avgCost || 0);
                    return (
                      <tr
                        key={m.id}
                        className="border-b border-[hsl(var(--border))] last:border-b-0 hover:bg-[hsl(var(--muted))]/40 transition-colors"
                      >
                        <td className="px-4 py-3 font-semibold text-[hsl(var(--foreground))]">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isKemasan ? "bg-amber-500" : "bg-blue-500"
                              }`}
                            />
                            <span>{m.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {isKemasan ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              <Boxes className="w-3 h-3" />
                              Kemasan
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                              <Package className="w-3 h-3" />
                              Stok &amp; Bahan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[hsl(var(--muted-fg))]">
                          {m.unit || "pcs"}
                        </td>
                        <td className="px-4 py-3 font-bold">
                          {m.stock.toLocaleString()} {m.unit || "pcs"}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {formatRp(m.avgCost || 0)} / {m.unit || "pcs"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatRp(totalAsset)}
                        </td>
                        <td className="px-4 py-3">
                          {isLow ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Menipis (≤ {m.minStock})
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              Aman
                            </span>
                          )}
                        </td>
                        {canManage && (
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingMaterial(m)}
                                title="Ubah data stok"
                                className="p-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-blue-600 transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`Hapus "${m.name}" dari daftar stok?`)) {
                                    deleteRawMaterial(m.id);
                                  }
                                }}
                                title="Hapus dari stok"
                                className="p-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-red-50 dark:hover:bg-red-950/40 text-[hsl(var(--muted-fg))] hover:text-red-600 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {editingMaterial && (
        <EditStockModal
          material={editingMaterial}
          onClose={() => setEditingMaterial(null)}
        />
      )}
    </DashboardLayout>
  );
}
