// ============================================================
// USAHA.IN — Centralized Business Playbook (PB-01 .. PB-09)
// Single source of truth for Dashboard Strategy Quests & AI Copilot
// Synced with Playbook_AI_Business_Copilot_UsahaIn.md (v1.1)
// ============================================================

import type {
  Expense,
  ExpenseCategory,
  FixedCostItem,
  Order,
  Product,
  RawMaterial,
} from "@/types";
import {
  calcCashPosition,
  calcHealthScore,
  calcOverdueReceivables,
  formatRp,
} from "@/lib/finance";

// ============================================================
// PART 1: Dashboard & AI Shared Quest / Playbook Evaluator
// ============================================================

export interface MainQuest {
  id: string;
  title: string;
  reason: string;
  completed: boolean;
  progressText?: string;
  ctaLabel: string;
  href: string;
}

export interface QuestLevel {
  level: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  quests: MainQuest[];
}

export interface PriorityQuest {
  id: string;
  badge: string;
  tone: "red" | "amber" | "blue" | "emerald";
  title: string;
  reason: string;
  ctaLabel: string;
  href: string;
}

export interface PlaybookEvaluation {
  levels: QuestLevel[];
  allMainQuests: MainQuest[];
  completedCount: number;
  totalCount: number;
  progressPct: number;
  allComplete: boolean;
  activeLevel: QuestLevel;
  nextMainQuest: MainQuest | null;
  priorityQuests: PriorityQuest[];
}

export interface PlaybookSummaryForAI {
  activeLevel: number;
  activeLevelTitle: string;
  completedMissions: number;
  totalMissions: number;
  progressPct: number;
  pendingMainMissions: Array<{ title: string; progress: string; menu: string }>;
  todayPriorities: Array<{ priority: string; title: string; reason: string; menu: string }>;
}

const ROUTE_TO_MENU: Record<string, string> = {
  "/pengaturan": "Pengaturan",
  "/pengeluaran": "Pengeluaran",
  "/produk": "Produk",
  "/stok": "Stok",
  "/penjualan": "Penjualan",
  "/pembayaran": "Tagihan dan Utang",
  "/pengiriman": "Pengiriman",
  "/keuangan": "Laporan Keuangan",
  "/analitik": "Saran dan Analisis",
  "/copilot": "Tanya AI",
};

