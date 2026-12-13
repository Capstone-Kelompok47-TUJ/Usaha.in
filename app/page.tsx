"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import {
  ShoppingCart, Warehouse, CreditCard,
  Bot, ArrowRight, CheckCircle2, Sparkles,
  ChevronRight, Moon, Sun,
  PieChart, DollarSign, Flag,
  Menu, X,
} from "lucide-react";
import { LogoIcon } from "@/components/ui/Logo";

export default function LandingPage() {
  const isAuthenticated = useStore((s) => s.isAuthenticated);

  const [dark, setDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"pencatatan" | "analitik" | "copilot" | "keuangan">("pencatatan");
  const [faqOpen, setFaqOpen] = useState<number | null>(null);

  function jumpToPreviewTab(tab: "pencatatan" | "analitik" | "copilot" | "keuangan") {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    const el = document.getElementById("preview");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    if (stored === "dark") {
      document.documentElement.classList.add("dark");
      const timer = window.setTimeout(() => setDark(true), 0);
      return () => window.clearTimeout(timer);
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

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] text-[hsl(var(--foreground))] transition-colors selection:bg-blue-600 selection:text-white">
      {/* 1. STICKY NAVBAR */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-[hsl(var(--background))]/90 border-b border-[hsl(var(--border))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group shrink-0">
            <LogoIcon className="w-8 h-8 sm:w-9 sm:h-9 group-hover:scale-105 transition-transform" size={36} />
            <div>
              <div className="font-extrabold text-sm sm:text-base tracking-tight leading-tight flex items-center gap-1.5 text-[hsl(var(--foreground))]">
                Usaha.in
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300">
                  UMKM
                </span>
              </div>
              <div className="hidden sm:block text-[10px] text-[hsl(var(--muted-fg))] leading-none">
                Sistem Operasional & Keuangan
              </div>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[hsl(var(--muted-fg))] whitespace-nowrap">
            <a href="#fitur" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Fitur Utama
            </a>
            <button
              type="button"
              onClick={() => jumpToPreviewTab("analitik")}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <PieChart className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              Misi &amp; Analisis
            </button>
            <button
              type="button"
              onClick={() => jumpToPreviewTab("copilot")}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-purple-500 shrink-0" />
              Tanya AI
            </button>
            <button
              type="button"
              onClick={() => jumpToPreviewTab("keuangan")}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              Laporan Keuangan
            </button>
            <a href="#faq" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Tanya Jawab
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={toggleDark}
              className="p-2 rounded-lg text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
              title={dark ? "Mode Terang" : "Mode Gelap"}
              aria-label={dark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <span className="sm:hidden">Dashboard</span>
                <span className="hidden sm:inline">Buka Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3.5 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Masuk
                </Link>
                <Link
                  href="/daftar"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 hover:shadow-lg transition-all whitespace-nowrap"
                >
                  <span>Daftar Usaha</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[hsl(var(--border))] bg-[hsl(var(--card))] px-4 py-4 space-y-2 animate-fade-in">
            <a
              href="#fitur"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]"
            >
              Fitur Utama
            </a>
            <button
              type="button"
              onClick={() => jumpToPreviewTab("analitik")}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] flex items-center gap-2"
            >
              <PieChart className="w-4 h-4 text-blue-500" />
              Misi &amp; Analisis
            </button>
            <button
              type="button"
              onClick={() => jumpToPreviewTab("copilot")}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] flex items-center gap-2"
            >
              <Bot className="w-4 h-4 text-purple-500" />
              Tanya AI
            </button>
            <button
              type="button"
              onClick={() => jumpToPreviewTab("keuangan")}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]"
            >
              Laporan Keuangan
            </button>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]"
            >
              Tanya Jawab
            </a>
            {!isAuthenticated && (
              <div className="pt-2 border-t border-[hsl(var(--border))] flex gap-2">
                <Link
                  href="/daftar"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-sm text-center"
                >
                  Daftar Usaha
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28">
        {/* Glow background */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-blue-500/15 via-purple-500/10 to-transparent blur-3xl pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center">
          {/* Single concise operational notice */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 shadow-xs mb-6">
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>Pendamping manajemen toko & keuangan UMKM — lebih rapi, terarah, dan dibantu AI</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight max-w-4xl mx-auto leading-tight sm:leading-tight text-[hsl(var(--foreground))]">
            Kelola Toko Lebih Rapi &amp; Terarah{" "}
            <span className="text-blue-600 dark:text-blue-400">
              untuk Pertumbuhan UMKM
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-6 text-base sm:text-lg text-[hsl(var(--muted-fg))] max-w-2xl mx-auto leading-relaxed">
            Atur penjualan, stok &amp; produk, pengeluaran, hingga laporan keuangan dalam satu aplikasi. Ikuti panduan <strong className="text-[hsl(var(--foreground))]">Misi Strategi Usaha</strong>, pantau <strong className="text-[hsl(var(--foreground))]">Batas Aman Tarik Laba</strong>, dan diskusi bisnis kapan saja lewat <strong className="text-[hsl(var(--foreground))]">Tanya AI</strong>.
          </p>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 w-full sm:w-auto">
            <Link
              href="/daftar"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
            >
              <span>Mulai Sekarang (Gratis)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              <span>Masuk ke Akun</span>
            </Link>
          </div>

          {/* Core Highlights */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-[hsl(var(--muted-fg))]">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Misi Strategi Usaha Bertahap
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Pantau Kas &amp; Batas Aman Tarik Laba
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Tanya AI Teman Diskusi Bisnis
            </span>
          </div>

          {/* 3. INTERACTIVE FEATURE TAB PREVIEW */}
          <div id="preview" className="mt-14 max-w-5xl mx-auto rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-xl overflow-hidden text-left w-full scroll-mt-24">
            {/* Window header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-3 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50 gap-3">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-amber-400" />
                <div className="w-3 h-3 rounded-full bg-emerald-400" />
                <span className="text-[11px] font-mono text-[hsl(var(--muted-fg))] ml-2 hidden sm:inline">
                  https://usaha.in/app
                </span>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 bg-[hsl(var(--card))] p-1 rounded-lg border border-[hsl(var(--border))] text-xs font-medium overflow-x-auto">
                <button
                  onClick={() => setActiveTab("pencatatan")}
                  className={`px-3 py-1 rounded-md transition-all shrink-0 cursor-pointer ${
                    activeTab === "pencatatan"
                      ? "bg-blue-600 text-white font-semibold shadow-xs"
                      : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
                  }`}
                >
                  Manajemen Toko
                </button>
                <button
                  onClick={() => setActiveTab("analitik")}
                  className={`px-3 py-1 rounded-md transition-all shrink-0 cursor-pointer ${
                    activeTab === "analitik"
                      ? "bg-indigo-600 text-white font-semibold shadow-xs"
                      : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
                  }`}
                >
                  Misi &amp; Analisis
                </button>
                <button
                  onClick={() => setActiveTab("copilot")}
                  className={`px-3 py-1 rounded-md transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
                    activeTab === "copilot"
                      ? "bg-purple-600 text-white font-semibold shadow-xs"
                      : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" /> Tanya AI
                </button>
                <button
                  onClick={() => setActiveTab("keuangan")}
                  className={`px-3 py-1 rounded-md transition-all shrink-0 cursor-pointer ${
                    activeTab === "keuangan"
                      ? "bg-emerald-600 text-white font-semibold shadow-xs"
                      : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
                  }`}
                >
                  Laporan Keuangan
                </button>
              </div>
            </div>

            {/* Tab Body */}
            <div className="p-6 sm:p-8">
              {/* TAB 1: MANAJEMEN OPERASIONAL TOKO */}
              {activeTab === "pencatatan" && (
                <div className="space-y-6 animate-fade-in">
                  <div>
                    <h3 className="font-bold text-base sm:text-lg text-[hsl(var(--foreground))]">
                      Manajemen Operasional Toko yang Terarah
                    </h3>
                    <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5">
                      Kelola aktivitas harian toko dari satu tempat yang saling terhubung agar pencatatan rapi dan pemilik selalu tahu kondisi usahanya.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-blue-700 dark:text-blue-400">Penjualan &amp; Margin</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300 font-semibold">
                          Terjaga
                        </span>
                      </div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">Catat transaksi ambil di toko atau kirim dengan pengurangan stok otomatis dan batas aman diskon serta ongkir.</p>
                    </div>

                    <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">Stok &amp; Produk</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-300 font-semibold">
                          Terhubung
                        </span>
                      </div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">Belanja bahan &amp; kemasan langsung masuk stok dan otomatis menghitung modal HPP saat membuat produk siap jual.</p>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Pengeluaran &amp; Kas</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-semibold">
                          Terkendali
                        </span>
                      </div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">Pantau kas usaha secara nyata, kendalikan pengeluaran sesuai saldo tersedia, dan pisahkan penarikan pribadi.</p>
                    </div>

                    <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-400">Tagihan &amp; Pengiriman</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 font-semibold">
                          Terjadwal
                        </span>
                      </div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))]">Lacak pelunasan piutang, utang jatuh tempo, serta status pengemasan sampai pesanan selesai diterima pembeli.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: MISI & ANALISIS */}
              {activeTab === "analitik" && (
                <div className="space-y-4 animate-fade-in" id="analitik">
                  <div>
                    <h3 className="font-bold text-base sm:text-lg text-[hsl(var(--foreground))]">
                      Misi Strategi Bertahap &amp; Skor Kesehatan Usaha
                    </h3>
                    <p className="text-xs text-[hsl(var(--muted-fg))] mt-0.5">
                      Bukan sekadar laporan angka — selalu ada panduan langkah prioritas agar pemilik toko tahu harus fokus ke mana.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="p-4 rounded-xl bg-[hsl(var(--muted))] border border-[hsl(var(--border))]">
                      <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Misi Strategi Usaha</div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                        Panduan bertahap dari fondasi toko sampai usaha stabil, lengkap dengan misi prioritas harian sesuai kondisi tokomu.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[hsl(var(--muted))] border border-[hsl(var(--border))]">
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Skor Kesehatan Usaha</div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                        Penilaian 0–100 dari 4 pilar penting: Margin Bersih, Perputaran Stok, Kelancaran Piutang, dan Ketahanan Kas.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[hsl(var(--muted))] border border-[hsl(var(--border))]">
                      <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Saran &amp; Analisis Laba</div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                        Membantu memahami pemicu naik-turunnya laba, peringatan stok/anggaran, serta rekomendasi perbaikan prioritas.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: TANYA AI */}
              {activeTab === "copilot" && (
                <div className="space-y-4 animate-fade-in" id="copilot">
                  <div className="p-4 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/40 flex items-start gap-3.5">
                    <div className="p-2 rounded-lg bg-purple-600 text-white shrink-0 mt-0.5">
                      <Bot className="w-5 h-5" />
                    </div>
                    <div className="text-xs text-[hsl(var(--foreground))] leading-relaxed">
                      <p className="font-bold text-purple-700 dark:text-purple-300 mb-1">Tanya AI Usaha.in:</p>
                      &ldquo;Untuk kondisi tokomu saat ini, fokus dulu putar stok produk terlaris jadi kas sebelum belanja bahan baru. Kamu juga bisa coba paket bundling hemat yang tetap aman di bawah margin produkmu — mau saya bantu buatkan contoh kalimat promonya?&rdquo;
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="text-[hsl(var(--muted-fg))] self-center font-medium">Contoh Pertanyaan ke AI:</span>
                    <span className="px-3 py-1.5 rounded-lg bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--foreground))]">
                      Buatkan strategi bisnis untuk usaha saya sekarang
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--foreground))]">
                      Habis ini saya harus ngapain dulu?
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--foreground))]">
                      Berapa Batas Aman Tarik Laba saya?
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 4: LAPORAN KEUANGAN */}
              {activeTab === "keuangan" && (
                <div className="space-y-4 animate-fade-in" id="keuangan">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="p-4 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] shadow-xs">
                      <div className="text-xs font-bold text-blue-600 dark:text-blue-400">1. Laporan Laba Rugi</div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                        Ringkasan otomatis dari omzet bersih, modal pokok barang (HPP), biaya operasional, hingga laba bersih usaha.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] shadow-xs">
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">2. Posisi Keuangan (Neraca)</div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                        Pantau nilai aset kas &amp; stok, utang usaha yang belum lunas, dan modal pemilik secara rapi dan seimbang.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] shadow-xs">
                      <div className="text-xs font-bold text-purple-600 dark:text-purple-400">3. Arus Kas &amp; Batas Aman Tarik Laba</div>
                      <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                        Uang masuk dari penjualan lunas maupun cicilan, uang keluar nyata, serta batas aman pengambilan laba pribadi.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. FITUR UNGGULAN BENTO GRID */}
      <section id="fitur" className="py-20 sm:py-24 bg-[hsl(var(--muted))]/30 border-t border-[hsl(var(--border))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
              Fitur Lengkap Terpadu
            </h2>
            <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Semua Modul Manajemen Toko dalam Satu Aplikasi
            </h3>
            <p className="mt-3 text-sm text-[hsl(var(--muted-fg))]">
              Dirancang agar pemilik dan tim UMKM punya alur kerja yang jelas, rapi, dan selalu terarah setiap hari.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="p-6 rounded-2xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold">Penjualan &amp; Proteksi Margin</h4>
              <p className="text-xs text-[hsl(var(--muted-fg))] leading-relaxed">
                Catat penjualan harian dengan cepat—baik ambil di toko maupun dikirim—dilengkapi batas aman diskon &amp; ongkir agar penjualan tidak merugi.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-6 rounded-2xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Warehouse className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold">Stok, Kemasan &amp; Katalog Produk</h4>
              <p className="text-xs text-[hsl(var(--muted-fg))] leading-relaxed">
                Belanja bahan &amp; kemasan otomatis tercatat ke stok, lalu mudah diracik jadi produk siap jual lengkap dengan hitungan modal HPP dan batas stok aman.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-6 rounded-2xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold">Kas Usaha &amp; Batas Aman Tarik Laba</h4>
              <p className="text-xs text-[hsl(var(--muted-fg))] leading-relaxed">
                Kontrol pengeluaran sesuai kas tersedia, pantau biaya tetap bulanan, dan lihat berapa laba yang benar-benar aman diambil untuk pribadi.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-6 rounded-2xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold">Tagihan, Utang &amp; Pengiriman</h4>
              <p className="text-xs text-[hsl(var(--muted-fg))] leading-relaxed">
                Pantau pelunasan piutang pelanggan, jadwal utang jatuh tempo, serta status paket dalam proses hingga riwayat pengiriman selesai.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-6 rounded-2xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Flag className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold">Misi Strategi Usaha</h4>
              <p className="text-xs text-[hsl(var(--muted-fg))] leading-relaxed">
                Panduan langkah demi langkah dari merapikan fondasi toko sampai usaha stabil, ditambah daftar prioritas harian yang selalu menyesuaikan kondisi tokomu.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="p-6 rounded-2xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold">Tanya AI &amp; Hak Akses Tim</h4>
              <p className="text-xs text-[hsl(var(--muted-fg))] leading-relaxed">
                Diskusikan strategi jualan, ide promo, dan kondisi keuangan langsung dengan asisten AI, sementara akses tim &amp; karyawan tetap aman terkendali.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAQ SECTION */}
      <section id="faq" className="py-20 sm:py-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
            Tanya Jawab
          </h2>
          <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Pertanyaan Seputar Usaha.in
          </h3>
        </div>

        <div className="space-y-3">
          {[
            {
              q: "Bagaimana Usaha.in membantu mengarahkan pengelolaan toko UMKM?",
              a: "Usaha.in menyatukan pencatatan penjualan, stok & produk, pengeluaran, hingga laporan keuangan dalam satu alur yang rapi. Di Beranda selalu ada Misi Strategi bertahap dan skor kesehatan usaha agar pemilik toko tahu langkah prioritas apa yang perlu dikerjakan."
            },
            {
              q: "Apa yang bisa saya tanyakan ke fitur Tanya AI?",
              a: "Kamu bisa berdiskusi santai layaknya teman bisnis—mulai dari minta strategi jualan, menanyakan langkah berikutnya, cek Batas Aman Tarik Laba, evaluasi margin & stok, sampai minta ide promo berdasarkan kondisi nyata tokomu."
            },
            {
              q: "Apa itu fitur 'Batas Aman Tarik Laba'?",
              a: "Fitur ini menghitung berapa dana dari kas usaha yang aman diambil untuk keperluan pribadi pemilik tanpa mengganggu modal awal, biaya tetap bulanan, utang 30 hari ke depan, serta cadangan darurat 10% omzet."
            },
            {
              q: "Apakah Usaha.in cocok untuk pemula dan berbagai jenis UMKM?",
              a: "Ya. Usaha.in dirancang dengan bahasa yang sederhana dan alur yang terarah sehingga mudah digunakan oleh pemilik maupun tim di berbagai bidang usaha—mulai dari kuliner, fashion, retail, hingga jasa—tanpa perlu latar belakang akuntansi."
            }
          ].map((item, idx) => {
            const isOpen = faqOpen === idx;
            return (
              <div
                key={idx}
                className="rounded-xl border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] overflow-hidden transition-all"
              >
                <button
                  onClick={() => setFaqOpen(isOpen ? null : idx)}
                  className="w-full p-4 sm:p-5 text-left font-semibold text-xs sm:text-sm flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronRight
                    className={`w-4 h-4 text-[hsl(var(--muted-fg))] shrink-0 transition-transform ${
                      isOpen ? "rotate-90 text-blue-600" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 text-xs sm:text-sm text-[hsl(var(--muted-fg))] leading-relaxed border-t border-[hsl(var(--border))] pt-3 animate-fade-in">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. BIG CALL TO ACTION BANNER */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white p-8 sm:p-14 overflow-hidden shadow-2xl text-center">
          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <h3 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              Kelola Toko Lebih Terarah, Mulai Hari Ini
            </h3>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed">
              Rapikan operasional harian toko, ikuti misi strategi bertahap, dan diskusikan langkah bisnismu kapan saja bersama Tanya AI.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/daftar"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white text-blue-700 font-bold text-sm hover:bg-slate-100 shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Daftar Usaha Baru</span>
                <ArrowRight className="w-4 h-4 text-blue-700" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Masuk ke Dashboard</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FOOTER */}
      <footer className="border-t border-[hsl(var(--border))] bg-[hsl(var(--card))] py-12 text-xs text-[hsl(var(--muted-fg))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <LogoIcon className="w-7 h-7" />
            <span className="font-bold text-sm text-[hsl(var(--foreground))]">Usaha.in</span>
            <span>— Sistem Manajemen Toko &amp; Pendamping AI UMKM</span>
          </div>
          <div>
            &copy; 2026 Usaha.in — Manajemen Operasional &amp; Keuangan UMKM Terpadu.
          </div>
        </div>
      </footer>
    </div>
  );
}
