"use client";

import { useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageIntro } from "@/components/ui/PageIntro";
import { EmptyState } from "@/components/ui/EmptyState";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useStore } from "@/lib/store";
import { formatDateTime } from "@/lib/finance";
import { Activity } from "lucide-react";

const MODULE_LABEL: Record<string, string> = {
  penjualan: "Penjualan",
  stok: "Stok",
  pembelian: "Pembelian",
  pembayaran: "Pembayaran",
  pengiriman: "Pengiriman",
  manajemen_tim: "Manajemen Tim",
  copilot: "AI Copilot",
};

export default function LogAktivitasPage() {
  const router = useRouter();
  const user = useCurrentUser();
  const rawLogs = useStore((s) => s.activityLogs);
  const activeTenantId = useStore((s) => s.activeTenantId);

  const activityLogs = useMemo(() => {
    if (!Array.isArray(rawLogs)) return [];
    return rawLogs.filter((log) => log && log.tenantId === activeTenantId);
  }, [rawLogs, activeTenantId]);

  useEffect(() => {
    if (user && !user.isOwner) {
      router.push("/tidak-ada-akses");
    }
  }, [user, router]);

  return (
    <DashboardLayout title="Log Aktivitas" subtitle="Riwayat semua tindakan yang tercatat">
      <div className="space-y-5 animate-fade-in pb-12">
        <PageIntro
          title="Log Aktivitas Sistem"
          description="Catatan riwayat tindakan seluruh anggota tim dan pemilik usaha untuk keamanan operasional dan audit jejak transaksi."
          guideTitle="Panduan Log Aktivitas"
          guideSteps={[
            "Setiap penambahan pesanan, pembayaran piutang, penyesuaian stok, atau pengeluaran kas dicatat secara otomatis.",
            "Informasi mencakup waktu kejadian, nama staf yang bertindak, modul aplikasi, dan rincian tindakan.",
            "Hanya Pemilik Usaha yang dapat melihat halaman log audit ini.",
            "Gunakan riwayat ini untuk melacak selisih stok atau memverifikasi transaksi yang dibatalkan/diubah.",
          ]}
        />

        {activityLogs.length === 0 ? (
          <EmptyState
            icon={<Activity className="w-7 h-7 text-[hsl(var(--muted-fg))]" />}
            title="Belum ada riwayat aktivitas"
            description="Aktivitas operasional tim seperti input pesanan baru atau penyesuaian stok akan tercatat otomatis di sini."
          />
        ) : (
          <div className="card !p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-[hsl(var(--border))] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[hsl(var(--muted-fg))]" />
              <span className="text-sm font-semibold">{activityLogs.length} aktivitas tercatat</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]">
                    {["Waktu", "Pengguna", "Modul", "Aktivitas"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide text-[hsl(var(--muted-fg))]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activityLogs.map((log) => {
                    const userName =
                      typeof log?.userName === "string" && log.userName.trim()
                        ? log.userName.trim()
                        : "Pengguna";
                    const initial = userName.charAt(0).toUpperCase() || "U";

                    return (
                      <tr key={log.id} className="border-b border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] transition-colors">
                        <td className="px-4 py-3 text-xs text-[hsl(var(--muted-fg))] whitespace-nowrap">
                          {formatDateTime(log.timestamp)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {initial}
                            </div>
                            <span className="font-medium text-sm">{userName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="inline-block whitespace-nowrap text-[11px] px-2.5 py-0.5 rounded-full bg-[hsl(var(--muted))] border border-[hsl(var(--border))] font-medium">
                            {MODULE_LABEL[log.module] ?? log.module}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">{log.action ?? "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