export function evaluateBusinessPlaybook(params: {
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  rawMaterials: RawMaterial[];
  expenseCategories: ExpenseCategory[];
  initialCash: number;
  fixedCosts: FixedCostItem[];
  now: number;
}): PlaybookEvaluation {
  const {
    orders,
    expenses,
    products,
    rawMaterials,
    expenseCategories,
    initialCash,
    fixedCosts,
    now,
  } = params;

  const monthlyFixedCosts = fixedCosts.reduce((sum, fc) => sum + fc.amount, 0);
  const effectiveNow = now > 0 ? now : 0;

  const cashPos = calcCashPosition(
    orders,
    expenses,
    effectiveNow,
    initialCash,
    monthlyFixedCosts
  );
  const healthScore = calcHealthScore(
    orders,
    expenses,
    products,
    expenseCategories,
    effectiveNow,
    initialCash
  );
  const overdueReceivables =
    effectiveNow > 0
      ? calcOverdueReceivables(orders, effectiveNow)
      : { total: 0, count: 0, items: [] };

  const validOrders = orders.filter((o) => !o.voided);
  const paidOrders = validOrders.filter((o) => o.paymentStatus === "lunas");

  const hasStockPurchase =
    rawMaterials.length > 0 ||
    expenses.some(
      (e) =>
        e.categoryId === "cat-belanja-stok" ||
        e.categoryId === "cat-belanja-dagang" ||
        e.categoryId === "cat-belanja-bahan" ||
        e.categoryId === "cat-kemasan"
    );

  const healthyMarginProducts = products.filter((p) => {
    const cost = p.avgCost ?? p.buyPrice ?? 0;
    if (p.sellPrice <= 0) return false;
    const marginPct = ((p.sellPrice - cost) / p.sellPrice) * 100;
    return marginPct >= 20;
  });

  const thinMarginProducts = products.filter((p) => {
    const cost = p.avgCost ?? p.buyPrice ?? 0;
    if (p.sellPrice <= 0) return true;
    const marginPct = ((p.sellPrice - cost) / p.sellPrice) * 100;
    return marginPct < 20;
  });

  const lowStockMaterials = rawMaterials.filter((m) => m.stock <= m.minStock);

  const overdueOrSoonPayables =
    effectiveNow > 0
      ? expenses.filter((e) => {
          if (e.isPrive || e.paid || !e.dueDate) return false;
          return new Date(e.dueDate).getTime() <= effectiveNow + 7 * 86400000;
        })
      : [];

  const overduePayables =
    effectiveNow > 0
      ? expenses.filter(
          (e) =>
            !e.isPrive &&
            !e.paid &&
            e.dueDate &&
            new Date(e.dueDate).getTime() < effectiveNow
        )
      : [];

  const pendingShipments = validOrders.filter(
    (o) =>
      o.shipmentStatus === "baru" ||
      o.shipmentStatus === "diproses" ||
      o.shipmentStatus === "dikemas"
  );

  const dioComponent = healthScore.components.find(
    (c) =>
      c.name === "Perputaran Persediaan (DIO)" || c.name === "Perputaran Stok"
  );
  const dioScore = dioComponent?.score ?? 0;

  const levels: QuestLevel[] = [
    {
      level: 1,
      shortTitle: "Fondasi",
      title: "Level 1 · Fondasi Toko",
      subtitle:
        "Rapikan modal awal dan biaya tetap agar hitungan kas usaha selalu akurat.",
      quests: [
        {
          id: "setup-initial-cash",
          title: "Tentukan Modal / Kas Awal Usaha",
          reason:
            "Jadi patokan agar uang modal usaha selalu terlindungi dan tidak tercampur uang pribadi.",
          completed: initialCash > 0,
          progressText: initialCash > 0 ? formatRp(initialCash) : "Belum diisi",
          ctaLabel: "Atur Modal",
          href: "/pengaturan",
        },
        {
          id: "setup-fixed-costs",
          title: "Catat Biaya Tetap Bulanan",
          reason:
            "Masukkan listrik, sewa, kuota, atau gaji agar hitungan Batas Aman Tarik Laba akurat.",
          completed: fixedCosts.length > 0 && monthlyFixedCosts > 0,
          progressText:
            monthlyFixedCosts > 0
              ? `${fixedCosts.length} pos · ${formatRp(monthlyFixedCosts)}/bln`
              : "Belum diisi",
          ctaLabel: "Isi Biaya Tetap",
          href: "/pengaturan",
        },
      ],
    },
    {
      level: 2,
      shortTitle: "Siap Jualan",
      title: "Level 2 · Siap Jualan",
      subtitle:
        "Siapkan bahan, kemasan, dan racik produk dengan harga jual yang menguntungkan.",
      quests: [
        {
          id: "first-stock-purchase",
          title: "Catat Belanja Stok & Kemasan",
          reason:
            "Setiap belanja stok otomatis masuk ke inventori dan menghitung modal satuan (HPP).",
          completed: hasStockPurchase,
          progressText:
            rawMaterials.length > 0
              ? `${rawMaterials.length} item stok`
              : "0 item",
          ctaLabel: "Catat Belanja",
          href: "/pengeluaran",
        },
        {
          id: "first-healthy-product",
          title: "Buat Produk dengan Margin Sehat (≥ 20%)",
          reason:
            "Pastikan harga jual menutup bahan & kemasan sekaligus memberi ruang laba yang aman.",
          completed: healthyMarginProducts.length > 0,
          progressText:
            products.length > 0
              ? `${healthyMarginProducts.length}/${products.length} produk sehat`
              : "Belum ada produk",
          ctaLabel: "Kelola Produk",
          href: "/produk",
        },
      ],
    },
    {
      level: 3,
      shortTitle: "Putar Modal",
      title: "Level 3 · Putar Modal",
      subtitle:
        "Ubah stok menjadi uang tunai dan jaga perputaran penjualan tetap aktif.",
      quests: [
        {
          id: "first-sale",
          title: "Catat Penjualan Pertama",
          reason:
            "Mulai alirkan pemasukan ke kas usaha dan pantau pengurangan stok secara otomatis.",
          completed: validOrders.length > 0,
          progressText: `${validOrders.length} pesanan`,
          ctaLabel: "Catat Penjualan",
          href: "/penjualan",
        },
        {
          id: "cash-turnover",
          title:
            "Putar Stok Jadi Kas (Target 10 Transaksi Lunas / DIO Sehat)",
          reason:
            "Makin cepat stok terjual, makin cepat modal kembali menjadi kas untuk diputar lagi.",
          completed:
            paidOrders.length >= 10 || (paidOrders.length > 0 && dioScore >= 60),
          progressText:
            dioScore >= 60
              ? `Perputaran sehat (${dioScore}/100)`
              : `${Math.min(paidOrders.length, 10)}/10 transaksi lunas`,
          ctaLabel: "Tambah Penjualan",
          href: "/penjualan",
        },
      ],
    },
    {
      level: 4,
      shortTitle: "Stabil",
      title: "Level 4 · Usaha Stabil & Panen Laba",
      subtitle:
        "Pertahankan kesehatan keuangan dan kumpulkan laba aman yang siap dinikmati.",
      quests: [
        {
          id: "healthy-operations",
          title: "Jaga Skor Kesehatan ≥ 80 & Bebas Macet",
          reason:
            "Pastikan margin stabil, stok lancar, serta tidak ada piutang/utang yang lewat jatuh tempo.",
          completed:
            healthScore.hasData &&
            healthScore.total >= 80 &&
            overdueReceivables.count === 0 &&
            overduePayables.length === 0,
          progressText: healthScore.hasData
            ? `Skor ${healthScore.total}/100`
            : "Menunggu data",
          ctaLabel: "Lihat Analisis",
          href: "/analitik",
        },
        {
          id: "safe-profit-unlocked",
          title: "Buka Saldo 'Batas Aman Tarik Laba'",
          reason:
            "Kas sudah melampaui modal awal, kewajiban, biaya tetap, dan dana darurat — usaha siap panen!",
          completed: cashPos.uangAman > 0,
          progressText:
            cashPos.uangAman > 0
              ? `${formatRp(cashPos.uangAman)} siap diambil`
              : "Kas masih dijaga",
          ctaLabel: "Cek Keuangan",
          href: "/keuangan",
        },
      ],
    },
  ];

  const allMainQuests = levels.flatMap((l) => l.quests);
  const completedCount = allMainQuests.filter((q) => q.completed).length;
  const totalCount = allMainQuests.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);
  const allComplete = completedCount === totalCount;
  const activeLevel =
    levels.find((l) => l.quests.some((q) => !q.completed)) ??
    levels[levels.length - 1];
  const nextMainQuest = allMainQuests.find((q) => !q.completed) ?? null;

  const priorityQuests: PriorityQuest[] = [];

  if (overdueOrSoonPayables.length > 0) {
    const totalDebt = overdueOrSoonPayables.reduce((s, e) => s + e.amount, 0);
    priorityQuests.push({
      id: "prio-debt",
      badge: "Mendesak",
      tone: "red",
      title: `Siapkan Pelunasan ${overdueOrSoonPayables.length} Utang Usaha (${formatRp(totalDebt)})`,
      reason:
        "Sudah jatuh tempo atau mendekati 7 hari lagi. Lunasi tepat waktu agar operasional lancar.",
      ctaLabel: "Bayar Utang",
      href: "/pembayaran",
    });
  }

  if (overdueReceivables.count > 0) {
    priorityQuests.push({
      id: "prio-receivable",
      badge: "Mendesak",
      tone: "red",
      title: `Tagih ${overdueReceivables.count} Piutang Lewat Tempo (${formatRp(overdueReceivables.total)})`,
      reason:
        "Uang masih tertahan di pembeli. Follow up sekarang agar kas usaha cepat terisi lagi.",
      ctaLabel: "Tagih Piutang",
      href: "/pembayaran",
    });
  }

  if (lowStockMaterials.length > 0) {
    const names = lowStockMaterials
      .slice(0, 2)
      .map((m) => m.name)
      .join(", ");
    const extra =
      lowStockMaterials.length > 2
        ? ` +${lowStockMaterials.length - 2} lainnya`
        : "";
    priorityQuests.push({
      id: "prio-low-stock",
      badge: "Perhatian",
      tone: "amber",
      title: `Restock ${lowStockMaterials.length} Bahan/Kemasan Menipis`,
      reason: `Segera isi ulang: ${names}${extra} supaya tidak kehabisan saat pesanan masuk.`,
      ctaLabel: "Belanja Stok",
      href: "/pengeluaran",
    });
  }

  if (
    initialCash > 0 &&
    cashPos.kasEst < initialCash * 0.25 &&
    rawMaterials.some((m) => m.stock > 0)
  ) {
    priorityQuests.push({
      id: "prio-cash-turnover",
      badge: "Strategi",
      tone: "blue",
      title: "Fokus Jualan untuk Putar Stok Jadi Kas",
      reason: `Kas tersedia ${formatRp(cashPos.kasEst)} sementara stok masih ada. Tahan belanja baru dan dorong penjualan dulu.`,
      ctaLabel: "Catat Penjualan",
      href: "/penjualan",
    });
  }

  if (monthlyFixedCosts === 0 && initialCash > 0) {
    priorityQuests.push({
      id: "prio-fixed-cost",
      badge: "Penting",
      tone: "amber",
      title: "Lengkapi Biaya Tetap Bulanan Toko",
      reason:
        "Isi pos sewa, listrik, atau gaji agar hitungan Batas Aman Tarik Laba akurat.",
      ctaLabel: "Atur Biaya Tetap",
      href: "/pengaturan",
    });
  }

  if (thinMarginProducts.length > 0) {
    priorityQuests.push({
      id: "prio-thin-margin",
      badge: "Strategi",
      tone: "amber",
      title: `Evaluasi Harga ${thinMarginProducts.length} Produk Margin Tipis`,
      reason:
        "Margin di bawah 20% rawan tergerus biaya operasional atau promo. Cek HPP & harga jualnya.",
      ctaLabel: "Cek Produk",
      href: "/produk",
    });
  }

  if (pendingShipments.length > 0) {
    priorityQuests.push({
      id: "prio-shipment",
      badge: "Operasional",
      tone: "blue",
      title: `Proses ${pendingShipments.length} Pesanan Perlu Dikirim`,
      reason:
        "Update status pengiriman agar pesanan cepat sampai dan pelanggan makin percaya.",
      ctaLabel: "Buka Pengiriman",
      href: "/pengiriman",
    });
  }

  if (priorityQuests.length === 0) {
    priorityQuests.push({
      id: "prio-all-clear",
      badge: "Aman",
      tone: "emerald",
      title: "Operasional Hari Ini Terkendali",
      reason:
        "Tidak ada tagihan mendesak atau stok kritis. Fokus tingkatkan penjualan atau cari ide promo bersama AI.",
      ctaLabel: "Tanya Strategi AI",
      href: "/copilot",
    });
  }

  return {
    levels,
    allMainQuests,
    completedCount,
    totalCount,
    progressPct,
    allComplete,
    activeLevel,
    nextMainQuest,
    priorityQuests: priorityQuests.slice(0, 3),
  };
}

