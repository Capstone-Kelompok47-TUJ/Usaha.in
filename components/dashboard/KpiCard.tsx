"use client";

import { formatRp } from "@/lib/finance";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface KpiCardProps {
  label: string;
  value: string | number;
  pct?: number;
  icon: React.ReactNode;
  color?: string;
  isCurrency?: boolean;
}

export function KpiCard({ label, value, pct, icon, color = "blue", isCurrency }: KpiCardProps) {
  const colorMap: Record<string, string> = {
    blue:   "bg-blue-50/70 dark:bg-blue-950/25 border-blue-200 dark:border-blue-900/50",
    green:  "bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/50",
    red:    "bg-red-50/70 dark:bg-red-950/25 border-red-200 dark:border-red-900/50",
    purple: "bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/50",
  };
  const iconColorMap: Record<string, string> = {
    blue:   "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
    green:  "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400",
    red:    "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400",
    purple: "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400",
  };

  const displayValue =
    isCurrency && typeof value === "number" ? formatRp(value) : value;

  return (
    <div
      className={`card ${colorMap[color]} border animate-fade-in h-full flex flex-col justify-between gap-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] sm:text-xs font-semibold text-[hsl(var(--muted-fg))] uppercase tracking-wide leading-snug">
          {label}
        </p>
        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${iconColorMap[color]}`}>
          {icon}
        </div>
      </div>
      <div className="space-y-1 min-w-0">
        <p className="text-lg sm:text-2xl font-bold tracking-tight truncate tabular-nums">
          {displayValue}
        </p>
        {pct !== undefined && (
          <div className="flex items-center gap-1 text-[11px] font-medium tabular-nums flex-wrap">
            {pct > 0 ? (
              <>
                <TrendingUp className="w-3 h-3 text-green-500 shrink-0" />
                <span className="text-green-600 dark:text-green-400">+{pct}%</span>
              </>
            ) : pct < 0 ? (
              <>
                <TrendingDown className="w-3 h-3 text-red-500 shrink-0" />
                <span className="text-red-600 dark:text-red-400">{pct}%</span>
              </>
            ) : (
              <>
                <Minus className="w-3 h-3 text-[hsl(var(--muted-fg))] shrink-0" />
                <span className="text-[hsl(var(--muted-fg))]">0%</span>
              </>
            )}
            <span className="text-[hsl(var(--muted-fg))]">vs periode lalu</span>
          </div>
        )}
      </div>
    </div>
  );
}
