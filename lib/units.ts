// ============================================================
// USAHA.IN — Unit Conversion Helper (Weight, Volume, Length, Count)
// ============================================================

export interface UnitFamily {
  id: "weight" | "volume" | "length" | "count";
  baseUnit: string;
  /** Factor to convert 1 unit -> baseUnit */
  factors: Record<string, number>;
  /** Ordered options displayed in recipe unit selector */
  options: Array<{ value: string; label: string }>;
}

const UNIT_FAMILIES: UnitFamily[] = [
  {
    id: "weight",
    baseUnit: "gram",
    factors: {
      gram: 1,
      g: 1,
      gr: 1,
      ons: 100,
      kg: 1000,
      kilogram: 1000,
    },
    options: [
      { value: "gram", label: "gram" },
      { value: "ons", label: "ons" },
      { value: "kg", label: "kg" },
    ],
  },
  {
    id: "volume",
    baseUnit: "ml",
    factors: {
      ml: 1,
      cc: 1,
      liter: 1000,
      l: 1000,
      ltr: 1000,
    },
    options: [
      { value: "ml", label: "ml" },
      { value: "liter", label: "liter" },
    ],
  },
  {
    id: "length",
    baseUnit: "cm",
    factors: {
      cm: 1,
      meter: 100,
      m: 100,
      yard: 91.44,
    },
    options: [
      { value: "cm", label: "cm" },
      { value: "meter", label: "meter" },
      { value: "yard", label: "yard" },
    ],
  },
  {
    id: "count",
    baseUnit: "pcs",
    factors: {
      pcs: 1,
      buah: 1,
      biji: 1,
      butir: 1,
      lusin: 12,
      kodi: 20,
    },
    options: [
      { value: "pcs", label: "pcs" },
      { value: "lusin", label: "lusin" },
      { value: "kodi", label: "kodi" },
    ],
  },
];

function normalizeUnitKey(unit?: string): string {
  return (unit ?? "").trim().toLowerCase();
}

export function findUnitFamily(unit?: string): UnitFamily | null {
  const key = normalizeUnitKey(unit);
  if (!key) return null;
  return UNIT_FAMILIES.find((f) => key in f.factors) ?? null;
}

/**
 * Daftar satuan yang kompatibel dengan satuan stok bahan (mis. liter -> [ml, liter]).
 * Jika satuan tidak punya konversi (mis. roll, box, ikat), kembalikan satuan aslinya saja.
 */
export function getCompatibleUnits(
  stockUnit?: string
): Array<{ value: string; label: string }> {
  const clean = (stockUnit ?? "pcs").trim() || "pcs";
  const family = findUnitFamily(clean);
  if (!family) {
    return [{ value: clean, label: clean }];
  }
  const hasExact = family.options.some(
    (o) => normalizeUnitKey(o.value) === normalizeUnitKey(clean)
  );
  if (hasExact) return family.options;
  return [{ value: clean, label: clean }, ...family.options];
}

/**
 * Satuan default yang paling nyaman saat menyusun takaran produk.
 * Contoh: stok liter -> default ml, stok kg -> default gram, stok lusin/kodi -> default pcs.
 */
export function getDefaultRecipeUnit(stockUnit?: string): string {
  const clean = (stockUnit ?? "pcs").trim() || "pcs";
  const key = normalizeUnitKey(clean);
  if (key === "liter" || key === "l" || key === "ltr") return "ml";
  if (key === "kg" || key === "kilogram" || key === "ons") return "gram";
  if (key === "lusin" || key === "kodi") return "pcs";
  return clean;
}

/**
 * Konversi kuantitas dari satu satuan ke satuan lain dalam keluarga satuan yang sama.
 * Contoh: convertUnit(300, "ml", "liter") === 0.3
 */
export function convertUnit(
  qty: number,
  fromUnit?: string,
  toUnit?: string
): number {
  if (!Number.isFinite(qty) || qty === 0) return 0;
  const fromKey = normalizeUnitKey(fromUnit);
  const toKey = normalizeUnitKey(toUnit);
  if (!fromKey || !toKey || fromKey === toKey) return qty;

  const fromFamily = findUnitFamily(fromKey);
  const toFamily = findUnitFamily(toKey);
  if (!fromFamily || !toFamily || fromFamily.id !== toFamily.id) {
    return qty;
  }

  const fromFactor = fromFamily.factors[fromKey];
  const toFactor = toFamily.factors[toKey];
  if (!fromFactor || !toFactor) return qty;

  return (qty * fromFactor) / toFactor;
}

/**
 * Hitung biaya modal untuk pemakaian `qty` dalam `recipeUnit`,
 * jika stok tersimpan dalam `stockUnit` dengan modal `stockAvgCost` per `stockUnit`.
 */
export function calcConvertedSubtotal(
  qty: number,
  recipeUnit: string,
  stockUnit: string,
  stockAvgCost: number
): number {
  const qtyInStockUnit = convertUnit(qty, recipeUnit, stockUnit);
  return Math.round(qtyInStockUnit * (stockAvgCost || 0));
}