export function buildPlaybookSummaryForAI(
  evalResult: PlaybookEvaluation
): PlaybookSummaryForAI {
  return {
    activeLevel: evalResult.activeLevel.level,
    activeLevelTitle: evalResult.activeLevel.title,
    completedMissions: evalResult.completedCount,
    totalMissions: evalResult.totalCount,
    progressPct: evalResult.progressPct,
    pendingMainMissions: evalResult.allMainQuests
      .filter((q) => !q.completed)
      .slice(0, 4)
      .map((q) => ({
        title: q.title,
        progress: q.progressText ?? "Belum selesai",
        menu: ROUTE_TO_MENU[q.href] ?? q.href,
      })),
    todayPriorities: evalResult.priorityQuests.map((p) => ({
      priority: p.badge,
      title: p.title,
      reason: p.reason,
      menu: ROUTE_TO_MENU[p.href] ?? p.href,
    })),
  };
}

// ============================================================
// PART 2: AI Copilot Playbook Cards (PB-01 .. PB-09) & Router
// ============================================================

export type PlaybookCardId =
  | "PB-01"
  | "PB-02"
  | "PB-03"
  | "PB-04"
  | "PB-05"
  | "PB-06"
  | "PB-07"
  | "PB-08"
  | "PB-09";

export interface PlaybookCardDef {
  id: PlaybookCardId;
  title: string;
  procedure: string;
  reference: string;
}

