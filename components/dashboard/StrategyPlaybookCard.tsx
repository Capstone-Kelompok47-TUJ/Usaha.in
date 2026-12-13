"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Trophy,
  Sparkles,
  ArrowRight,
  Flame,
  Bot,
  Flag,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { evaluateBusinessPlaybook } from "@/lib/playbook";
import type { PriorityQuest } from "@/lib/playbook";

const TONE_STYLES: Record<
  PriorityQuest["tone"],
  { badge: string; border: string; bg: string }
> = {
  red: {
    badge: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
    border: "border-red-200/80 dark:border-red-900/50",
    bg: "bg-red-50/40 dark:bg-red-950/15",
  },
  amber: {
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    border: "border-amber-200/80 dark:border-amber-900/50",
    bg: "bg-amber-50/40 dark:bg-amber-950/15",
  },
  blue: {
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    border: "border-blue-200/80 dark:border-blue-900/50",
    bg: "bg-blue-50/40 dark:bg-blue-950/15",
  },
  emerald: {
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    border: "border-emerald-200/80 dark:border-emerald-900/50",
    bg: "bg-emerald-50/40 dark:bg-emerald-950/15",
  },
};

export function StrategyPlaybookCard({ now }: { now: number }) {
  const rawOrders = useStore((s) => s.orders);
  const rawExpenses = useStore((s) => s.expenses);
  const rawProducts = useStore((s) => s.products);
  const rawMaterialsAll = useStore((s) => s.rawMaterials);
  const expenseCategories = useStore((s) => s.expenseCategories);
  const activeTenantId = useStore((s) => s.activeTenantId);
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();

  const [manualLevel, setManualLevel] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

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
    () => rawMaterialsAll.filter((m) => m.tenantId === activeTenantId),
    [rawMaterialsAll, activeTenantId]
  );

  const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
  const fixedCosts = useMemo(
    () => activeTenant?.businessSettings?.fixedCosts ?? [],
    [activeTenant]
  );

  const evaluation = useMemo(
    () =>
      evaluateBusinessPlaybook({
        orders,
        expenses,
        products,
        rawMaterials,
        expenseCategories,
        initialCash,
        fixedCosts,
        now,
      }),
    [
      orders,
      expenses,
      products,
      rawMaterials,
      expenseCategories,
      initialCash,
      fixedCosts,
      now,
    ]
  );

  const {
    levels,
    completedCount,
    totalCount,
    progressPct,
    allComplete,
    activeLevel: activeLevelObj,
    nextMainQuest,
    priorityQuests,
  } = evaluation;

  const displayedLevel =
    levels.find((l) => l.level === manualLevel) ?? activeLevelObj;

  const topUrgentCount = priorityQuests.filter(
    (pq) => pq.tone === "red" || pq.tone === "amber"
  ).length;
  const nextFocus = nextMainQuest
    ? {
        label: "Misi berikutnya",
        title: nextMainQuest.title,
        ctaLabel: nextMainQuest.ctaLabel,
        href: nextMainQuest.href,
      }
    : {
        label: "Prioritas hari ini",
        title: priorityQuests[0]?.title ?? "Operasional Hari Ini Terkendali",
        ctaLabel: priorityQuests[0]?.ctaLabel ?? "Tanya AI",
        href: priorityQuests[0]?.href ?? "/copilot",
      };

  return (
    <section
      className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-r from-indigo-50/60 via-[hsl(var(--card))] to-[hsl(var(--card))] dark:from-indigo-950/30 transition-all"
      aria-labelledby="strategy-playbook-title"
    >
      {/* Compact Always-Visible Quest Bar */}
      <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              allComplete
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
            }`}
          >
            {allComplete ? (
              <Trophy className="w-4 h-4" />
            ) : (
              <Flag className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="strategy-playbook-title"
                className="text-xs font-bold text-[hsl(var(--foreground))]"
              >
                Misi Strategi Usaha
              </h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  allComplete
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                }`}
              >
                {allComplete
                  ? "Master UMKM"
                  : `Lv.${activeLevelObj.level} · ${activeLevelObj.shortTitle}`}
              </span>
              <div className="hidden sm:flex items-center gap-1.5">
                <div className="w-20 h-1.5 rounded-full bg-[hsl(var(--muted))] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      allComplete
                        ? "bg-emerald-500"
                        : "bg-gradient-to-r from-blue-500 to-indigo-600"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {completedCount}/{totalCount} ({progressPct}%)
                </span>
              </div>
            </div>

            {!expanded ? (
              <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5 truncate">
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {nextFocus.label}:
                </span>{" "}
                {nextFocus.title}
              </p>
            ) : (
              <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5">
                {allComplete
                  ? "Semua misi utama telah selesai! Terus pantau misi prioritas harian agar usahamu makin berkembang."
                  : activeLevelObj.subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {!expanded && (
            <Link
              href={nextFocus.href}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
            >
              {nextFocus.ctaLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:border-indigo-300 dark:hover:border-indigo-700 text-xs font-semibold text-[hsl(var(--foreground))] transition-colors cursor-pointer"
          >
            {!expanded && topUrgentCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            )}
            <span>{expanded ? "Ringkas" : "Lihat Semua Misi"}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-[hsl(var(--muted-fg))]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[hsl(var(--muted-fg))]" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Full Quest Board */}
      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-indigo-200/60 dark:border-indigo-900/40 space-y-4">
          {/* Mobile Progress Bar */}
          <div className="sm:hidden">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-[hsl(var(--foreground))]">
                {completedCount}/{totalCount} Misi Utama
              </span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                {progressPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[hsl(var(--muted))] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  allComplete
                    ? "bg-emerald-500"
                    : "bg-gradient-to-r from-blue-500 to-indigo-600"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Level Stepper Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {levels.map((lvl) => {
              const lvlDone = lvl.quests.filter((q) => q.completed).length;
              const lvlComplete = lvlDone === lvl.quests.length;
              const isCurrent = lvl.level === activeLevelObj.level && !allComplete;
              const isSelected = lvl.level === displayedLevel.level;

              return (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() =>
                    setManualLevel(lvl.level === activeLevelObj.level ? null : lvl.level)
                  }
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-2xs"
                      : "border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:border-indigo-300 dark:hover:border-indigo-800"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wide ${
                          lvlComplete
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isCurrent
                              ? "text-indigo-600 dark:text-indigo-400"
                              : "text-[hsl(var(--muted-fg))]"
                        }`}
                      >
                        Lv.{lvl.level}
                      </span>
                      <span className="text-xs font-bold truncate">
                        {lvl.shortTitle}
                      </span>
                    </div>
                    <p className="text-[10px] text-[hsl(var(--muted-fg))] mt-0.5">
                      {lvlDone}/{lvl.quests.length} selesai
                    </p>
                  </div>
                  {lvlComplete ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : isCurrent ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0 animate-pulse" />
                  ) : (
                    <Circle className="w-4 h-4 text-[hsl(var(--muted-fg))]/50 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Main Content Grid: Main Quests (Left) + Daily Priority Quests (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Main Quests of Selected Level */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[hsl(var(--foreground))] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  {displayedLevel.title}
                </p>
                {manualLevel !== null && manualLevel !== activeLevelObj.level && (
                  <button
                    type="button"
                    onClick={() => setManualLevel(null)}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Kembali ke Tahap Aktif →
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {displayedLevel.quests.map((q) => (
                  <div
                    key={q.id}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      q.completed
                        ? "border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/15"
                        : "border-[hsl(var(--border))] bg-[hsl(var(--card))]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {q.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={`text-xs font-bold ${
                              q.completed
                                ? "text-emerald-800 dark:text-emerald-300"
                                : "text-[hsl(var(--foreground))]"
                            }`}
                          >
                            {q.title}
                          </p>
                          {q.progressText && (
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                                q.completed
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                                  : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))]"
                              }`}
                            >
                              {q.progressText}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-0.5 leading-relaxed">
                          {q.reason}
                        </p>
                      </div>
                    </div>

                    {q.completed ? (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0 sm:ml-2">
                        Selesai ✓
                      </span>
                    ) : (
                      <Link
                        href={q.href}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0 transition-colors"
                      >
                        {q.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Dynamic Priority Quests */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[hsl(var(--foreground))] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  Misi Prioritas Hari Ini
                </p>
                <div className="space-y-2">
                  {priorityQuests.map((pq) => {
                    const style = TONE_STYLES[pq.tone];
                    return (
                      <div
                        key={pq.id}
                        className={`p-3 rounded-xl border ${style.border} ${style.bg} flex items-start justify-between gap-2.5`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${style.badge}`}
                            >
                              {pq.badge}
                            </span>
                            <p className="text-xs font-bold text-[hsl(var(--foreground))] truncate">
                              {pq.title}
                            </p>
                          </div>
                          <p className="text-[11px] text-[hsl(var(--muted-fg))] leading-relaxed">
                            {pq.reason}
                          </p>
                        </div>
                        <Link
                          href={pq.href}
                          className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 mt-0.5 whitespace-nowrap"
                        >
                          {pq.ctaLabel} →
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Link
                href="/copilot"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-indigo-200/80 dark:border-indigo-900/50 bg-[hsl(var(--card))] hover:border-indigo-400 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold text-[hsl(var(--foreground))] truncate">
                    Bingung jalankan misi? Minta saran strategi ke Tanya AI
                  </span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
