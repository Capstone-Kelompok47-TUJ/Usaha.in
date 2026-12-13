"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useStore } from "@/lib/store";
import {
  calcFinanceSummary,
  calcCashPosition,
  calcHealthScore,
  calcOverdueReceivables,
} from "@/lib/finance";
import {
  buildPlaybookSummaryForAI,
  evaluateBusinessPlaybook,
} from "@/lib/playbook";
import type { ChatHistoryItem, CopilotRichSnapshot } from "@/lib/playbook";
import { QUICK_QUESTIONS } from "@/lib/copilot-scenarios";
import type { CopilotMessage, CopilotPlaybookRef } from "@/types";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  Send,
  Bot,
  User,
  Sparkles,
  Brain,
  Plus,
  Trash2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowUpRight,
  X,
} from "lucide-react";

function TypingIndicator() {
  return (
    <div className="flex items-center gap-2 px-4 py-3 rounded-2xl rounded-tl-md border border-[hsl(var(--card-border))] bg-[hsl(var(--muted))]/40 w-fit">
      <div className="flex gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
      <span className="text-[11px] text-[hsl(var(--muted-fg))]">Sedang menyiapkan jawaban...</span>
    </div>
  );
}

function formatSessionTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const today = new Date();
    const isSameDay =
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear();
    if (isSameDay) {
      return `Hari ini · ${d.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })}`;
    }
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