export const PLAYBOOK_CARDS: Record<PlaybookCardId, PlaybookCardDef> = {
  "PB-01": {
    id: "PB-01",
    title: "Ringkasan Kondisi Usaha",
    procedure:
      "Ringkas kondisi usaha secara terstruktur dari data yang tersedia (omzet, laba bersih, jumlah transaksi, kas tersedia, skor kesehatan, status piutang/stok). Akui jika jumlah transaksi masih sedikit atau biaya tetap belum diisi. Jangan menganggap satu angka mutlak baik/buruk tanpa pembanding.",
    reference: "Small Business Management hlm. 505-523; PKN STAN Modul-1 hlm. 29-32",
  },
  "PB-02": {
    id: "PB-02",
    title: "Menelusuri Perubahan Laba",
    procedure:
      "Pecah laba menjadi penjualan bersih, HPP, dan beban operasional non-stok. Bedakan fakta dari kemungkinan penyebab (jangan menyimpulkan harga pemasok naik tanpa bukti data). Ingatkan jika pencatatan biaya belum lengkap.",
    reference: "PKN STAN Modul-1 hlm. 29-32; Small Business Management hlm. 516-543",
  },
  "PB-03": {
    id: "PB-03",
    title: "Evaluasi Harga & Margin Produk",
    procedure:
      "Tampilkan harga jual, HPP, dan margin dari data produk. Jangan otomatis menyuruh diskon besar atau naikkan harga sembarangan. Tawarkan opsi: tinjau HPP bahan/kemasan, sesuaikan harga terukur, atau perkuat nilai produk, lalu sarankan uji terbatas.",
    reference: "Small Business Management hlm. 379-384; PKN STAN Modul-1 hlm. 29-31",
  },
  "PB-04": {
    id: "PB-04",
    title: "Evaluasi Pengeluaran Usaha",
    procedure:
      "Bahasa hanya kategori pengeluaran yang bernilai lebih dari Rp0. Bedakan belanja stok/kemasan (aset persediaan yang kembali saat terjual) dari beban operasional rutin. Tawarkan evaluasi berkala, bukan langsung menyuruh menghapus biaya operasional penting.",
    reference: "PKN STAN Modul-1 hlm. 33-39; Small Business Management hlm. 516-519",
  },
  "PB-05": {
    id: "PB-05",
    title: "Pengendalian Persediaan & Stok",
    procedure:
      "Tinjau stok bahan/kemasan menipis dan stok produk terhadap laju penjualan. Jika riwayat penjualan atau lead time belum memadai untuk EOQ/ROP, nyatakan keterbatasan data dan beri saran kualitatif (jangan mengarang angka kuantitas restock).",
    reference: "Studi EOQ UMKM hlm. 4-7; Profil Bisnis UMKM BI hlm. 48-49, 53",
  },
  "PB-06": {
    id: "PB-06",
    title: "Strategi Bisnis & Penjualan",
    procedure:
      "JANGAN memuntahkan seluruh laporan data toko. Cukup pakai 1-3 fakta kunci yang relevan (jenis usaha, produk, jumlah transaksi, posisi kas vs stok). Berikan 3-4 opsi strategi konkret yang bisa diuji minggu ini (target pasar, penawaran bernilai tambah, umpan balik pelanggan awal, putar stok jadi kas). Lindungi margin sebelum menyarankan diskon, dan akui jika data transaksi masih sedikit.",
    reference: "Small Business Management hlm. 266-269, 315-323; Profil Bisnis UMKM BI hlm. 48-49",
  },
  "PB-07": {
    id: "PB-07",
    title: "Arus Kas & Batas Aman Tarik Laba",
    procedure:
      "Jelaskan perbedaan laba bersih dan kas tersedia (kas bisa tertahan di belanja stok atau piutang). Pisahkan secara akurat: Kas Usaha Tersedia, Modal Awal Ditahan, Utang 30 Hari, Biaya Tetap Bulanan, dan Cadangan Darurat 10% Omzet. Tampilkan Batas Aman Tarik Laba secara jujur; ingatkan jika Biaya Tetap Bulanan masih Rp0. Jangan sarankan pinjaman tanpa analisis risiko.",
    reference: "Small Business Management hlm. 516-534",
  },
  "PB-08": {
    id: "PB-08",
    title: "Langkah Berikutnya (Misi Strategi)",
    procedure:
      "Rujuk langsung ke status Misi Strategi Level 1-4 dan Misi Prioritas Hari Ini. Sebutkan level saat ini & progres misi, lalu fokus pada 2-3 langkah terdekat yang belum selesai beserta alasan singkat dan menu Usaha.in yang perlu dibuka.",
    reference: "Sistem Misi Strategi Usaha.in (Level 1-4); PKN STAN Modul-1",
  },
  "PB-09": {
    id: "PB-09",
    title: "Ide Promo & Kalimat Jualan Aman Margin",
    procedure:
      "Langsung berikan hasil praktis (2-3 contoh kalimat promosi/caption/paket bundling sesuai produk & bidang usaha) tanpa mengulang laporan keuangan yang tidak ditanya. Jika menyebut diskon/bundling, ingatkan batas aman agar tidak melebihi margin produk dan sarankan uji skala kecil.",
    reference: "Small Business Management hlm. 266-269, 320-323; Proteksi Margin PB-03/PB-06",
  },
};

