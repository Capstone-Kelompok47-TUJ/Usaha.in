"use client";

import { useMemo, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageIntro } from "@/components/ui/PageIntro";
import { usePermission } from "@/hooks/usePermission";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useStore } from "@/lib/store";
import { formatDate, formatRp } from "@/lib/finance";
import Link from "next/link";
import {
  ChevronRight,
  ChevronLeft,
  Inbox,
  Settings2,
  Package,
  Truck,
  CheckCircle2,
  Search,
} from "lucide-react";
import type { ShipmentStatus, Order } from "@/types";
import type { ReactNode } from "react";

type ActiveTab = "aktif" | "selesai";

const ACTIVE_COLUMNS: {
  key: Exclude<ShipmentStatus, "selesai">;
  label: string;
  icon: ReactNode;
  dotColor: string;
}[] = [
  {
    key: "baru",
    label: "Baru Masuk",
    icon: <Inbox className="w-3.5 h-3.5 text-blue-500" />,
    dotColor: "bg-blue-500",
  },
  {
    key: "diproses",
    label: "Diproses",
    icon: <Settings2 className="w-3.5 h-3.5 text-indigo-500" />,
    dotColor: "bg-indigo-500",
  },
  {
    key: "dikemas",
    label: "Dikemas",
    icon: <Package className="w-3.5 h-3.5 text-amber-500" />,
    dotColor: "bg-amber-500",
  },
  {
    key: "dikirim",
    label: "Dikirim",
    icon: <Truck className="w-3.5 h-3.5 text-orange-500" />,
    dotColor: "bg-orange-500",
  },
];

const NEXT_STATUS: Record<ShipmentStatus, ShipmentStatus | null> = {
  baru: "diproses",
  diproses: "dikemas",
  dikemas: "dikirim",
  dikirim: "selesai",
  selesai: null,
};

const PAGE_SIZE = 10;

