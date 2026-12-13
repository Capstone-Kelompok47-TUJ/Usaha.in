"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import {
  Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck,
  AlertCircle, ArrowLeft,
  Flag, Bot, TrendingUp, Moon, Sun, Info,
} from "lucide-react";
import { LogoIcon } from "@/components/ui/Logo";

export default function LoginPage() {
  const router = useRouter();
  const login = useStore((s) => s.login);
  const isAuthenticated = useStore((s) => s.isAuthenticated);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [dark, setDark] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const isDark = stored === "dark";
    if (isDark) {
      document.documentElement.classList.add("dark");
    }
    const timer = window.setTimeout(() => {
      setHasHydrated(true);
      if (isDark) setDark(true);
    }, 0);
    return () => window.clearTimeout(timer);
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

  useEffect(() => {
    if (hasHydrated && isAuthenticated) {
      router.push("/dashboard");
    }
  }, [hasHydrated, isAuthenticated, router]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = login(email, password);
    if (!result.success) {
      setError(result.message || "Nama pengguna atau kata sandi salah.");
      setLoading(false);
      return;
    }

    setLoading(false);
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[hsl(var(--background))] text-[hsl(var(--foreground))] selection:bg-blue-500 selection:text-white">
      {/* Left Column: Login Form */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-14 max-w-2xl mx-auto w-full">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[hsl(var(--muted-fg))] hover:text-blue-600 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            Kembali ke Beranda
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              className="p-2 rounded-lg text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors cursor-pointer"
              title={dark ? "Mode Terang" : "Mode Gelap"}
              aria-label={dark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-300 font-semibold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Manajemen Toko UMKM</span>
              <span className="sm:hidden">UMKM</span>
            </div>
          </div>
        </div>

        {/* Center: Main Form Card */}
        <div className="my-auto py-8">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <LogoIcon className="w-10 h-10 shadow-lg shadow-blue-500/25" />
              <span className="text-xl font-bold tracking-tight">Usaha.in</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Selamat datang kembali
            </h1>
            <p className="text-sm text-[hsl(var(--muted-fg))] mt-1.5">
              Masuk untuk mengelola penjualan, stok &amp; produk, serta keuangan tokomu.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-start gap-3 text-red-700 dark:text-red-300 text-sm animate-fade-in">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-500" />
              <div>
                <p className="font-semibold">Gagal masuk</p>
                <p className="text-xs mt-0.5 text-red-600 dark:text-red-400">{error}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[hsl(var(--foreground))] mb-1.5">
                Alamat Email Sistem
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[hsl(var(--muted-fg))] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@kodeumkm.usaha.in"
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  id="login-email-input"
                />
              </div>
              <p className="text-[11px] text-[hsl(var(--muted-fg))] mt-1">
                Format: <span className="font-mono text-blue-600 dark:text-blue-400">nama@kodeumkm.usaha.in</span>
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[hsl(var(--foreground))]">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotHelp((v) => !v)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Lupa sandi?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[hsl(var(--muted-fg))] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  id="login-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {showForgotHelp && (
                <div className="mt-2 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-start gap-2.5 text-xs text-blue-800 dark:text-blue-200 animate-fade-in">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                  <div className="space-y-1 leading-relaxed">
                    <p>
                      <strong>Untuk Karyawan:</strong> Hubungi Pemilik Usaha untuk mengatur ulang kata sandi akun Anda di menu <strong>Tim</strong>.
                    </p>
                    <p>
                      <strong>Untuk Pemilik Usaha:</strong> Karena data tersimpan lokal di browser ini, pastikan Anda membuka browser/perangkat yang sama saat mendaftar atau daftar ulang workspace jika penyimpanan browser sudah dibersihkan.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none text-[hsl(var(--muted-fg))]">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-[hsl(var(--border))] text-blue-600 focus:ring-blue-500"
                />
                Ingat sesi saya di browser ini
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              id="login-submit-btn"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 transition-all flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Dashboard</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          {/* Link to Register */}
          <div className="mt-5 text-center text-xs text-[hsl(var(--muted-fg))]">
            Belum punya akun UMKM?{" "}
            <Link href="/daftar" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
              Daftar Sekarang
            </Link>
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-[hsl(var(--muted-fg))] text-center pt-4">
          &copy; 2026 Usaha.in — Manajemen Operasional &amp; Keuangan UMKM Terpadu.
        </div>
      </div>

      {/* Right Column: Visual Branding & Value Proposition */}
      <div className="hidden lg:flex flex-1 relative bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-12 overflow-hidden flex-col justify-between border-l border-white/10">
        {/* Ambient Glow Orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top Feature Pill */}
        <div className="relative z-10 flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 w-fit">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Pendamping Manajemen Toko UMKM</span>
        </div>

        {/* Center Content & Glass Card */}
        <div className="relative z-10 my-auto max-w-lg space-y-8">
          <div>
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              Kelola operasional toko lebih rapi, terarah, dan dibantu AI.
            </h2>
            <p className="text-white/70 text-sm mt-3 leading-relaxed">
              Penjualan, stok &amp; produk, kas usaha, hingga Misi Strategi terhubung otomatis dalam satu tempat.
            </p>
          </div>

          {/* Interactive Feature Cards */}
          <div className="space-y-3.5">
            <div className="p-4 rounded-2xl bg-white/5 backdrop-blur-lg border border-white/10 flex items-center gap-4 hover:bg-white/10 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shrink-0">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">Misi Strategi &amp; Operasional Terarah</h4>
                <p className="text-xs text-white/60">Panduan langkah bertahap beserta pencatatan penjualan, stok, dan pengiriman yang rapi.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 backdrop-blur-lg border border-white/10 flex items-center gap-4 hover:bg-white/10 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-400 shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">Tanya AI Teman Diskusi Bisnis</h4>
                <p className="text-xs text-white/60">Diskusikan strategi jualan, prioritas langkah, dan ide promo sesuai kondisi tokomu.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 backdrop-blur-lg border border-white/10 flex items-center gap-4 hover:bg-white/10 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">Kas Usaha &amp; Batas Aman Tarik Laba</h4>
                <p className="text-xs text-white/60">Laporan laba rugi otomatis, arus kas nyata, dan batas aman pengambilan laba pribadi.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Social Proof Badge */}
        <div className="relative z-10 flex items-center gap-3 pt-6 border-t border-white/10 text-xs text-white/60">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span>Dirancang untuk pemilik usaha dan tim dengan hak akses yang aman dan fleksibel.</span>
        </div>
      </div>
    </div>
  );
}