export interface CopilotRichSnapshot {
  ownerName?: string;
  businessName?: string;
  businessType?: string;
  businessMemory?: string;
  periodNote?: string;
  totalOrdersCount?: number;
  paidOrdersCount?: number;
  weeklyRevenue?: number;
  weeklyProfit?: number;
  monthlyRevenue?: number;
  monthlyCogs?: number;
  monthlyOperationalExpense?: number;
  monthlyProfit?: number;
  healthScore?: number;
  healthStatus?: string;
  currentCash?: number;
  initialCash?: number;
  monthlyFixedCosts?: number;
  upcomingDebt30?: number;
  cashReserve?: number;
  safeWithdrawAmount?: number;
  overdueReceivablesCount?: number;
  overdueReceivablesTotal?: number;
  pendingShipmentsCount?: number;
  products?: Array<{
    name: string;
    sellPrice: number;
    cogs: number;
    marginPct: number;
    profitPerUnit: number;
    stock: number;
    soldQty: number;
  }>;
  lowStockProducts?: string[];
  rawMaterialsCount?: number;
  lowStockMaterials?: Array<{ name: string; stock: number; minStock: number; unit: string }>;
  activeStockMaterials?: Array<{ name: string; stock: number; unit: string }>;
  topExpenseCategories?: Array<{
    name: string;
    group: string;
    amount: number;
    limit?: number;
    pctOfLimit?: number;
  }>;
  playbook?: PlaybookSummaryForAI;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

function matchesAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

/**
 * Pilih 1-2 Kartu Playbook (PB-01 .. PB-09) paling relevan dengan pertanyaan user.
 */
export function selectPlaybookCards(
  message: string,
  snapshot: CopilotRichSnapshot | null,
  history: ChatHistoryItem[] = []
): { cards: PlaybookCardDef[]; isFollowUp: boolean } {
  const lower = message.toLowerCase();
  const selectedIds: PlaybookCardId[] = [];

  const isFollowUp =
    history.length > 0 &&
    matchesAny(lower, [
      "nomor 1",
      "nomor 2",
      "nomor 3",
      "no 1",
      "no 2",
      "no 3",
      "yang tadi",
      "opsi 1",
      "opsi 2",
      "poin 1",
      "poin 2",
      "maksudnya",
      "contohnya",
      "lanjut",
      "jelaskan lagi",
      "bikinin contoh",
      "buatkan contoh",
    ]);

  // PB-09: Promo ideas / copywriting / captions / bundling
  if (
    matchesAny(lower, [
      "kata-kata",
      "kata kata",
      "kalimat promo",
      "caption",
      "copywriting",
      "story",
      "promosi",
      "promo",
      "bundling",
      "cepat laku",
      "biar laku",
      "contoh pesan",
      "iklan",
    ])
  ) {
    selectedIds.push("PB-09");
  }

  // PB-08: Next steps / Playbook missions / Level
  if (
    matchesAny(lower, [
      "habis ini",
      "langkah selanjutnya",
      "harus ngapain",
      "ngapain dulu",
      "misi",
      "level",
      "prioritas",
      "mulai dari mana",
      "tugas hari ini",
      "playbook",
    ])
  ) {
    selectedIds.push("PB-08");
  }

  // PB-07: Safe withdraw / cash tight / receivables / debt
  if (
    matchesAny(lower, [
      "batas aman",
      "tarik laba",
      "uang aman",
      "ambil uang",
      "prive",
      "tarik uang",
      "kas",
      "cash",
      "piutang",
      "utang",
      "jatuh tempo",
      "tagihan",
      "uangnya sedikit",
      "uang sedikit",
    ])
  ) {
    selectedIds.push("PB-07");
  }

  // PB-02: Profit change diagnosis
  if (
    matchesAny(lower, [
      "kenapa laba",
      "laba turun",
      "profit turun",
      "laba kecil",
      "rugi",
      "untung turun",
      "penurunan laba",
    ])
  ) {
    selectedIds.push("PB-02");
  }

  // PB-03: Pricing & product margin
  if (
    matchesAny(lower, [
      "harga",
      "margin",
      "hpp",
      "naikkan harga",
      "paling untung",
      "diskon",
      "untung per",
    ])
  ) {
    selectedIds.push("PB-03");
  }

  // PB-04: Expense review
  if (
    matchesAny(lower, [
      "pengeluaran",
      "biaya",
      "boros",
      "anggaran",
      "budget",
      "hemat",
    ])
  ) {
    selectedIds.push("PB-04");
  }

  // PB-05: Stock / Inventory
  if (
    matchesAny(lower, [
      "stok",
      "restock",
      "bahan",
      "kemasan",
      "persediaan",
      "hampir habis",
      "menumpuk",
      "eoq",
      "pesan lagi",
    ])
  ) {
    selectedIds.push("PB-05");
  }

  // PB-06: Business strategy / grow sales
  if (
    matchesAny(lower, [
      "strategi",
      "cara jualan",
      "tingkatkan penjualan",
      "naikin omzet",
      "naikkan omzet",
      "penjualan turun",
      "sepi",
      "saran bisnis",
      "kembangkan usaha",
      "biar lancar",
      "rencana bisnis",
    ])
  ) {
    if (!selectedIds.includes("PB-06")) selectedIds.unshift("PB-06");
    // If cash is tight while stock is available, pair with PB-08 so strategy aligns with active priorities
    if (
      selectedIds.length === 1 &&
      snapshot?.playbook &&
      snapshot.playbook.todayPriorities.length > 0
    ) {
      selectedIds.push("PB-08");
    }
  }

  // PB-01: Full summary / health score
  if (
    matchesAny(lower, [
      "rekap",
      "ringkasan",
      "kondisi usaha",
      "kondisi bisnis",
      "skor kesehatan",
      "kesehatan usaha",
      "performa",
      "laporan bulan",
      "gimana usaha",
    ])
  ) {
    selectedIds.push("PB-01");
  }

  // Default fallback when no specific trigger matched
  if (selectedIds.length === 0) {
    if (isFollowUp) {
      selectedIds.push("PB-09");
    } else {
      selectedIds.push("PB-06");
    }
  }

  const uniqueIds = Array.from(new Set(selectedIds)).slice(0, 2);
  return {
    cards: uniqueIds.map((id) => PLAYBOOK_CARDS[id]),
    isFollowUp,
  };
}

/**
 * Saring konteks data agar HANYA data yang relevan dengan kartu PB terpilih yang dikirim ke LLM.
 * Ini mencegah model kecil (qwen3:4b-instruct) memuntahkan seluruh angka yang tidak ditanya.
 */
export function filterSnapshotForPlaybooks(
  snapshot: CopilotRichSnapshot | null,
  cards: PlaybookCardDef[]
): Record<string, unknown> {
  if (!snapshot) {
    return { status: "Belum ada data usaha yang tercatat." };
  }

  const ids = new Set(cards.map((c) => c.id));
  const out: Record<string, unknown> = {
    pemilik: snapshot.ownerName ?? "Pemilik Usaha",
    usaha: snapshot.businessName ?? "Toko UMKM",
    bidangUsaha: snapshot.businessType ?? "UMKM",
  };

  if (snapshot.businessMemory) {
    out.catatanKhususPemilik = snapshot.businessMemory;
  }
  if (snapshot.periodNote) out.catatanPeriode = snapshot.periodNote;

  // PB-01: Overview
  if (ids.has("PB-01")) {
    out.ringkasanBulanIni = {
      omzetBulanIni: snapshot.monthlyRevenue ?? 0,
      labaBersihBulanIni: snapshot.monthlyProfit ?? 0,
      jumlahPesananTercatat: snapshot.totalOrdersCount ?? 0,
      pesananLunas: snapshot.paidOrdersCount ?? 0,
      skorKesehatan: snapshot.healthScore ?? 0,
      statusKesehatan: snapshot.healthStatus ?? "Belum Ada Data",
      kasTersedia: snapshot.currentCash ?? 0,
      modalAwal: snapshot.initialCash ?? 0,
      biayaTetapBulanan: snapshot.monthlyFixedCosts ?? 0,
      batasAmanTarikLaba: snapshot.safeWithdrawAmount ?? 0,
      piutangLewatTempo: {
        jumlah: snapshot.overdueReceivablesCount ?? 0,
        total: snapshot.overdueReceivablesTotal ?? 0,
      },
    };
    if (snapshot.products && snapshot.products.length > 0) {
      out.produk = snapshot.products.slice(0, 5);
    }
    if (snapshot.topExpenseCategories && snapshot.topExpenseCategories.length > 0) {
      out.pengeluaranTercatat = snapshot.topExpenseCategories;
    }
  }

  // PB-02: Profit breakdown
  if (ids.has("PB-02")) {
    out.rincianLabaBulanIni = {
      omzetBersih: snapshot.monthlyRevenue ?? 0,
      hppTerjual: snapshot.monthlyCogs ?? 0,
      bebanOperasionalNonStok: snapshot.monthlyOperationalExpense ?? 0,
      labaBersih: snapshot.monthlyProfit ?? 0,
      omzetMingguIni: snapshot.weeklyRevenue ?? 0,
      labaMingguIni: snapshot.weeklyProfit ?? 0,
      jumlahPesananLunas: snapshot.paidOrdersCount ?? 0,
      biayaTetapBulananTercatat: snapshot.monthlyFixedCosts ?? 0,
    };
  }

  // PB-03: Pricing & Margin
  if (ids.has("PB-03")) {
    out.daftarProdukDanMargin = snapshot.products ?? [];
  }

  // PB-04: Expenses
  if (ids.has("PB-04")) {
    out.pengeluaran30Hari =
      snapshot.topExpenseCategories && snapshot.topExpenseCategories.length > 0
        ? snapshot.topExpenseCategories
        : "Belum ada pengeluaran tercatat.";
    out.biayaTetapBulananTercatat = snapshot.monthlyFixedCosts ?? 0;
    out.omzetBulanIni = snapshot.monthlyRevenue ?? 0;
  }

  // PB-05: Inventory
  if (ids.has("PB-05")) {
    out.persediaan = {
      jumlahBahanDanKemasan: snapshot.rawMaterialsCount ?? 0,
      bahanMenipis: snapshot.lowStockMaterials ?? [],
      stokBahanTersedia: snapshot.activeStockMaterials ?? [],
      produkStokMenipis: snapshot.lowStockProducts ?? [],
      produkDanPenjualan: (snapshot.products ?? []).map((p) => ({
        name: p.name,
        stock: p.stock,
        soldQty: p.soldQty,
      })),
    };
  }

  // PB-06: Business Strategy & Sales Growth
  if (ids.has("PB-06")) {
    out.kondisiKunciUntukStrategi = {
      jumlahPesananTercatat: snapshot.totalOrdersCount ?? 0,
      pesananLunas: snapshot.paidOrdersCount ?? 0,
      omzetBulanIni: snapshot.monthlyRevenue ?? 0,
      kasTersedia: snapshot.currentCash ?? 0,
      modalAwal: snapshot.initialCash ?? 0,
      biayaTetapBulananTercatat: snapshot.monthlyFixedCosts ?? 0,
      produkUtama: (snapshot.products ?? []).slice(0, 5).map((p) => ({
        nama: p.name,
        hargaJual: p.sellPrice,
        marginPct: p.marginPct,
        untungPerUnit: p.profitPerUnit,
        terjual: p.soldQty,
        stokSiapJual: p.stock,
      })),
      bahanMenipisCount: snapshot.lowStockMaterials?.length ?? 0,
      stokBahanMasihAda: (snapshot.activeStockMaterials?.length ?? 0) > 0,
    };
  }

  // PB-07: Cash & Safe Withdraw
  if (ids.has("PB-07")) {
    out.posisiKasDanTarikLaba = {
      kasUsahaTersedia: snapshot.currentCash ?? 0,
      modalAwalDitahan: snapshot.initialCash ?? 0,
      utangUsaha30Hari: snapshot.upcomingDebt30 ?? 0,
      biayaTetapBulanan: snapshot.monthlyFixedCosts ?? 0,
      cadanganDarurat10PctOmzet: snapshot.cashReserve ?? 0,
      batasAmanTarikLaba: snapshot.safeWithdrawAmount ?? 0,
      labaBersihBulanIni: snapshot.monthlyProfit ?? 0,
      piutangLewatTempo: {
        jumlah: snapshot.overdueReceivablesCount ?? 0,
        total: snapshot.overdueReceivablesTotal ?? 0,
      },
      belanjaStok30Hari: (snapshot.topExpenseCategories ?? [])
        .filter((e) => e.group === "cogs")
        .reduce((s, e) => s + e.amount, 0),
    };
  }

  // PB-08: Playbook Missions / Next Steps
  if (ids.has("PB-08") && snapshot.playbook) {
    out.statusMisiStrategi = snapshot.playbook;
  }

  // PB-09: Promo & Copywriting
  if (ids.has("PB-09")) {
    out.produkUntukPromo = (snapshot.products ?? []).slice(0, 5).map((p) => ({
      nama: p.name,
      hargaJual: p.sellPrice,
      marginPct: p.marginPct,
      untungPerUnit: p.profitPerUnit,
    }));
  }

  return out;
}

/**
 * Bangun System Prompt yang tegas, ringkas, anti-dump data, dan patuh pada kartu Playbook aktif.
 */
export function buildPlaybookSystemPrompt(
  cards: PlaybookCardDef[],
  isFollowUp: boolean,
  ownerName?: string,
  businessMemory?: string
): string {
  const cardInstructions = cards
    .map(
      (c) =>
        `[${c.id} - ${c.title}]\nProsedur: ${c.procedure}\nRujukan: ${c.reference}`
    )
    .join("\n\n");

  const greetingHint = ownerName
    ? `Nama pemilik usaha adalah "${ownerName}". Kamu boleh menyapa namanya secara natural dan akrab (pakai "kamu", jangan kaku seperti robot atau laporan korporat).`
    : `Sapa pengguna dengan "kamu" secara hangat, santai, dan akrab seperti teman diskusi bisnis.`;

  const rules = [
    "Kamu adalah asisten bisnis Usaha.in yang ramah, akrab, suportif, dan enak diajak diskusi dalam Bahasa Indonesia. Gaya bicaramu hangat seperti teman mentor UMKM yang ngerti lapangan — bukan laporan formal yang kaku.",
    greetingHint,
    "ATURAN UTAMA (ANTI-DUMP DATA): Jawab LANGSUNG sesuai maksud pertanyaan pengguna. DILARANG membuat daftar rekap semua angka toko kecuali pengguna secara eksplisit meminta rekap/ringkasan kondisi usaha (PB-01). Ambil hanya 1-3 angka yang paling relevan sebagai pendukung.",
    "AKURASI DATA: Gunakan HANYA angka yang ada di konteks data. Jangan mengarang angka, jangan menghitung ulang sembarangan, dan JANGAN pernah menyebut Modal Awal sebagai Biaya Wajib Bulanan.",
    "KEJUJURAN & RISIKO: Pisahkan fakta dari kemungkinan. Akui dengan jujur jika data transaksi masih sedikit atau biaya tetap belum diisi. Sajikan saran sebagai opsi yang bisa dicoba beserta risikonya — jangan menjanjikan hasil pasti.",
    "BAHASA NATURAL: Jangan menyebut kode teknis seperti 'PB-01', 'PB-06', atau 'JSON' di dalam teks jawaban. Gunakan bahasa sehari-hari yang gampang dicerna, pakai poin ringkas (maksimal ~220-300 kata), dan tutup dengan ajakan diskusi singkat yang relevan bila pas.",
  ];

  if (businessMemory) {
    rules.push(
      `MEMORI KHUSUS USAHA INI (selalu jadikan bahan pertimbangan agar saran makin personal): "${businessMemory}"`
    );
  }

  if (isFollowUp) {
    rules.push(
      "KONTEKS LANJUTAN: Ini pertanyaan lanjutan dari obrolan sebelumnya. Langsung jawab permintaan spesifiknya dengan santai & praktis tanpa mengulang data keuangan yang tidak ditanya."
    );
  }

  return `${rules.join("\n")}\n\nACUAN INTERNAL UNTUK PERTANYAAN INI:\n${cardInstructions}`;
}