function KanbanCard({
  order,
  canManage,
  userId,
}: {
  order: Order;
  canManage: boolean;
  userId?: string;
}) {
  const rawProducts = useStore((s) => s.products);
  const activeTenantId = useStore((s) => s.activeTenantId);
  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );
  const moveShipmentStatus = useStore((s) => s.moveShipmentStatus);
  const nextStatus = NEXT_STATUS[order.shipmentStatus];
  const isFinalStep = nextStatus === "selesai";

  return (
    <div
      className={`card !p-3 space-y-2 animate-fade-in border-l-2 ${
        order.id.startsWith("ORD-SIM-")
          ? "border-l-blue-500"
          : "border-l-transparent"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 font-semibold truncate">
          {order.id}
        </span>
        <span className="text-[10px] text-[hsl(var(--muted-fg))] shrink-0">
          {formatDate(order.date)}
        </span>
      </div>
      <div className="text-[11px] text-[hsl(var(--muted-fg))] truncate">
        {order.items.map((item, idx) => {
          const p = products.find((pr) => pr.id === item.productId);
          return (
            <span key={item.productId || idx}>
              {idx > 0 && ", "}
              <Link
                href="/produk"
                className="hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                title="Kelola data produk ini"
              >
                {p?.name ?? "?"}
              </Link>{" "}
              &times;{item.qty}
            </span>
          );
        })}
      </div>
      {order.note && (
        <p className="text-[10px] text-[hsl(var(--muted-fg))] truncate italic">
          {order.note}
        </p>
      )}
      <div className="flex items-center justify-between pt-1 border-t border-[hsl(var(--border))]/60">
        <span className="text-xs font-bold">{formatRp(order.subtotal)}</span>
        {canManage && nextStatus && userId && (
          <button
            type="button"
            onClick={() => moveShipmentStatus(order.id, nextStatus, userId)}
            className={`inline-flex items-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              isFinalStep
                ? "text-emerald-600 dark:text-emerald-400 hover:text-emerald-700"
                : "text-blue-600 dark:text-blue-400 hover:text-blue-800"
            }`}
          >
            {isFinalStep ? (
              <>
                Selesai <CheckCircle2 className="w-3 h-3" />
              </>
            ) : (
              <>
                Lanjut <ChevronRight className="w-3 h-3" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PengirimanPage() {
  const { canManage } = usePermission("pengiriman");
  const user = useCurrentUser();
  const rawOrders = useStore((s) => s.orders);
  const rawProducts = useStore((s) => s.products);
  const activeTenantId = useStore((s) => s.activeTenantId);

  const [activeTab, setActiveTab] = useState<ActiveTab>("aktif");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const orders = useMemo(
    () => rawOrders.filter((o) => o.tenantId === activeTenantId && !o.voided),
    [rawOrders, activeTenantId]
  );
  const products = useMemo(
    () => rawProducts.filter((p) => p.tenantId === activeTenantId),
    [rawProducts, activeTenantId]
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.shipmentStatus !== "selesai"),
    [orders]
  );

  const completedOrders = useMemo(
    () =>
      orders
        .filter((o) => o.shipmentStatus === "selesai")
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [orders]
  );

  const filteredCompleted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return completedOrders;
    return completedOrders.filter((order) => {
      if (order.id.toLowerCase().includes(q)) return true;
      if (order.note?.toLowerCase().includes(q)) return true;
      return order.items.some((item) => {
        const prod = products.find((p) => p.id === item.productId);
        return prod?.name.toLowerCase().includes(q);
      });
    });
  }, [completedOrders, searchQuery, products]);

  const totalPages = Math.max(1, Math.ceil(filteredCompleted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCompleted = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCompleted.slice(start, start + PAGE_SIZE);
  }, [filteredCompleted, safePage]);

  return (
    <DashboardLayout
      title="Pengiriman"
      subtitle="Pantau pengiriman aktif dan riwayat pesanan selesai"
      requiredModule="pengiriman"
    >
      <PageIntro
        title="Pengiriman Paket"
        description="Pantau pesanan yang sedang dalam proses pengiriman dari baru masuk hingga dikirim, dan cek pesanan yang sudah selesai di tab Riwayat Selesai."
        helpTips={[
          {
            title: "Tab Dalam Proses (4 Kolom)",
            description:
              "Hanya menampilkan pesanan yang masih perlu dikerjakan: Baru Masuk → Diproses → Dikemas → Dikirim.",
          },
          {
            title: "Tab Riwayat Selesai",
            description:
              "Semua pesanan yang sudah selesai (termasuk transaksi ambil di toko) tersimpan rapi dalam bentuk tabel dengan pencarian & halaman agar tidak menumpuk.",
          },
        ]}
      />

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[hsl(var(--muted))] border border-[hsl(var(--border))]">
          <button
            type="button"
            onClick={() => setActiveTab("aktif")}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "aktif"
                ? "bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-2xs"
                : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-blue-500" />
            <span>Dalam Proses</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === "aktif"
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                  : "bg-[hsl(var(--card))] text-[hsl(var(--muted-fg))]"
              }`}
            >
              {activeOrders.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("selesai")}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "selesai"
                ? "bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-2xs"
                : "text-[hsl(var(--muted-fg))] hover:text-[hsl(var(--foreground))]"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Riwayat Selesai</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === "selesai"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-[hsl(var(--card))] text-[hsl(var(--muted-fg))]"
              }`}
            >
              {completedOrders.length}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: Active 4-Column Kanban */}
      {activeTab === "aktif" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pb-4">
          {ACTIVE_COLUMNS.map((col) => {
            const colOrders = activeOrders
              .filter((o) => o.shipmentStatus === col.key)
              .sort(
                (a, b) =>
                  new Date(b.date).getTime() - new Date(a.date).getTime()
              );

            return (
              <div
                key={col.key}
                className="flex flex-col rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] p-3 min-h-[280px] lg:min-h-[calc(100vh-18rem)]"
              >
                <div className="flex items-center justify-between mb-3 gap-2 pb-2 border-b border-[hsl(var(--border))]">
                  <h3 className="text-xs font-bold flex items-center gap-1.5 min-w-0 truncate">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${col.dotColor}`}
                    />
                    {col.icon}
                    <span className="truncate">{col.label}</span>
                  </h3>
                  <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-[hsl(var(--card))] border border-[hsl(var(--border))] shrink-0">
                    {colOrders.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto">
                  {colOrders.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[hsl(var(--muted-fg))]">
                      Kosong
                    </div>
                  ) : (
                    colOrders.map((order) => (
                      <KanbanCard
                        key={order.id}
                        order={order}
                        canManage={canManage}
                        userId={user?.id}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: Completed Orders Table */}
      {activeTab === "selesai" && (
        <div className="card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">Daftar Pesanan Selesai</h3>
              <p className="text-xs text-[hsl(var(--muted-fg))]">
                Menampilkan {filteredCompleted.length} pesanan selesai terbaru
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[hsl(var(--muted-fg))] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari ID pesanan, produk, catatan..."
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[hsl(var(--input))] bg-[hsl(var(--card))] text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          {paginatedCompleted.length === 0 ? (
            <div className="text-center py-12 text-xs text-[hsl(var(--muted-fg))] border border-dashed border-[hsl(var(--border))] rounded-xl">
              {searchQuery.trim()
                ? "Tidak ada pesanan selesai yang cocok dengan pencarian."
                : "Belum ada pesanan yang selesai."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] text-[11px] uppercase tracking-wider text-[hsl(var(--muted-fg))]">
                    <th className="py-2.5 px-3 font-semibold">ID Pesanan</th>
                    <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                    <th className="py-2.5 px-3 font-semibold">Produk</th>
                    <th className="py-2.5 px-3 font-semibold">Catatan</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))] text-xs">
                  {paginatedCompleted.map((order) => (
                    <tr
                      key={order.id}
                      className="hover:bg-[hsl(var(--muted))]/50 transition-colors"
                    >
                      <td className="py-3 px-3 font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="py-3 px-3 text-[hsl(var(--muted-fg))] whitespace-nowrap">
                        {formatDate(order.date)}
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="truncate">
                          {order.items.map((item, idx) => {
                            const p = products.find((pr) => pr.id === item.productId);
                            return (
                              <span key={item.productId || idx}>
                                {idx > 0 && ", "}
                                <Link
                                  href="/produk"
                                  className="font-medium hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                                >
                                  {p?.name ?? "?"}
                                </Link>{" "}
                                <span className="text-[hsl(var(--muted-fg))]">
                                  &times;{item.qty}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[hsl(var(--muted-fg))] max-w-[200px] truncate">
                        {order.note || "—"}
                      </td>
                      <td className="py-3 px-3 font-bold text-right whitespace-nowrap">
                        {formatRp(order.subtotal)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Selesai
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-[hsl(var(--border))] text-xs">
              <span className="text-[hsl(var(--muted-fg))]">
                Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
