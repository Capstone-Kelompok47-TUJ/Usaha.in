import { NextRequest, NextResponse } from "next/server";
import {
  buildPlaybookSystemPrompt,
  filterSnapshotForPlaybooks,
  selectPlaybookCards,
} from "@/lib/playbook";
import type {
  ChatHistoryItem,
  CopilotRichSnapshot,
  PlaybookSummaryForAI,
} from "@/lib/playbook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OLLAMA_CHAT_URL = "http://127.0.0.1:11434/api/chat";
const MODEL_NAME = "qwen3:4b-instruct";
const MAX_MESSAGE_LENGTH = 3000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function safeString(value: unknown, maxLen: number): string | undefined {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, maxLen)
    : undefined;
}

function safeStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .slice(0, 10)
    .map((item) => item.trim().slice(0, 80));
}

function sanitizePlaybookSummary(value: unknown): PlaybookSummaryForAI | undefined {
  if (!isRecord(value)) return undefined;
  const activeLevel = finiteNumber(value.activeLevel);
  const activeLevelTitle = safeString(value.activeLevelTitle, 80);
  if (activeLevel === undefined || !activeLevelTitle) return undefined;

  const pendingMainMissions = Array.isArray(value.pendingMainMissions)
    ? value.pendingMainMissions
        .filter(isRecord)
        .slice(0, 5)
        .flatMap((m) => {
          const title = safeString(m.title, 120);
          if (!title) return [];
          return [
            {
              title,
              progress: safeString(m.progress, 60) ?? "Belum selesai",
              menu: safeString(m.menu, 40) ?? "Beranda",
            },
          ];
        })
    : [];

  const todayPriorities = Array.isArray(value.todayPriorities)
    ? value.todayPriorities
        .filter(isRecord)
        .slice(0, 4)
        .flatMap((p) => {
          const title = safeString(p.title, 120);
          if (!title) return [];
          return [
            {
              priority: safeString(p.priority, 30) ?? "Prioritas",
              title,
              reason: safeString(p.reason, 200) ?? "",
              menu: safeString(p.menu, 40) ?? "Beranda",
            },
          ];
        })
    : [];

  return {
    activeLevel,
    activeLevelTitle,
    completedMissions: finiteNumber(value.completedMissions) ?? 0,
    totalMissions: finiteNumber(value.totalMissions) ?? 8,
    progressPct: finiteNumber(value.progressPct) ?? 0,
    pendingMainMissions,
    todayPriorities,
  };
}

function sanitizeSnapshot(value: unknown): CopilotRichSnapshot | null {
  if (!isRecord(value)) return null;

  const snapshot: CopilotRichSnapshot = {};
  snapshot.ownerName = safeString(value.ownerName, 60);
  snapshot.businessName = safeString(value.businessName, 80);
  snapshot.businessType = safeString(value.businessType, 80);
  snapshot.businessMemory = safeString(value.businessMemory, 800);
  snapshot.periodNote = safeString(value.periodNote, 200);
  snapshot.healthStatus = safeString(value.healthStatus, 50);

  const numericKeys = [
    "totalOrdersCount",
    "paidOrdersCount",
    "weeklyRevenue",
    "weeklyProfit",
    "monthlyRevenue",
    "monthlyCogs",
    "monthlyOperationalExpense",
    "monthlyProfit",
    "healthScore",
    "currentCash",
    "initialCash",
    "monthlyFixedCosts",
    "upcomingDebt30",
    "cashReserve",
    "safeWithdrawAmount",
    "overdueReceivablesCount",
    "overdueReceivablesTotal",
    "pendingShipmentsCount",
    "rawMaterialsCount",
  ] as const;

  for (const key of numericKeys) {
    const num = finiteNumber(value[key]);
    if (num !== undefined) snapshot[key] = num;
  }

  snapshot.lowStockProducts = safeStringList(value.lowStockProducts);

  if (Array.isArray(value.products)) {
    snapshot.products = value.products
      .filter(isRecord)
      .slice(0, 10)
      .flatMap((item) => {
        const name = safeString(item.name, 80);
        if (!name) return [];
        return [
          {
            name,
            sellPrice: finiteNumber(item.sellPrice) ?? 0,
            cogs: finiteNumber(item.cogs) ?? 0,
            marginPct: finiteNumber(item.marginPct) ?? 0,
            profitPerUnit: finiteNumber(item.profitPerUnit) ?? 0,
            stock: finiteNumber(item.stock) ?? 0,
            soldQty: finiteNumber(item.soldQty) ?? 0,
          },
        ];
      });
  }

  if (Array.isArray(value.lowStockMaterials)) {
    snapshot.lowStockMaterials = value.lowStockMaterials
      .filter(isRecord)
      .slice(0, 10)
      .flatMap((m) => {
        const name = safeString(m.name, 80);
        if (!name) return [];
        return [
          {
            name,
            stock: finiteNumber(m.stock) ?? 0,
            minStock: finiteNumber(m.minStock) ?? 0,
            unit: safeString(m.unit, 20) ?? "unit",
          },
        ];
      });
  }

  if (Array.isArray(value.activeStockMaterials)) {
    snapshot.activeStockMaterials = value.activeStockMaterials
      .filter(isRecord)
      .slice(0, 10)
      .flatMap((m) => {
        const name = safeString(m.name, 80);
        if (!name) return [];
        return [
          {
            name,
            stock: finiteNumber(m.stock) ?? 0,
            unit: safeString(m.unit, 20) ?? "unit",
          },
        ];
      });
  }

  if (Array.isArray(value.topExpenseCategories)) {
    snapshot.topExpenseCategories = value.topExpenseCategories
      .filter(isRecord)
      .slice(0, 8)
      .flatMap((item) => {
        const name = safeString(item.name, 80);
        const amount = finiteNumber(item.amount);
        if (!name || amount === undefined || amount <= 0) return [];
        return [
          {
            name,
            group: safeString(item.group, 30) ?? "other",
            amount,
            limit: finiteNumber(item.limit),
            pctOfLimit: finiteNumber(item.pctOfLimit),
          },
        ];
      });
  }

  snapshot.playbook = sanitizePlaybookSummary(value.playbook);
  return snapshot;
}