function renderInlineFormatting(text: string, isUser: boolean) {
  const parts = text.split(/(\*\*.*?\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong
          key={idx}
          className={isUser ? "font-bold text-white" : "font-bold text-[hsl(var(--foreground))]"}
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function MessageBubble({ msg }: { msg: CopilotMessage }) {
  const isUser = msg.role === "user";
  const lines = msg.content.split("\n");

  return (
    <div className={`group flex items-start gap-3 animate-fade-in ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          isUser
            ? "bg-blue-600 text-white"
            : "bg-indigo-600 text-white"
        }`}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] leading-[1.65] ${
          isUser
            ? "bg-blue-600 text-white rounded-tr-md shadow-xs"
            : "bg-[hsl(var(--muted))]/45 border border-[hsl(var(--border))] rounded-tl-md text-[hsl(var(--foreground))]"
        }`}
      >
        <div className="space-y-1.5">
          {lines.map((rawLine, i) => {
            const trimmed = rawLine.trim();

            if (!trimmed) {
              return <div key={i} className="h-1" />;
            }
            if (trimmed === "---" || trimmed === "***") {
              return (
                <hr
                  key={i}
                  className={
                    isUser
                      ? "border-blue-400/40 my-2"
                      : "border-[hsl(var(--border))] my-2"
                  }
                />
              );
            }
            if (trimmed.startsWith("### ")) {
              return (
                <h4
                  key={i}
                  className={`text-[13.5px] font-bold pt-1.5 ${
                    isUser ? "text-white" : "text-[hsl(var(--foreground))]"
                  }`}
                >
                  {renderInlineFormatting(trimmed.slice(4), isUser)}
                </h4>
              );
            }
            if (trimmed.startsWith("## ")) {
              return (
                <h4
                  key={i}
                  className={`text-sm font-bold pt-1.5 ${
                    isUser ? "text-white" : "text-[hsl(var(--foreground))]"
                  }`}
                >
                  {renderInlineFormatting(trimmed.slice(3), isUser)}
                </h4>
              );
            }
            if (trimmed.startsWith("# ")) {
              return (
                <h3
                  key={i}
                  className={`text-base font-black pt-1 ${
                    isUser ? "text-white" : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {renderInlineFormatting(trimmed.slice(2), isUser)}
                </h3>
              );
            }
            if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
              return (
                <div key={i} className="flex items-start gap-2 pl-1">
                  <span
                    className={`mt-2 w-1.5 h-1.5 rounded-full shrink-0 ${
                      isUser ? "bg-blue-200" : "bg-indigo-500"
                    }`}
                  />
                  <p className="flex-1">
                    {renderInlineFormatting(trimmed.slice(2), isUser)}
                  </p>
                </div>
              );
            }
            const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
            if (numberedMatch) {
              return (
                <div key={i} className="flex items-start gap-2 pl-0.5">
                  <span
                    className={`font-bold shrink-0 ${
                      isUser ? "text-blue-100" : "text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    {numberedMatch[1]}.
                  </span>
                  <p className="flex-1">
                    {renderInlineFormatting(numberedMatch[2], isUser)}
                  </p>
                </div>
              );
            }
            return (
              <p
                key={i}
                className={trimmed.startsWith("|") ? "font-mono text-xs overflow-x-auto py-0.5" : ""}
              >
                {renderInlineFormatting(trimmed, isUser)}
              </p>
            );
          })}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          {!isUser && msg.playbooks && msg.playbooks.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {msg.playbooks.map((pb) => (
                <span
                  key={pb.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[hsl(var(--card))] text-indigo-700 border border-indigo-200/80 dark:text-indigo-300 dark:border-indigo-900/60"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  {pb.title}
                </span>
              ))}
            </div>
          ) : (
            <span />
          )}
          {msg.timestamp && (
            <p className={`text-[10px] ${isUser ? "text-blue-100" : "text-[hsl(var(--muted-fg))]"}`}>
              {new Date(msg.timestamp).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function MemoryModal({
  initialValue,
  onSave,
  onClose,
}: {
  initialValue: string;
  onSave: (val: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initialValue);

  const examples = [
    "Target pembeli mahasiswa & pekerja kantoran sekitar sini.",
    "Buka Senin–Sabtu jam 09.00–17.00, melayani ambil di toko dan PO harian.",
    "Fokus jualan minuman segar harga terjangkau, ingin promo hemat tanpa kurangi kualitas.",
  ];

  function handleAddExample(ex: string) {
    setDraft((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return ex;
      if (trimmed.includes(ex)) return prev;
      return `${trimmed}\n${ex}`.slice(0, 800);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[hsl(var(--border))] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[hsl(var(--foreground))]">
                Memori AI untuk Tokomu
              </h3>
              <p className="text-[11px] text-[hsl(var(--muted-fg))]">
                Catatan ini selalu diingat AI supaya saran & ide promonya makin pas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-[hsl(var(--foreground))] block">
            Ceritakan sedikit tentang tokomu
          </label>
          <textarea
            rows={4}
            maxLength={800}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Contoh: Target pembeli mahasiswa & karyawan dekat kampus, buka jam 09.00–17.00, sistem PO pagi & ambil di tempat..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[hsl(var(--input))] bg-[hsl(var(--background))] text-xs leading-relaxed text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
          />
          <div className="flex items-center justify-between text-[10px] text-[hsl(var(--muted-fg))]">
            <span>Tersimpan khusus untuk akun tokomu saja.</span>
            <span>{draft.length}/800</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[hsl(var(--muted-fg))]">
            Contoh cepat (klik untuk menambahkan):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => handleAddExample(ex)}
                className="text-left text-[11px] px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/60 hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-colors cursor-pointer"
              >
                + {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[hsl(var(--border))]">
          {draft.trim() ? (
            <button
              type="button"
              onClick={() => setDraft("")}
              className="text-xs font-semibold text-red-500 hover:text-red-600 cursor-pointer"
            >
              Kosongkan
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              Simpan Memori
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CopilotPage() {
  const user = useCurrentUser();
  const rawOrders = useStore((s) => s.orders);
  const rawPurchases = useStore((s) => s.purchases);
  const rawProducts = useStore((s) => s.products);
  const rawMaterialsAll = useStore((s) => s.rawMaterials);
  const rawExpenses = useStore((s) => s.expenses);
  const expenseCategories = useStore((s) => s.expenseCategories);
  const budgets = useStore((s) => s.budgets);
  const activeTenantId = useStore((s) => s.activeTenantId);
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();

  const copilotSessionsByTenant = useStore((s) => s.copilotSessionsByTenant);
  const copilotMemoryByTenant = useStore((s) => s.copilotMemoryByTenant);
  const appendMessageToSession = useStore((s) => s.appendMessageToSession);
  const deleteCopilotSession = useStore((s) => s.deleteCopilotSession);
  const setCopilotMemory = useStore((s) => s.setCopilotMemory);

  const sessions = useMemo(
    () => (activeTenantId ? copilotSessionsByTenant[activeTenantId] ?? [] : []),
    [copilotSessionsByTenant, activeTenantId]
  );
  const savedMemory = activeTenantId ? copilotMemoryByTenant[activeTenantId] ?? "" : "";

  const orders = useMemo(
    () => rawOrders.filter((o) => o.tenantId === activeTenantId),
    [rawOrders, activeTenantId]
  );
  const purchases = useMemo(
    () => rawPurchases.filter((p) => p.tenantId === activeTenantId),
    [rawPurchases, activeTenantId]
  );
  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );
  const rawMaterials = useMemo(
    () => rawMaterialsAll.filter((m) => m.tenantId === activeTenantId),
    [rawMaterialsAll, activeTenantId]
  );
  const expenses = useMemo(
    () => rawExpenses.filter((e) => e.tenantId === activeTenantId),
    [rawExpenses, activeTenantId]
  );

  const ownerName = user?.name?.trim() || "";

  // null = new chat view; string = viewing/chatting in a saved session
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeSession = useMemo(
    () => (activeSessionId ? sessions.find((s) => s.id === activeSessionId) ?? null : null),
    [sessions, activeSessionId]
  );
  const activeMessages = useMemo(
    () => activeSession?.messages ?? [],
    [activeSession]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, isTyping, activeSessionId]);

  function buildRichSnapshot(nowMs: number): CopilotRichSnapshot {
    const weekly = calcFinanceSummary(
      orders,
      purchases,
      "weekly",
      expenses,
      products,
      expenseCategories
    );
    const monthly = calcFinanceSummary(
      orders,
      purchases,
      "monthly",
      expenses,
      products,
      expenseCategories
    );

    const validOrders = orders.filter((o) => !o.voided);
    const paidOrders = validOrders.filter((o) => o.paymentStatus === "lunas");

    const soldQtyByProduct: Record<string, number> = {};
    paidOrders.forEach((o) => {
      o.items.forEach((item) => {
        soldQtyByProduct[item.productId] =
          (soldQtyByProduct[item.productId] ?? 0) + item.qty;
      });
    });

    const productsDetail = products.map((p) => {
      const cogs = p.avgCost ?? p.buyPrice ?? 0;
      const profitPerUnit = p.sellPrice - cogs;
      const marginPct =
        p.sellPrice > 0 ? Math.round((profitPerUnit / p.sellPrice) * 100) : 0;
      return {
        name: p.name,
        sellPrice: p.sellPrice,
        cogs,
        marginPct,
        profitPerUnit,
        stock: p.stock,
        soldQty: soldQtyByProduct[p.id] ?? 0,
      };
    });

    const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
    const fixedCosts = activeTenant?.businessSettings?.fixedCosts ?? [];
    const monthlyFixedCosts = fixedCosts.reduce((s, fc) => s + fc.amount, 0);

    const cashPos = calcCashPosition(
      orders,
      expenses,
      nowMs,
      initialCash,
      monthlyFixedCosts
    );
    const health = calcHealthScore(
      orders,
      expenses,
      products,
      expenseCategories,
      nowMs,
      initialCash
    );
    const overdue = calcOverdueReceivables(orders, nowMs);

    const d30 = new Date(nowMs - 30 * 86400000);
    const curMonthExp = expenses.filter(
      (e) => !e.isPrive && e.paid && new Date(e.date) >= d30
    );
    const topExpenseCategories = expenseCategories
      .map((cat) => {
        const sum = curMonthExp
          .filter((e) => e.categoryId === cat.id)
          .reduce((s, e) => s + e.amount, 0);
        const limit = budgets[cat.id];
        const pct = limit && limit > 0 ? Math.round((sum / limit) * 100) : undefined;
        return {
          name: cat.name,
          group: cat.group,
          amount: sum,
          limit,
          pctOfLimit: pct,
        };
      })
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const playbookEval = evaluateBusinessPlaybook({
      orders,
      expenses,
      products,
      rawMaterials,
      expenseCategories,
      initialCash,
      fixedCosts,
      now: nowMs,
    });

    const pendingShipmentsCount = validOrders.filter(
      (o) =>
        o.shipmentStatus === "baru" ||
        o.shipmentStatus === "diproses" ||
        o.shipmentStatus === "dikemas"
    ).length;

    return {
      ownerName: ownerName || undefined,
      businessName: activeTenant?.name ?? "Toko UMKM",
      businessType: activeTenant?.businessType ?? "UMKM",
      businessMemory: savedMemory || undefined,
      periodNote:
        paidOrders.length < 5
          ? `Data transaksi masih terbatas (${paidOrders.length} pesanan lunas tercatat).`
          : `Data 30 hari terakhir (${paidOrders.length} pesanan lunas tercatat).`,
      totalOrdersCount: validOrders.length,
      paidOrdersCount: paidOrders.length,
      weeklyRevenue: weekly.revenue,
      weeklyProfit: weekly.netProfit,
      monthlyRevenue: monthly.revenue,
      monthlyCogs: monthly.cogs,
      monthlyOperationalExpense: monthly.operationalExpense,
      monthlyProfit: monthly.netProfit,
      healthScore: health.total,
      healthStatus: health.label,
      currentCash: cashPos.kasEst,
      initialCash,
      monthlyFixedCosts,
      upcomingDebt30: cashPos.upcomingDebt,
      cashReserve: cashPos.cadangan,
      safeWithdrawAmount: cashPos.uangAman,
      overdueReceivablesCount: overdue.count,
      overdueReceivablesTotal: overdue.total,
      pendingShipmentsCount,
      products: productsDetail,
      lowStockProducts: products
        .filter((p) => p.stock <= p.minStock)
        .map((p) => p.name),
      rawMaterialsCount: rawMaterials.length,
      lowStockMaterials: rawMaterials
        .filter((m) => m.stock <= m.minStock)
        .map((m) => ({
          name: m.name,
          stock: m.stock,
          minStock: m.minStock,
          unit: m.unit,
        })),
      activeStockMaterials: rawMaterials
        .filter((m) => m.stock > 0)
        .slice(0, 10)
        .map((m) => ({ name: m.name, stock: m.stock, unit: m.unit })),
      topExpenseCategories,
      playbook: buildPlaybookSummaryForAI(playbookEval),
    };
  }

  async function sendMessage(text: string) {
    const cleanText = text.trim();
    if (!cleanText || isTyping) return;

    const targetSessionId = activeSessionId ?? `chat-${crypto.randomUUID()}`;
    if (!activeSessionId) {
      setActiveSessionId(targetSessionId);
    }

    const historyPayload: ChatHistoryItem[] = activeMessages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    const sentAt = new Date();
    const userMsg: CopilotMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: cleanText,
      timestamp: sentAt.toISOString(),
    };
    appendMessageToSession(targetSessionId, userMsg);
    setInput("");
    setIsTyping(true);

    try {
      const snapshot = buildRichSnapshot(sentAt.getTime());
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleanText,
          context: snapshot,
          history: historyPayload,
        }),
      });
      const result: unknown = await response.json();
      const resultRecord =
        typeof result === "object" && result !== null
          ? (result as Record<string, unknown>)
          : {};
      if (!response.ok) {
        throw new Error(
          typeof resultRecord.error === "string"
            ? resultRecord.error
            : "Copilot belum dapat menjawab."
        );
      }
      const answer =
        typeof resultRecord.answer === "string"
          ? resultRecord.answer
          : "Maaf, saya belum dapat menjawab sekarang.";

      const playbooks: CopilotPlaybookRef[] = Array.isArray(resultRecord.playbooks)
        ? resultRecord.playbooks.flatMap((item) => {
            if (
              typeof item === "object" &&
              item !== null &&
              typeof (item as Record<string, unknown>).id === "string" &&
              typeof (item as Record<string, unknown>).title === "string"
            ) {
              return [
                {
                  id: (item as Record<string, string>).id,
                  title: (item as Record<string, string>).title,
                },
              ];
            }
            return [];
          })
        : [];

      const assistantMsg: CopilotMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: answer,
        timestamp: new Date().toISOString(),
        playbooks,
      };
      appendMessageToSession(targetSessionId, assistantMsg);
    } catch (err) {
      const errText =
        err instanceof Error && err.message
          ? err.message
          : "Maaf, saya belum dapat menjawab sekarang. Silakan coba lagi sebentar.";
      const assistantMsg: CopilotMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: errText,
        timestamp: new Date().toISOString(),
      };
      appendMessageToSession(targetSessionId, assistantMsg);
    } finally {
      setIsTyping(false);
    }
  }

  function handleNewChat() {
    setActiveSessionId(null);
    setMobileHistoryOpen(false);
  }

  function handleSelectSession(sessionId: string) {
    setActiveSessionId(sessionId);
    setMobileHistoryOpen(false);
  }

  function handleDeleteSession(e: React.MouseEvent, sessionId: string) {
    e.stopPropagation();
    deleteCopilotSession(sessionId);
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
    }
  }

  const historySidebarContent = (
    <div className="flex h-full flex-col">
      {/* New Chat Button */}
      <div className="p-3 border-b border-[hsl(var(--border))]">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Obrolan Baru</span>
        </button>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        <div className="px-2 py-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[hsl(var(--muted-fg))]">
            Riwayat Obrolan
          </span>
          <span className="text-[10px] font-semibold text-[hsl(var(--muted-fg))]">
            {sessions.length}
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="px-3 py-6 text-center rounded-xl border border-dashed border-[hsl(var(--border))] text-[11px] text-[hsl(var(--muted-fg))] leading-relaxed">
            Belum ada riwayat obrolan. Kirim pertanyaan pertamamu untuk menyimpannya di sini.
          </div>
        ) : (
          sessions.map((sess) => {
            const isSelected = sess.id === activeSessionId;
            return (
              <div
                key={sess.id}
                onClick={() => handleSelectSession(sess.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectSession(sess.id);
                  }
                }}
                className={`group flex items-start justify-between gap-2 px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-indigo-50 text-indigo-900 border border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800/70"
                    : "hover:bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] border border-transparent"
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <MessageSquare
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      isSelected
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-[hsl(var(--muted-fg))]"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{sess.title}</p>
                    <p className="text-[10px] text-[hsl(var(--muted-fg))] mt-0.5">
                      {formatSessionTime(sess.updatedAt)} · {sess.messages.length} pesan
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSession(e, sess.id)}
                  title="Hapus obrolan ini"
                  className="p-1 rounded-md text-[hsl(var(--muted-fg))] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Docked AI Memory Card */}
      <div className="p-3 border-t border-[hsl(var(--border))]">
        <button
          type="button"
          onClick={() => setShowMemoryModal(true)}
          className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
            savedMemory
              ? "border-indigo-200 bg-indigo-50/60 hover:bg-indigo-50 dark:border-indigo-900/60 dark:bg-indigo-950/30"
              : "border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:border-indigo-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[hsl(var(--foreground))]">
              <Brain className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Memori AI
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                savedMemory
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))]"
              }`}
            >
              {savedMemory ? "Aktif" : "Kosong"}
            </span>
          </div>
          <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1 line-clamp-2 leading-snug">
            {savedMemory || "Tambahkan info target pembeli & jam buka agar saran makin pas."}
          </p>
        </button>
      </div>
    </div>
  );

  return (
    <DashboardLayout
      title="Tanya AI"
      subtitle="Teman diskusi strategi & keuangan khusus Pemilik Usaha"
      fixedWorkspace
      ownerOnly
    >
      <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm">
        {/* Desktop History Sidebar */}
        {historyOpen && (
          <aside className="hidden lg:flex w-72 shrink-0 flex-col border-r border-[hsl(var(--border))] bg-[hsl(var(--muted))]/20">
            {historySidebarContent}
          </aside>
        )}

        {/* Mobile History Drawer */}
        {mobileHistoryOpen && (
          <div
            className="fixed inset-0 z-40 flex lg:hidden bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileHistoryOpen(false)}
          >
            <aside
              className="w-72 max-w-[82vw] h-full bg-[hsl(var(--card))] border-r border-[hsl(var(--border))] shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-3.5 py-3 border-b border-[hsl(var(--border))]">
                <span className="text-xs font-bold">Riwayat & Memori AI</span>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(false)}
                  className="p-1 rounded-lg text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">{historySidebarContent}</div>
            </aside>
          </div>
        )}

        {/* Main Chat Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Slim Top Toolbar */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[hsl(var(--border))] px-3.5 sm:px-5">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                title={historyOpen ? "Sembunyikan riwayat chat" : "Tampilkan riwayat chat"}
                className="hidden lg:inline-flex p-1.5 rounded-lg text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
              >
                {historyOpen ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                title="Buka riwayat chat"
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] text-xs font-semibold text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] cursor-pointer"
              >
                <PanelLeftOpen className="w-3.5 h-3.5" />
                <span>Riwayat ({sessions.length})</span>
              </button>
              <h2 className="text-xs font-bold text-[hsl(var(--foreground))] truncate">
                {activeSession ? activeSession.title : "Obrolan Baru"}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!historyOpen && (
                <button
                  type="button"
                  onClick={() => setShowMemoryModal(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] text-xs font-semibold text-[hsl(var(--foreground))] hover:border-indigo-300 transition-colors cursor-pointer"
                >
                  <Brain className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>{savedMemory ? "Memori Aktif" : "Isi Memori AI"}</span>
                </button>
              )}
              {activeSession && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] text-xs font-semibold text-[hsl(var(--foreground))] hover:border-indigo-300 hover:bg-[hsl(var(--muted))]/60 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Baru</span>
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Messages OR Centered Welcome State */}
          <div className="flex-1 overflow-y-auto">
            {activeMessages.length === 0 ? (
              <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-5 py-8">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm mb-4">
                  <Bot className="w-6 h-6" />
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[hsl(var(--foreground))]">
                  {ownerName
                    ? `Halo, ${ownerName}! Yuk ngobrolin usahamu hari ini`
                    : "Halo! Yuk ngobrolin usahamu hari ini"}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--muted-fg))] max-w-xl">
                  Lagi cari strategi biar makin laris, mau cek kas &amp; laba, atau butuh ide promo? Pilih topik di bawah atau langsung ketik aja, kita bahas bareng sesuai kondisi tokomu.
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      disabled={isTyping}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30 px-4 py-3 text-left text-xs font-medium text-[hsl(var(--foreground))] transition-all hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 disabled:opacity-50 cursor-pointer"
                    >
                      <span className="leading-snug">{q}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[hsl(var(--muted-fg))] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-5 px-4 sm:px-6 py-5">
                {activeMessages.map((msg) => (
                  <MessageBubble key={msg.id} msg={msg} />
                ))}
                {isTyping && (
                  <div className="flex items-start gap-3 animate-fade-in">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                    <TypingIndicator />
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Bottom Composer */}
          <div className="shrink-0 border-t border-[hsl(var(--border))] bg-[hsl(var(--card))] px-4 sm:px-6 py-3.5">
            <div className="mx-auto max-w-3xl">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-center gap-2 rounded-2xl border border-[hsl(var(--input))] bg-[hsl(var(--background))] p-1.5 pl-4 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-500/10 transition-all"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Tanyakan strategi bisnis, langkah selanjutnya, kas, stok, atau ide promo..."
                  disabled={isTyping}
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[hsl(var(--foreground))] outline-none placeholder:text-[hsl(var(--muted-fg))] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isTyping || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  aria-label="Kirim pertanyaan"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
              <p className="mt-1.5 text-center text-[10px] text-[hsl(var(--muted-fg))]">
                Tekan Enter untuk kirim · Jawaban disesuaikan langsung dengan data &amp; memori tokomu
              </p>
            </div>
          </div>
        </div>
      </div>

      {showMemoryModal && (
        <MemoryModal
          initialValue={savedMemory}
          onSave={setCopilotMemory}
          onClose={() => setShowMemoryModal(false)}
        />
      )}
    </DashboardLayout>
  );
}
