"use client";

import { useStore } from "@/lib/store";
import { AccountSwitcher } from "./AccountSwitcher";
import {
  Moon,
  Sun,
  Search,
  HelpCircle,
  Store,
} from "lucide-react";
import { useState, useEffect } from "react";

interface HeaderProps {
  title: string;
  subtitle?: string;
  onOpenSearch?: () => void;
  onOpenShortcuts?: () => void;
}

export function Header({
  title,
  subtitle,
  onOpenSearch,
  onOpenShortcuts,
}: HeaderProps) {
  const getActiveTenant = useStore((s) => s.getActiveTenant);
  const activeTenant = getActiveTenant();
  const [dark, setDark] = useState(false);

  // Dark mode toggle
  useEffect(() => {
    const stored = localStorage.getItem("theme");
    if (stored === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }
  }, []);

  function toggleDark() {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }

  // Helper function to format business type label
  const businessTypeLabel =
    activeTenant?.businessType?.trim() ||
    (activeTenant?.businessSettings?.businessType === "produksi" ? "Usaha Produksi" : "Toko Dagang");

  return (
    <header className="h-16 shrink-0 flex items-center justify-between pl-14 pr-3 sm:pl-16 sm:pr-4 lg:px-6 border-b border-[hsl(var(--border))] bg-[hsl(var(--card))] gap-2 sm:gap-3 z-20">
      {/* Left / Business Name (tablet only, desktop already shows it in Sidebar) & Page Title */}
      <div className="flex flex-1 items-center gap-3 min-w-0">
        <div className="hidden sm:flex lg:hidden items-center gap-2 pr-3 border-r border-[hsl(var(--border))] shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[hsl(var(--foreground))] truncate max-w-[120px] leading-tight">
              {activeTenant?.name ?? "Usaha.in"}
            </div>
            <div className="text-[10px] text-[hsl(var(--muted-fg))] leading-tight truncate max-w-[120px]">
              {businessTypeLabel}
            </div>
          </div>
        </div>

        {/* Page Title Context */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-bold text-sm lg:text-base leading-tight truncate text-[hsl(var(--foreground))]">
              {title}
            </h1>
            <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[10px] font-medium text-[hsl(var(--muted-fg))] shrink-0 whitespace-nowrap">
              <Store className="w-3 h-3 text-blue-500" />
              {businessTypeLabel}
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] text-[hsl(var(--muted-fg))] truncate leading-tight hidden md:block mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Middle: Global Search Bar (Ctrl+K trigger) */}
      <div className="hidden md:block w-48 lg:w-56 xl:w-64 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          id="global-search-trigger"
          className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/40 hover:bg-[hsl(var(--muted))] hover:border-blue-400/40 text-xs text-[hsl(var(--muted-fg))] transition-all group cursor-pointer shadow-2xs"
        >
          <div className="flex items-center gap-2 min-w-0 truncate">
            <Search className="w-3.5 h-3.5 shrink-0 text-[hsl(var(--muted-fg))] group-hover:text-blue-500 transition-colors" />
            <span className="truncate">Cari pesanan, produk, atau menu...</span>
          </div>
          <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-[hsl(var(--card))] border border-[hsl(var(--border))] shadow-2xs text-[hsl(var(--muted-fg))] group-hover:text-[hsl(var(--foreground))] whitespace-nowrap shrink-0">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Mobile Search Button */}
        <button
          onClick={onOpenSearch}
          className="md:hidden p-2 rounded-lg hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] transition-colors"
          title="Cari Cepat (Ctrl+K)"
          aria-label="Cari Cepat"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Keyboard Shortcuts / Help Button "?" */}
        <button
          onClick={onOpenShortcuts}
          id="shortcuts-help-btn"
          title="Bantuan & Pintasan Keyboard (?)"
          aria-label="Bantuan & Pintasan"
          className="p-2 rounded-lg hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center justify-center cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Dark mode */}
        <button
          onClick={toggleDark}
          id="dark-mode-toggle"
          title={dark ? "Mode Terang" : "Mode Gelap"}
          className="p-2 rounded-lg hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] transition-colors cursor-pointer"
        >
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="w-px h-5 bg-[hsl(var(--border))] mx-0.5" />

        {/* Account Menu / Switcher */}
        <AccountSwitcher />
      </div>
    </header>
  );
}