function sanitizeHistory(value: unknown): ChatHistoryItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .slice(-6)
    .flatMap((item) => {
      if (item.role !== "user" && item.role !== "assistant") return [];
      const content = safeString(item.content, 1200);
      if (!content) return [];
      return [{ role: item.role, content }];
    });
}

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Ollama lokal hanya tersedia saat website dijalankan di laptop (mode development)." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.message !== "string" || !body.message.trim()) {
    return NextResponse.json({ error: "Pertanyaan belum diisi." }, { status: 400 });
  }
  const message = body.message.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: "Pertanyaan terlalu panjang (maksimal 3.000 karakter)." },
      { status: 413 }
    );
  }

  const snapshot = sanitizeSnapshot(body.context);
  const history = sanitizeHistory(body.history);

  const { cards, isFollowUp } = selectPlaybookCards(message, snapshot, history);
  const relevantContext = filterSnapshotForPlaybooks(snapshot, cards);
  const systemPrompt = buildPlaybookSystemPrompt(
    cards,
    isFollowUp,
    snapshot?.ownerName,
    snapshot?.businessMemory
  );

  const userPrompt = isFollowUp
    ? `Pertanyaan lanjutan pemilik usaha:\n${message}\n\nData relevan (hanya jika dibutuhkan):\n${JSON.stringify(relevantContext)}`
    : `Pertanyaan pemilik usaha:\n${message}\n\nData usaha yang relevan dengan pertanyaan ini:\n${JSON.stringify(relevantContext)}`;

  try {
    const ollamaResponse = await fetch(OLLAMA_CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL_NAME,
        stream: false,
        think: false,
        messages: [
          { role: "system", content: systemPrompt },
          ...history.map((h) => ({ role: h.role, content: h.content })),
          { role: "user", content: userPrompt },
        ],
        options: { temperature: 0.4, num_predict: 1200 },
      }),
      signal: AbortSignal.timeout(180_000),
      cache: "no-store",
    });

    if (!ollamaResponse.ok) {
      return NextResponse.json(
        {
          error: `Ollama memberi respons HTTP ${ollamaResponse.status}. Pastikan model ${MODEL_NAME} sudah terpasang.`,
        },
        { status: 502 }
      );
    }

    const result: unknown = await ollamaResponse.json();
    const answer =
      isRecord(result) &&
      isRecord(result.message) &&
      typeof result.message.content === "string"
        ? result.message.content.trim()
        : "";
    if (!answer) {
      return NextResponse.json(
        { error: "Ollama tidak mengembalikan jawaban." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      answer,
      model: MODEL_NAME,
      playbooks: cards.map((c) => ({ id: c.id, title: c.title })),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json(
      {
        error: timedOut
          ? "Ollama terlalu lama merespons. Coba pertanyaan yang lebih singkat atau tutup aplikasi lain."
          : "Tidak dapat terhubung ke Ollama lokal. Pastikan Ollama sedang berjalan di laptop ini.",
      },
      { status: timedOut ? 504 : 503 }
    );
  }
}
